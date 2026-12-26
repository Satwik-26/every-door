import { DESKS } from "./desks.js";
import { EXAMPLES } from "./examples.js";

const LABELS = { name: "Name", spellings: "Other spellings", age: "Age", sex: "Sex", marks: "How to recognise them", lastSeen: "Last seen" };
const newRoom = () => [...crypto.getRandomValues(new Uint8Array(20))].map((b) => (b % 36).toString(36)).join("");
const el = (tag, text, props = {}) => Object.assign(document.createElement(tag), text === undefined ? {} : { textContent: text }, props);

/** The one place that holds the card and sends it. The page's buttons and the assistant both use it. */
export class App {
  static page = null;
  constructor() {
    this.form = document.querySelector("#card");
    this.version = 1;
    this.asked = JSON.parse(sessionStorage.getItem("asked") || "[]");
    this.room = sessionStorage.getItem("room") || newRoom();
    sessionStorage.setItem("room", this.room);
    this.form.addEventListener("input", () => { this.version += 1; });
    this.form.addEventListener("submit", (e) => { e.preventDefault(); this.askFromPage(); });
    document.querySelector("#staff-links").append(...DESKS.map((d) => el("a", `${d.name} staff`, { href: `${d.origin}/staff/#${this.room}` })));
    document.querySelector("#examples").append(...EXAMPLES.map((x) => el("button", x.button, { type: "button", className: "plain", onclick: () => this.showExample(x) })));
    this.render();
    if (this.asked.length) this.checkAnswers();
    setInterval(() => { if (this.asked.length && !document.hidden) this.checkAnswers(); }, 5000);
  }
  value(name) { return this.form.elements[name].value.trim(); }
  person() {
    return { name: this.value("name"), spellings: this.value("spellings").split(",").map((s) => s.trim()).filter(Boolean).slice(0, 8),
      age: Number(this.value("age")) || null, sex: this.value("sex"), marks: this.value("marks"), lastSeen: this.value("lastSeen") };
  }
  /** What the assistant may read: never the visitor's own name or phone. */
  getState() {
    return { card: this.person(), version: this.version, contactDetailsFilledIn: Boolean(this.value("askerName") && this.value("askerPhone")),
      desks: DESKS.map(({ id, name, place }) => ({ id, name, place })),
      answers: this.asked.map(({ desk, status, message }) => ({ desk: DESKS.find((d) => d.id === desk)?.name, status, message })) };
  }
  fillCard(fields) {
    // Spellings of the old name would match the wrong person.
    if (fields.name && fields.name !== this.value("name") && !fields.spellings) fields = { ...fields, spellings: [] };
    for (const [k, v] of Object.entries(fields)) this.form.elements[k].value = Array.isArray(v) ? v.join(", ") : String(v);
    this.version += 1;
    return { ok: true, ...this.getState() };
  }
  showExample({ says, card }) {
    this.form.reset(); this.fillCard(card);
    const quote = document.querySelector("#example-says"); quote.textContent = says; quote.hidden = false;
    document.querySelector("#ch").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }
  /** Changes nothing. Says why the card can't be sent, if it can't. */
  checkAsk(version = this.version) {
    if (version !== this.version) return { ok: false, reason: "The card changed. Read it again first." };
    const p = this.person();
    if (!p.name && !p.marks) return { ok: false, reason: "Add a name, or something that would help staff recognise them.", field: "name" };
    if (this.value("age") && !(p.age > 0 && p.age < 120)) return { ok: false, reason: "Type the age as a number.", field: "age" };
    if (!this.value("askerName")) return { ok: false, reason: "Add your name on the card, so staff know who is asking.", field: "askerName" };
    if (!this.value("askerPhone")) return { ok: false, reason: "Add your phone number on the card, so staff can reach you.", field: "askerPhone" };
    return { ok: true };
  }
  /** One consent card for every desk: names each address and shows exactly what is sent. Resolves with the ticked ids. */
  consent(ids = DESKS.map((d) => d.id)) {
    const p = this.person();
    return new Promise((resolve) => {
      const box = el("dialog", undefined, { className: "consent" });
      box.setAttribute("aria-labelledby", "consent-title");
      const title = el("h2", "Send this to these desks?", { id: "consent-title", tabIndex: -1, autofocus: true });
      const sent = el("dl");
      const rows = { ...p, spellings: p.spellings.join(", "), askerName: this.value("askerName"), askerPhone: this.value("askerPhone"), relation: this.value("relation") };
      for (const [k, v] of Object.entries(rows)) if (v) sent.append(el("dt", { ...LABELS, askerName: "Your name", askerPhone: "Your phone", relation: "You are their" }[k]), el("dd", String(v)));
      const picks = el("fieldset"); picks.append(el("legend", "Who gets it"));
      for (const d of DESKS) {
        const label = el("label"), tick = el("input", undefined, { type: "checkbox", value: d.id, checked: ids.includes(d.id) });
        label.append(tick, el("span", d.name), el("small", `${d.place}. Sent to ${new URL(d.origin).host}`)); picks.append(label);
      }
      const go = el("button", "Send to ticked desks", { type: "button" }), no = el("button", "Don't send", { type: "button", className: "plain" });
      const actions = el("div", undefined, { className: "actions" }); actions.append(go, no);
      const ticked = () => [...picks.querySelectorAll("input:checked")].map((i) => i.value);
      picks.addEventListener("change", () => { go.disabled = !ticked().length; });
      go.addEventListener("click", () => box.close("send")); no.addEventListener("click", () => box.close(""));
      box.addEventListener("close", () => { const out = box.returnValue === "send" ? ticked() : []; box.remove(); resolve(out); });
      box.append(title, el("p", "Every desk gets the same card. Each will say it's waiting until staff have checked, even if there's no match."), sent, picks, actions);
      document.body.append(box); box.showModal();
    });
  }
  /** Sends the card to desks the visitor has just approved. */
  async send(ids) {
    const body = JSON.stringify({ room: this.room, person: this.person(), asker: { name: this.value("askerName"), phone: this.value("askerPhone"), relation: this.value("relation") } });
    const results = await Promise.all(DESKS.filter((d) => ids.includes(d.id)).map(async (d) => {
      try {
        const res = await fetch(`${d.origin}/api/ask`, { method: "POST", headers: { "content-type": "application/json" }, body, credentials: "omit", signal: AbortSignal.timeout(20000) });
        const out = await res.json();
        return res.ok ? { desk: d.id, receipt: out.receipt, status: "waiting" } : { desk: d.id, status: "refused", message: out.error };
      } catch { return { desk: d.id, status: "unknown", message: "We couldn't tell if this desk got your card. Call them before you send it again." }; }
    }));
    this.asked = [...this.asked, ...results]; this.save();
    return { ok: true, ...this.getState() };
  }
  async askFromPage() {
    const check = this.checkAsk(), error = document.querySelector("#card-error");
    error.textContent = check.ok ? "" : check.reason;
    if (!check.ok) { this.form.elements[check.field]?.focus(); return; }
    const shown = this.version, ids = await this.consent();
    if (!ids.length) return;
    // The assistant can edit the card while the box is open. Send only what the visitor saw.
    if (shown !== this.version) { error.textContent = "The card changed while you were choosing. Look at it again, then send."; return; }
    await this.send(ids);
  }
  async checkAnswers() {
    await Promise.all(this.asked.filter((a) => a.receipt && a.status === "waiting").map(async (a) => {
      try {
        const origin = DESKS.find((d) => d.id === a.desk).origin;
        const res = await fetch(`${origin}/api/answer`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ receipt: a.receipt }), credentials: "omit" });
        if (res.ok) Object.assign(a, await res.json(), { desk: a.desk });
      } catch { /* the next check tries again */ }
    }));
    this.save();
    return this.getState();
  }
  save() { const now = JSON.stringify(this.asked); if (now !== this.shown) { sessionStorage.setItem("asked", now); this.render(); this.shown = now; } }
  render() {
    const box = document.querySelector("#answers");
    if (!this.asked.length) return;
    box.replaceChildren(...this.asked.map((a) => {
      const d = DESKS.find((x) => x.id === a.desk), card = el("article", undefined, { className: a.status });
      card.append(el("h3", d.name), el("p", a.status === "waiting" ? "They have your card. We'll show their answer here if they have one for you." : a.message));
      if (a.phone) card.append(el("a", `Call ${a.phone}`, { href: `tel:${a.phone.replace(/\s/g, "")}` }));
      return card;
    }));
  }
}
if (typeof window !== "undefined") App.page = new App();
