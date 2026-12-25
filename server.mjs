// Local server: every site gets its own address, like in production.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { Desk } from "./lib/desk.mjs";
import * as riverside from "./desks/riverside/desk-data.mjs";

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".hocon": "text/plain" };
const PUBLIC = /^\/(agent-manifest|links|agent-mcp|[a-z_]+\.network)\.json$|^\/\.well-known\//;
const memory = () => { const m = new Map(); return { get: async (k) => structuredClone(m.get(k)), set: async (k, v) => void m.set(k, structuredClone(v)) }; };

export function serve({ root, port, host, desk }) {
  return createServer(async (req, res) => {
    const url = new URL(req.url, "http://x"), path = decodeURIComponent(url.pathname);
    const send = (status, body, type = "application/json", more = {}) => { res.writeHead(status, { "content-type": `${type}; charset=utf-8`, "cache-control": "no-store", "x-content-type-options": "nosniff", ...more }); res.end(body); };
    try {
      if (desk && path.startsWith("/api/")) {
        const staff = path.startsWith("/api/staff/"), cors = staff ? {} : { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type" };
        if (req.method === "OPTIONS") return send(204, "", "text/plain", cors);
        let raw = ""; for await (const c of req) { raw += c; if (raw.length > 8000) return send(413, "{}"); }
        let body = {}; try { body = raw ? JSON.parse(raw) : {}; } catch { return send(400, '{"error":"Bad request."}', undefined, cors); }
        // Staff calls need this header, which another site's page can't send without CORS.
        if (staff && req.headers["x-desk"] !== "staff") return send(403, "{}");
        const route = {
          "POST /api/ask": () => desk.ask(body, req.socket.remoteAddress), "POST /api/answer": () => desk.answer(String(body.receipt || "")),
          "POST /api/staff/requests": () => desk.requests(String(body.room || "")), "POST /api/staff/decide": () => desk.decide(body),
        }[`${req.method} ${path}`];
        if (!route) return send(404, "{}", undefined, cors);
        const [status, out] = await route();
        return send(status, JSON.stringify(out), undefined, cors);
      }
      const file = normalize(path.endsWith("/") ? `${path}index.html` : path);
      if (file.includes("desk-data") || file.includes("..")) return send(404, "Not found", "text/plain");
      const more = PUBLIC.test(path) ? { "access-control-allow-origin": "*" } : {};
      if (path === "/runtime/sandbox-worker.js") more["content-security-policy"] = "default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'";
      return send(200, await readFile(join(root, file)), TYPES[extname(file)] || "application/octet-stream", more);
    } catch (e) { return send(e.code === "ENOENT" || e.code === "EISDIR" ? 404 : 500, e.code === "ENOENT" ? "Not found" : "Error", "text/plain"); }
  }).listen(port, host);
}
const here = import.meta.dirname;
if (process.argv[1] === import.meta.filename) {
  serve({ root: join(here, "family"), port: 8080, host: "127.0.0.1" });
  serve({ root: join(here, "desks/riverside"), port: 8081, host: "127.0.0.1", desk: new Desk({ ...riverside, store: memory() }) });
  console.log("Family: http://127.0.0.1:8080/\nRiverside Hospital: http://localhost:8081/");
}
