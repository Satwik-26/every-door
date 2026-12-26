// Packs each site for Vercel in out/<site>/.vercel/output. Then: vercel deploy --prebuilt --prod in each folder.
import { cp, mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { build, loadDesks } from "./build.mjs";
const here = import.meta.dirname, out = join(here, "out");
export const LIVE = { family: "https://every-door-family.vercel.app", desks: Object.fromEntries(["riverside", "hillview", "school", "camp"].map((id) => [id, `https://every-door-${id}.vercel.app`])) };
const cors = { "access-control-allow-origin": "*" }, safe = { "x-content-type-options": "nosniff", "referrer-policy": "no-referrer" };
const desks = await loadDesks();
await build(LIVE, desks);
for (const id of ["family", ...desks.map((d) => d.info.id)]) {
  const root = join(out, id, ".vercel/output"), fn = join(root, "functions/api.func");
  await rm(root, { recursive: true, force: true }); await mkdir(root, { recursive: true });
  await cp(join(here, "dist", id), join(root, "static"), { recursive: true });
  const routes = [
    { src: "/.*", headers: safe, continue: true },
    { src: "/((agent-manifest|links|agent-mcp|[a-z_]+\\.network)\\.json|\\.well-known/.*)", headers: { ...cors, "cache-control": "no-cache" }, continue: true },
    { src: "/runtime/sandbox-worker\\.js", headers: { "content-security-policy": "default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'" }, continue: true },
    { handle: "filesystem" },
    ...(id === "family" ? [] : [{ src: "/api/.*", dest: "/api" }]),
  ];
  await writeFile(join(root, "config.json"), JSON.stringify({ version: 3, routes }, null, 2));
  if (id === "family") continue;
  await cp(join(here, "lib"), join(fn, "lib"), { recursive: true }); await rm(join(fn, "lib/memory-store.mjs"));
  await cp(join(here, "desks", `${id}.mjs`), join(fn, "desk-data.mjs")); await cp(join(here, "vercel/api.mjs"), join(fn, "index.mjs"));
  await cp(join(here, "node_modules/any-ascii"), join(fn, "node_modules/any-ascii"), { recursive: true });
  await writeFile(join(fn, ".vc-config.json"), JSON.stringify({ runtime: "nodejs22.x", handler: "index.mjs", launcherType: "Nodejs", shouldAddHelpers: false }));
}
