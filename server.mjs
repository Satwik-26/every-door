// Local server: every site gets its own address, like in production.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { api } from "./lib/api.mjs";
import { Desk } from "./lib/desk.mjs";
import { memoryStore } from "./lib/memory-store.mjs";

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".hocon": "text/plain" };
const PUBLIC = /^\/(agent-manifest|links|agent-mcp|[a-z_]+\.network)\.json$|^\/\.well-known\//;

export function serve({ root, port, host, desk }) {
  return createServer(async (req, res) => {
    const url = new URL(req.url, "http://x"), path = decodeURIComponent(url.pathname);
    const send = (status, body, type = "application/json", more = {}) => { res.writeHead(status, { "content-type": `${type}; charset=utf-8`, "cache-control": "no-store", "x-content-type-options": "nosniff", ...more }); res.end(body); };
    try {
      if (desk && path.startsWith("/api/")) {
        const [status, body, headers] = await api(desk, { method: req.method, path, headers: req.headers, visitor: req.socket.remoteAddress, chunks: req });
        return send(status, body, undefined, headers);
      }
      const file = normalize(path.endsWith("/") ? `${path}index.html` : path);
      if (file.includes("..")) return send(404, "Not found", "text/plain");
      const more = PUBLIC.test(path) ? { "access-control-allow-origin": "*" } : {};
      if (path === "/runtime/sandbox-worker.js") more["content-security-policy"] = "default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'";
      return send(200, await readFile(join(root, file)), TYPES[extname(file)] || "application/octet-stream", more);
    } catch (e) { return send(e.code === "ENOENT" || e.code === "EISDIR" ? 404 : 500, e.code === "ENOENT" ? "Not found" : "Error", "text/plain"); }
  }).listen(port, host);
}
const here = import.meta.dirname;
if (process.argv[1] === import.meta.filename) {
  const { build, loadDesks, LOCAL } = await import("./build.mjs");
  const desks = await loadDesks();
  await build(LOCAL, desks);
  serve({ root: join(here, "dist/family"), port: 8080, host: "127.0.0.1" });
  console.log(`Every Door: ${LOCAL.family}/`);
  for (const d of desks) {
    const origin = LOCAL.desks[d.info.id];
    serve({ root: join(here, "dist", d.info.id), port: Number(new URL(origin).port), host: "127.0.0.1", desk: new Desk({ ...d, store: memoryStore() }) });
    console.log(`${d.info.name}: ${origin}/`);
  }
}
