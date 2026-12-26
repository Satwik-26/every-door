// Keeps requests in a Redis database over HTTPS (Upstash). Everything is deleted after 7 days.
const WEEK = 7 * 24 * 3600;
export function redisStore({ url, token, prefix, fetch = globalThis.fetch }) {
  const run = async (...commands) => {
    const res = await fetch(`${url}/multi-exec`, { method: "POST", headers: { authorization: `Bearer ${token}` }, body: JSON.stringify(commands), signal: AbortSignal.timeout(8000) });
    const out = await res.json();
    if (!res.ok || !Array.isArray(out) || out.some((r) => r.error)) throw new Error(`Store answered ${res.status}`);
    return out.map((r) => r.result);
  };
  const key = (k) => `${prefix}:${k}`;
  return {
    get: async (k) => { // rooms are lists, everything else is one JSON value
      const [v] = await run(k.startsWith("room:") ? ["LRANGE", key(k), "0", "-1"] : ["GET", key(k)]);
      return k.startsWith("room:") ? v : v === null ? undefined : JSON.parse(v);
    },
    set: async (k, v) => void await run(["SET", key(k), JSON.stringify(v), "EX", WEEK]),
    add: async (k) => (await run(["INCR", key(k)], ["EXPIRE", key(k), WEEK]))[0],
    push: async (k, v) => void await run(["RPUSH", key(k), v], ["EXPIRE", key(k), WEEK]),
  };
}
