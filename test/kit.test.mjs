import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { toList } from "../kit/make-desk.mjs";
import { findMatches } from "../lib/match.mjs";
const example = await readFile(new URL("../kit/example.csv", import.meta.url), "utf8");
test("a spreadsheet becomes a list the matching can use", () => {
  const { list } = toList(example);
  assert.deepEqual(list[0], { id: "L1", name: "रमेश थापा", age: 43, sex: "male", marks: "grey jacket, black shoes, scar on right eyebrow", found: "Lake Road", canAnswer: true });
  assert.equal(list[1].name, null); assert.equal(list[1].canAnswer, false); assert.match(list[1].marks, /says "Mimi", maybe/);
  assert.equal(findMatches({ name: "Ramesh Thapa", age: 42, sex: "male" }, list)[0].record.id, "L1");
});
test("Person Finder column names work, and unclear consent means no", () => {
  const { list, notes } = toList("person_record_id,given_name,family_name,age,sex,description,last_known_location\r\nx/1,Sita,Lama,30-40,female,red shawl,bridge\r\n");
  assert.equal(list[0].name, "Sita Lama"); assert.equal(list[0].age, 35); assert.equal(list[0].canAnswer, false); assert.match(notes.join(), /nobody on this list can be released/);
  assert.equal(toList("name,can answer\nA,maybe").list[0].canAnswer, false);
});
test("bad files are refused with a reason", () => {
  assert.throws(() => toList(""), /empty/); assert.throws(() => toList("colour\nred"), /No name/); assert.throws(() => toList("id,name\n1,A\n1,B"), /Two rows/); assert.throws(() => toList('name\n"A'), /never closed/);
});
