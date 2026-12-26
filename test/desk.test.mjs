import { test } from "node:test";
import assert from "node:assert/strict";
import { Desk } from "../lib/desk.mjs";
import { memoryStore } from "../lib/memory-store.mjs";
import { nameScore, findMatches } from "../lib/match.mjs";
import { info, list } from "../desks/riverside.mjs";

const room = "a".repeat(20), asker = { name: "Test", phone: "1" };
const open = () => new Desk({ info, list, store: memoryStore() });
const suresh = { name: "Suresh Tamang", age: 34, sex: "male", marks: "tattoo on left arm", lastSeen: "bus near Sona bridge" };

test("finds a name written in another script, and one name out of two", () => {
  assert.equal(findMatches(suresh, list)[0].record.id, "R-01");
  assert.equal(findMatches({ name: "Suresh", age: 34 }, list, 50)[0].record.id, "R-01");
  assert.ok(nameScore("Suresh Tamang", "रमेश श्रेष्ठ") < 0.7);
});
test("finds a child with no name from details, never from age alone", () => {
  assert.equal(findMatches({ name: "Bikash", age: 8, sex: "male", marks: "red football shirt", lastSeen: "bridge" }, list)[0].record.id, "R-04");
  assert.equal(findMatches({ name: "Bikash", age: 8, sex: "male" }, list).length, 0);
});
test("match, no match, declined and unknown all look the same to the family", async () => {
  const d = open();
  const [, hit] = await d.ask({ person: suresh, asker, room }, "v1");
  const [, miss] = await d.ask({ person: { name: "Nobody Here" }, asker, room }, "v1");
  const [, no] = await d.ask({ person: suresh, asker, room }, "v1");
  await d.decide({ receipt: no.receipt, recordId: "R-01", decision: "decline", room });
  const seen = await Promise.all([hit.receipt, miss.receipt, no.receipt, "made-up"].map((r) => d.answer(r)));
  for (const s of seen) assert.deepEqual(s, [200, { status: "waiting" }]);
  assert.deepEqual(Object.keys(hit), Object.keys(miss));
});
test("release needs the person's yes, and people who can't answer are never released", async () => {
  const d = open(), [, r] = await d.ask({ person: suresh, asker, room }, "v1");
  assert.equal((await d.decide({ receipt: r.receipt, recordId: "R-01", decision: "release", room }))[0], 409);
  const [, boy] = await d.ask({ person: { name: "Bikash", age: 8, sex: "male", marks: "red football shirt" }, asker, room }, "v1");
  assert.equal((await d.decide({ receipt: boy.receipt, recordId: "R-04", decision: "release", agreed: true, room }))[0], 409);
  assert.equal((await d.decide({ receipt: r.receipt, recordId: "R-01", decision: "release", agreed: true, room: "b".repeat(20) }))[0], 404);
  assert.equal((await d.decide({ receipt: r.receipt, recordId: "R-01", decision: "release", agreed: true, room }))[0], 200);
  assert.equal((await d.answer(r.receipt))[1].status, "found");
});
test("one visitor can ask about 5 people an hour", async () => {
  const d = open();
  for (let i = 0; i < 5; i++) assert.equal((await d.ask({ person: suresh, asker, room }, "v1"))[0], 200);
  assert.equal((await d.ask({ person: suresh, asker, room }, "v1"))[0], 429);
  assert.equal((await d.ask({ person: suresh, asker, room }, "v2"))[0], 200);
});
