const room = location.hash.slice(1), box = document.querySelector("#requests");
const el = (tag, text, props = {}) => Object.assign(document.createElement(tag), text === undefined ? {} : { textContent: text }, props);
const call = async (path, body) => { const r = await fetch(`../api/staff/${path}`, { method: "POST", headers: { "content-type": "application/json", "x-desk": "staff" }, body: JSON.stringify({ room, ...body }) }); return [r.ok, await r.json()]; };
const DONE = { release: "You told the family they're here.", contact: "You asked the family to contact this desk.", decline: "Closed. The family still sees that you have their card, nothing else." };

function match(ask, m) {
  const card = el("article"), r = m.record, note = el("p", "", { role: "alert" });
  card.append(el("h3", `${r.name || "No name given"}, about ${r.age}`), el("p", `Match strength ${m.score} out of 100`), el("p", `On your list: ${r.marks}. Found at ${r.found}.`));
  const why = el("ul"); why.append(...m.why.map((w) => el("li", w))); card.append(why);
  const decide = (decision, agreed) => async () => { const [ok, out] = await call("decide", { receipt: ask.receipt, recordId: r.id, decision, agreed: agreed?.checked }); ok ? load() : (note.textContent = out.error); };
  if (r.canAnswer) {
    const label = el("label"), tick = el("input", undefined, { type: "checkbox" }); label.append(tick, el("span", "I asked them, and they agreed to be found by this person"));
    card.append(label, el("button", "Tell the family", { type: "button", onclick: decide("release", tick) }));
  } else card.append(el("p", "They can't agree for themselves. Check who is asking first."));
  card.append(el("button", "Ask family to contact us", { type: "button", className: "plain", onclick: decide("contact") }), el("button", "Not a match, or they said no", { type: "button", className: "plain", onclick: decide("decline") }), note);
  return card;
}
async function load() {
  const [ok, out] = room ? await call("requests") : [true, { requests: [] }];
  if (!ok) { box.replaceChildren(el("p", "Couldn't load requests. Reload the page.")); return; }
  box.replaceChildren(...(out.requests.length ? out.requests.map((ask) => {
    const s = el("section"), p = ask.person;
    s.append(el("h2", `${ask.asker.name}${ask.asker.relation ? ` (${ask.asker.relation})` : ""} is looking for ${p.name || "someone"}`), el("p", [p.age && `Age ${p.age}`, p.marks, p.lastSeen && `last seen ${p.lastSeen}`].filter(Boolean).join(", ")), el("p", `Asker's phone: ${ask.asker.phone}`));
    if (ask.decision) s.append(el("p", DONE[ask.decision.decision], { className: "done" }));
    else if (ask.matches.length) s.append(...ask.matches.map((m) => match(ask, m)));
    else s.append(el("p", "Nobody on your list is close. You don't need to do anything."));
    return s;
  }) : [el("p", "No requests yet. Send a card from Every Door, then open this page from its link.")]));
}
load();
