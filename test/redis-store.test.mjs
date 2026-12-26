import { test } from "node:test";
import assert from "node:assert/strict";
import { redisStore } from "../lib/redis-store.mjs";
test("the hosted store behaves like the memory one, and fails loudly", async () => {
  const m = new Map(); // a tiny stand-in for Redis
  const does = { GET: (k) => m.get(k) ?? null, SET: (k, v) => (m.set(k, v), "OK"), INCR: (k) => { m.set(k, String(Number(m.get(k) || 0) + 1)); return Number(m.get(k)); },
    RPUSH: (k, v) => m.set(k, [...(m.get(k) || []), v]).get(k).length, LRANGE: (k) => m.get(k) || [], EXPIRE: () => 1 };
  const fetch = async (_, { body }) => Response.json(JSON.parse(body).map(([c, ...a]) => ({ result: does[c](...a) })));
  const s = redisStore({ url: "https://x", token: "t", prefix: "a", fetch }), other = redisStore({ url: "https://x", token: "t", prefix: "b", fetch });
  assert.equal(await s.get("ask:1"), undefined); await s.set("ask:1", { a: 1 }); assert.deepEqual(await s.get("ask:1"), { a: 1 });
  assert.equal(await s.add("limit:v"), 1); assert.equal(await s.add("limit:v"), 2);
  assert.deepEqual(await s.get("room:r"), []); await s.push("room:r", "x"); await s.push("room:r", "y"); assert.deepEqual(await s.get("room:r"), ["x", "y"]);
  assert.equal(await other.get("ask:1"), undefined); // desks can't read each other's requests
  const broken = redisStore({ url: "https://x", token: "t", prefix: "a", fetch: async () => Response.json({ error: "no" }, { status: 401 }) });
  await assert.rejects(broken.get("ask:1"));
});
