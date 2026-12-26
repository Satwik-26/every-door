// Turns a shelter's spreadsheet (saved as CSV) into a desk.
//   node kit/make-desk.mjs list.csv --name "Lakeside Shelter" --place "Lake Road" --phone "+00 555 0105"
// Column names can vary, and Person Finder (PFIF) names work too. See kit/README.md.
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";

const COLUMNS = {
  id: ["id", "no", "number", "person_record_id"], name: ["name", "full name", "patient", "full_name"], first: ["given_name", "first name"], last: ["family_name", "last name", "surname"],
  age: ["age", "approx age", "about age"], sex: ["sex", "gender"], marks: ["marks", "details", "description", "clothes", "clothing", "other", "notes"],
  found: ["found", "found at", "where found", "location", "last_known_location"], canAnswer: ["can answer", "can agree", "able to answer", "conscious"],
};
const YES = /^(y|yes|true|1)$/i;

/** Reads CSV text, including quoted cells with commas, quotes and line breaks in them. */
export function parseCsv(text) {
  const rows = [[""]]; let quoted = false;
  const s = text.replace(/^\ufeff/, "").replace(/\r\n?/g, "\n");
  for (let i = 0; i < s.length; i++) {
    const c = s[i], row = rows.at(-1);
    if (quoted) { if (c !== '"') row[row.length - 1] += c; else if (s[i + 1] === '"') { row[row.length - 1] += c; i++; } else quoted = false; }
    else if (c === '"') quoted = true; else if (c === ",") row.push(""); else if (c === "\n") rows.push([""]); else row[row.length - 1] += c;
  }
  if (quoted) throw new Error("A quote in this file is never closed.");
  return rows.filter((r) => r.some((x) => x.trim())).map((r) => r.map((x) => x.trim()));
}

/** Returns the desk's list, and a note for every row or column that needs a look. */
export function toList(text) {
  const [head, ...rows] = parseCsv(text), notes = [];
  if (!head) throw new Error("This file is empty.");
  const names = head.map((h) => h.toLowerCase()), where = Object.fromEntries(Object.entries(COLUMNS).map(([k, all]) => [k, all.map((a) => names.indexOf(a)).filter((i) => i >= 0)]));
  if (!where.name.length && !where.first.length && !where.marks.length) throw new Error(`No name or details column found. Columns here: ${head.join(", ")}`);
  head.forEach((h, i) => { if (!Object.values(where).flat().includes(i)) notes.push(`Column "${h}" was left out.`); });
  if (!where.canAnswer.length) notes.push('No "can answer" column, so nobody on this list can be released. Staff can only ask the family to contact them.');
  const list = rows.map((r, i) => {
    const get = (k) => where[k].map((c) => r[c]).filter(Boolean), line = i + 2;
    const years = (get("age")[0] || "").match(/\d+/g)?.map(Number) || [], age = years.length ? Math.round(years.reduce((a, b) => a + b) / years.length) : null; // "30-40" becomes 35
    const s = (get("sex")[0] || "").toLowerCase(), sex = /^(m|male|man|boy)$/.test(s) ? "male" : /^(f|female|woman|girl)$/.test(s) ? "female" : "";
    if (age === null || age > 119) notes.push(`Row ${line}: no clear age.`);
    const out = { id: get("id")[0] || `P-${String(i + 1).padStart(3, "0")}`, name: get("name")[0] || [...get("first"), ...get("last")].join(" ") || null, age: age > 119 ? null : age, sex, marks: get("marks").join(", "), found: get("found")[0] || "",
      canAnswer: YES.test(get("canAnswer")[0] || "") }; // anything unclear counts as no
    if (!out.name && !out.marks) notes.push(`Row ${line}: no name and no details, so it can never match.`);
    return out;
  });
  const seen = new Set(); for (const p of list) { if (seen.has(p.id)) throw new Error(`Two rows use the id "${p.id}".`); seen.add(p.id); }
  return { list, notes };
}

if (process.argv[1] === import.meta.filename) {
  const { values: v, positionals: [file] } = parseArgs({ allowPositionals: true, options: { name: { type: "string" }, place: { type: "string" }, phone: { type: "string" }, open: { type: "string", default: "Call to check" } } });
  if (!file || !v.name || !v.place || !v.phone) { console.error('Use: node kit/make-desk.mjs list.csv --name "Lakeside Shelter" --place "Lake Road" --phone "+00 555 0105"'); process.exit(1); }
  const id = v.name.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30);
  if (!/^[a-z]/.test(id)) { console.error("Start the name with an English letter. It becomes the desk's web address."); process.exit(1); }
  const { list, notes } = toList(await readFile(file, "utf8"));
  const info = { id, network: `${id.replaceAll("-", "_")}_desk`, name: v.name, place: v.place, phone: v.phone, open: v.open, helps: ["People staying here"], listWrittenIn: ["See staff"] };
  const out = join(import.meta.dirname, "../desks", `${id}.mjs`);
  await writeFile(out, `// Made by kit/make-desk.mjs. \`info\` is public. \`list\` is private: never publish this file.\nexport const info = ${JSON.stringify(info, null, 2)};\nexport const list = ${JSON.stringify(list, null, 1)};\n`, { flag: "wx" }).catch((e) => { throw e.code === "EEXIST" ? new Error(`desks/${id}.mjs already exists. Delete it first if you want to replace it.`) : e; });
  console.log(`Made desks/${id}.mjs with ${list.length} people.`); for (const n of notes) console.log(`  ${n}`);
  console.log("Next: node server.mjs");
}
