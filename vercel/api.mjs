// The one function each desk runs on Vercel. Only this desk's list is packed with it (see deploy.mjs).
import { info, list } from "./desk-data.mjs";
import { api } from "./lib/api.mjs";
import { Desk } from "./lib/desk.mjs";
import { redisStore } from "./lib/redis-store.mjs";
const desk = new Desk({ info, list, store: redisStore({ url: process.env.KV_REST_API_URL, token: process.env.KV_REST_API_TOKEN, prefix: info.id }) });
export default async function handler(req, res) {
  const { pathname } = new URL(req.url, "http://x");
  // Vercel sets x-real-ip itself, so a visitor can't fake it.
  const [status, body, headers] = await api(desk, { method: req.method, path: pathname, headers: req.headers, visitor: req.headers["x-real-ip"], chunks: req });
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", ...headers }); res.end(body);
}
