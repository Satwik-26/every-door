// 200 made-up searches against a made-up list of 500 people, plus 200 for people who aren't on it.
// Run: node test/search-test.mjs   Same seed, same numbers. The names are common ones; the people are invented.
import { findMatches } from "../lib/match.mjs";
let seed = 26; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const pick = (a) => a[Math.floor(rnd() * a.length)], between = (a, b) => a + Math.floor(rnd() * (b - a + 1));
// [list spelling in Nepali script, how families may type it]
const M = [["सुरेश", "Suresh", "Suresh", "Sures"], ["रमेश", "Ramesh", "Rameysh"], ["प्रकाश", "Prakash", "Parkash"], ["विष्णु", "Vishnu", "Bishnu"], ["कृष्ण", "Krishna", "Krisna"], ["राजेश", "Rajesh", "Rajes"], ["दीपक", "Deepak", "Dipak"], ["बिकाश", "Bikash", "Vikas"], ["संजय", "Sanjay", "Sanjai"], ["गणेश", "Ganesh", "Ganes"], ["हरि", "Hari", "Harii"], ["मोहन", "Mohan", "Mohun"], ["अर्जुन", "Arjun", "Arjoon"], ["नवीन", "Naveen", "Nabin"], ["पूर्ण", "Purna", "Poorna"], ["ध्रुव", "Dhruva", "Dhruba"]];
const F = [["सुनिता", "Sunita", "Suneeta"], ["गीता", "Geeta", "Gita"], ["लक्ष्मी", "Lakshmi", "Laxmi"], ["कमला", "Kamala", "Kamla"], ["सरिता", "Sarita", "Sareeta"], ["अनिता", "Anita", "Aneeta"], ["मीना", "Meena", "Mina"], ["पार्वती", "Parvati", "Parbati"], ["राधा", "Radha", "Raadha"], ["सीता", "Sita", "Seeta"], ["बिमला", "Bimala", "Vimla"], ["रीता", "Rita", "Reeta"], ["इन्दिरा", "Indira", "Indra"], ["शान्ति", "Shanti", "Santi"]];
const L = [["तामाङ", "Tamang", "Tamaang"], ["थापा", "Thapa", "Tapa"], ["श्रेष्ठ", "Shrestha", "Srestha"], ["गुरुङ", "Gurung", "Gurun"], ["राई", "Rai", "Rae"], ["लामा", "Lama", "Laama"], ["मगर", "Magar", "Mager"], ["अधिकारी", "Adhikari", "Adikari"], ["खड्का", "Khadka", "Kharka"], ["पौडेल", "Poudel", "Paudyal"], ["कार्की", "Karki", "Karkee"], ["भट्टराई", "Bhattarai", "Bhatrai"], ["शर्मा", "Sharma", "Sarma"], ["बस्नेत", "Basnet", "Basnyat"]];
// [what staff wrote, what a family might say]
const MARKS = [["tattoo on left arm", "has a tattoo, left arm"], ["scar on chin", "chin scar"], ["gold nose ring", "wears a nose ring"], ["missing finger on right hand", "one finger missing"], ["glasses, beard", "beard and glasses"], ["blue jacket", "wearing a blue jacket"], ["red shawl", "had a red shawl"], ["hearing aid", "uses a hearing aid"], ["burn mark on neck", "burn on the neck"], ["silver bracelet", "silver bracelet"], ["walking stick", "walks with a stick"], ["black backpack", "carrying black bag"], ["birthmark on cheek", "mark on the cheek"], ["broken front tooth", "front tooth broken"]];
const PLACES = ["Sona bridge", "market street", "temple steps", "school field", "bus stand road", "dam road", "upper road", "river path"];
const make = (id) => { const sex = pick(["male", "female"]); return { id, sex, first: pick(sex === "male" ? M : F), last: pick(L), mark: pick(MARKS), place: pick(PLACES), age: between(6, 80), noName: rnd() < 0.1, latin: rnd() < 0.3 }; };
const row = (p) => ({ id: p.id, sex: p.sex, age: p.age, marks: p.mark[0], found: p.place, canAnswer: !p.noName, name: p.noName ? null : p.latin ? `${p.first[1]} ${p.last[1]}` : `${p.first[0]} ${p.last[0]}` });
const typo = (s) => { const i = between(1, s.length - 2); return s.slice(0, i) + s.slice(i + 1); };
const near = (p, by) => Math.max(1, p.age + between(-by, by));
const KINDS = {
  "Another spelling, age about right": (p) => ({ name: `${p.first.at(-1)} ${p.last.at(-1)}`, age: near(p, 2), marks: p.mark[1] }),
  "Typing mistake": (p) => ({ name: `${typo(p.first[1])} ${p.last[1]}`, age: near(p, 1), marks: p.mark[1], lastSeen: p.place }),
  "First name only": (p) => ({ name: p.first[1], age: near(p, 2), marks: p.mark[1] }),
  "Name only, age off by up to 5": (p) => ({ name: `${p.first[1]} ${p.last[1]}`, age: near(p, 5) }),
  "Patient can't give a name": (p) => ({ name: `${p.first[1]} ${p.last[1]}`, age: near(p, 3), marks: p.mark[1], lastSeen: p.place }),
};
const people = Array.from({ length: 500 }, (_, i) => make(`P${i}`)), list = people.map(row);
const exact = (q) => list.filter((r) => r.name && r.name.toLowerCase() === q.name.toLowerCase());
const totals = { exact: 0, found: 0, extra: 0, n: 0 }, pct = (a, b) => `${Math.round((100 * a) / b)}%`;
const table = Object.entries(KINDS).map(([kind, ask]) => {
  const pool = people.filter((p) => p.noName === kind.startsWith("Patient")); let ex = 0, hit = 0, extra = 0;
  for (let i = 0; i < 40; i++) {
    const p = pick(pool), q = { sex: p.sex, ...ask(p) }, out = findMatches(q, list);
    ex += exact(q).some((r) => r.id === p.id); const ok = out.some((m) => m.record.id === p.id); hit += ok; extra += out.length - ok;
  }
  totals.exact += ex; totals.found += hit; totals.extra += extra; totals.n += 40;
  return { kind, "exact search": pct(ex, 40), "our matching": pct(hit, 40), "wrong people shown": (extra / 40).toFixed(1) };
});
console.table(table);
console.log(`All 200: exact ${pct(totals.exact, 200)}, ours ${pct(totals.found, 200)}, ${(totals.extra / 200).toFixed(1)} wrong people shown to staff per search`);
let shown = 0, some = 0;
for (let i = 0; i < 200; i++) { const p = make("absent"), out = findMatches({ sex: p.sex, name: `${p.first[1]} ${p.last[1]}`, age: p.age, marks: p.mark[1], lastSeen: p.place }, list.filter((r) => r.name !== `${p.first[0]} ${p.last[0]}` && r.name !== `${p.first[1]} ${p.last[1]}`)); shown += out.length; some += out.length > 0; }
console.log(`200 people not on the list: staff still saw a possible match in ${pct(some, 200)}, ${(shown / 200).toFixed(1)} people each`);
