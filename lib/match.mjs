// Compares a family's description with one record on a desk's private list.
// Runs on the desk's server only. No AI, so the same input always gives the same score.
import anyAscii from "any-ascii";

const latin = (s) => anyAscii(String(s)).toLowerCase().replace(/[^a-z ]+/g, " ").replace(/ +/g, " ").trim();
const SOUNDS = [["ph", "f"], ["th", "t"], ["kh", "k"], ["gh", "g"], ["dh", "d"], ["bh", "b"], ["ch", "c"], ["sh", "s"],
  ["v", "w"], ["q", "k"], ["z", "s"], ["j", "c"], ["y", ""]];
const sound = (word) => {
  const w = SOUNDS.reduce((s, [a, b]) => s.replaceAll(a, b), word);
  return (w.slice(0, 1) + w.slice(1).replace(/[aeiouh]/g, "")).replace(/(.)\1+/g, "$1");
};

// Share of letters two words have in common, in order: 1 is identical.
function alike(a, b) {
  if (!a.length || !b.length) return 0;
  let row = new Array(b.length + 1).fill(0);
  for (const ch of a) {
    const next = [0];
    for (let j = 0; j < b.length; j++) next.push(ch === b[j] ? row[j] + 1 : Math.max(row[j + 1], next[j]));
    row = next;
  }
  return (2 * row[b.length]) / (a.length + b.length);
}
const word = (a, b) => (alike(a, b) + alike(sound(a), sound(b))) / 2;

// Families often give one name where the list has two, so each asked word finds its best partner.
export function nameScore(asked, listed) {
  const a = latin(asked).split(" ").filter(Boolean), b = latin(listed).split(" ").filter(Boolean);
  if (!a.length || !b.length) return 0;
  const [few, many] = a.length <= b.length ? [a, b] : [b, a];
  const each = few.map((x) => Math.max(...many.map((y) => word(x, y))));
  return (each.reduce((s, x) => s + x, 0) / few.length) * (few.length === many.length ? 1 : 0.92);
}

const STOP = new Set("a an the on in of with and his her their has was is at from near to old".split(" "));
const words = (s) => new Set(latin(s).split(" ").filter((w) => w.length > 2 && !STOP.has(w)));
const shared = (a, b) => [...words(a)].filter((w) => words(b).has(w));

/** Score 0 to 100 with the reasons staff see. `person` is the request, `record` one row of the list. */
export function compare(person, record) {
  const why = [];
  if (person.sex && record.sex && person.sex !== record.sex) return { score: 0, why };
  const gap = person.age && record.age ? Math.abs(person.age - record.age) : null;
  if (gap !== null && gap > Math.max(5, person.age * 0.25)) return { score: 0, why };

  const marks = shared(person.marks || "", record.marks || "");
  const place = shared(person.lastSeen || "", record.found || "");
  const side = (marks.length ? 0.5 + 0.5 * Math.min(1, marks.length / 3) : 0) * 0.6
    + (gap === null ? 0 : 1 - gap / 10) * 0.25 + (place.length ? 1 : 0) * 0.15;

  let score = side;
  if (record.name) {
    const best = [person.name, ...(person.spellings || [])].filter(Boolean)
      .map((n) => [n, nameScore(n, record.name)]).sort((x, y) => y[1] - x[1])[0] || ["", 0];
    if (best[1] < 0.7) return { score: 0, why };
    why.push(`Name is close: asked for "${best[0]}", listed as "${record.name}" (${latin(record.name)})`);
    score = best[1] * 0.65 + side * 0.35;
  } else {
    // A record with no name needs a real detail in common, not only an age.
    if (!marks.length) return { score: 0, why };
    why.push("No name on this record");
  }
  if (gap !== null) why.push(gap ? `Age is ${gap} year${gap === 1 ? "" : "s"} apart` : "Same age");
  if (marks.length) why.push(`Details in common: ${marks.join(", ")}`);
  if (place.length) why.push(`Place in common: ${place.join(", ")}`);
  return { score: Math.round(score * 100), why };
}

export const findMatches = (person, list, cut = 60) => list.map((record) => ({ record, ...compare(person, record) }))
  .filter((m) => m.score >= cut).sort((a, b) => b.score - a.score).slice(0, 5);
