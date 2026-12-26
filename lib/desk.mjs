// One desk's private side: it takes requests, matches them, and lets staff answer.
// The family gets the same reply whether or not anyone matches. Only a staff decision changes it.
import { randomBytes } from "node:crypto";
import { findMatches } from "./match.mjs";

const WAITING = Object.freeze({ status: "waiting" });
const MAX_PEOPLE = 5; // different people one visitor can ask a desk about, per hour
const text = (v, max) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max) : "");

function clean(body) {
  const p = body?.person || {}, a = body?.asker || {};
  const age = Number(p.age);
  const person = {
    name: text(p.name, 80),
    spellings: (Array.isArray(p.spellings) ? p.spellings : []).slice(0, 8).map((s) => text(s, 80)).filter(Boolean),
    age: Number.isInteger(age) && age > 0 && age < 120 ? age : null,
    sex: ["male", "female"].includes(p.sex) ? p.sex : "",
    marks: text(p.marks, 300), lastSeen: text(p.lastSeen, 200),
  };
  const asker = { name: text(a.name, 80), phone: text(a.phone, 40), relation: text(a.relation, 40) };
  const room = /^[a-z0-9]{16,40}$/.test(body?.room || "") ? body.room : "";
  return { person, asker, room };
}

/** `store` needs get, set, and atomic add (count up, returns the count) and push (append to a list). `list` is the desk's own records. */
export class Desk {
  constructor({ info, list, store, now = Date.now }) { Object.assign(this, { info, list, store, now }); }

  async ask(body, visitor) {
    const { person, asker, room } = clean(body);
    if (!person.name && !person.marks) return [400, { error: "Give a name, or something that would help staff recognise them." }];
    if (!asker.name || !asker.phone || !room) return [400, { error: "Staff need your name and a phone number to answer you." }];
    const hour = Math.floor(this.now() / 3_600_000), key = `limit:${visitor}:${hour}`;
    // Counted in one step, so sending many at once doesn't get past the limit.
    if (await this.store.add(key) > MAX_PEOPLE) return [429, { error: "You've asked this desk about 5 people this hour. Please call the desk instead." }];
    const receipt = randomBytes(18).toString("base64url");
    await this.store.set(`ask:${receipt}`, { receipt, person, asker, at: this.now(), decision: null });
    await this.store.push(`room:${room}`, receipt);
    return [200, { receipt, ...WAITING }];
  }

  async answer(receipt) {
    // An unknown receipt looks the same too.
    const asked = await this.store.get(`ask:${receipt}`);
    return [200, asked?.decision?.reply || WAITING];
  }

  async requests(room) {
    const out = [];
    for (const receipt of (await this.store.get(`room:${room}`)) || []) {
      const a = await this.store.get(`ask:${receipt}`);
      if (a) out.push({ ...a, matches: findMatches(a.person, this.list) });
    }
    return [200, { requests: out.reverse() }];
  }

  async decide({ receipt, recordId, decision, room, agreed }) {
    const mine = ((await this.store.get(`room:${room}`)) || []).includes(receipt);
    const asked = mine && await this.store.get(`ask:${receipt}`);
    // Only someone matched to this very request can be used to answer it.
    const record = asked && findMatches(asked.person, this.list).find((m) => m.record.id === recordId)?.record;
    if (!record) return [404, { error: "That request isn't at this desk." }];
    let reply = null;
    if (decision === "release") {
      if (!record.canAnswer) return [409, { error: "This person can't agree for themselves. Check who is asking, then use \"Ask them to contact us\"." }];
      if (agreed !== true) return [409, { error: "Ask the person first, then tick that they agreed." }];
      reply = { status: "found", desk: this.info.name, phone: this.info.phone, message: "They're here and want you to get in touch." };
    } else if (decision === "contact") {
      reply = { status: "contact", desk: this.info.name, phone: this.info.phone, message: "Please contact this desk." };
    } else if (decision !== "decline") return [400, { error: "Unknown decision." }];
    asked.decision = { decision, recordId, at: this.now(), reply };
    await this.store.set(`ask:${receipt}`, asked);
    return [200, { ok: true }];
  }
}
