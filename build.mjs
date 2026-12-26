// Turns sites/ and the public half of each desks/*.mjs into one folder per website in dist/.
// Desk lists are never written there, so no published file can hold them.
import { cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { join } from "node:path";

const here = import.meta.dirname, dist = join(here, "dist");
const BUILD_NETWORK = process.env.BUILD_NETWORK || join(here, "../cognizant-ai-labs/agentic-web/skills/agentify-website/scripts/build_network.mjs");
const ORDER = ["riverside", "hillview", "school", "camp"];
// The demo's four desks first, then any made with kit/make-desk.mjs.
const IDS = (await readdir(join(here, "desks"))).filter((f) => f.endsWith(".mjs")).map((f) => f.slice(0, -4)).sort((a, b) => (ORDER.indexOf(a) + 1 || 99) - (ORDER.indexOf(b) + 1 || 99) || a.localeCompare(b));
export const LOCAL = { family: "http://127.0.0.1:8080", desks: Object.fromEntries(IDS.map((id, i) => [id, `http://localhost:${8081 + i}`])) };
export const loadDesks = () => Promise.all(IDS.map((id) => import(`./desks/${id}.mjs`)));

const json = (path, value) => writeFile(path, JSON.stringify(value, null, 2));
async function fill(folder, words) {
  for (const f of await readdir(folder, { recursive: true })) {
    if (!/\.(html|hocon)$/.test(f)) continue;
    const path = join(folder, f), text = await readFile(path, "utf8");
    await writeFile(path, text.replace(/\{\{(\w+)\}\}/g, (_, k) => { if (!(k in words)) throw new Error(`${f}: no value for ${k}`); return words[k]; }));
  }
}
async function site({ folder, source, words, brand, network, frontMan, description, queries, tools, peers }) {
  const out = join(dist, folder);
  await cp(join(here, "sites", source), out, { recursive: true });
  await cp(join(here, "runtime"), join(out, "runtime"), { recursive: true });
  await cp(join(here, "sites/family/style.css"), join(out, "style.css"));
  await fill(out, words);
  await cp(join(out, "network.hocon"), join(out, `${network}.hocon`)); await rm(join(out, "network.hocon"));
  await json(join(out, "links.json"), { version: 1, networks: { [network]: {} } });
  await json(join(out, "agent-manifest.json"), {
    brand, networks: [{ name: network, front_man: frontMan, hocon: `./${network}.network.json`, description, tags: ["agentified-website"], sample_queries: queries }],
    llm_router: { base_url: "https://api.otari.ai/api/v1", mock: false, byok_router: "https://api.otari.ai/api/v1" }, allowed_peers: peers,
    peer_policy: { mode: "closed", deny_origins: [], note: peers.length ? "Calls only the desks in allowed_peers, after the visitor agrees." : "Local agents and page-local actions only." },
    agent_mcp: { protocol: "nsdeploy-agent-mcp/v1", network, front_man: frontMan, available: false, reason: "This is a static bundle; a public MCP facade requires an application host." },
    theme: { primary: "#1f4fa3" }, linking: { protocol: "nsdeploy-link/v1", exports: [{ network, front_man: frontMan, aliases: [network, frontMan], url: network }], imports: [], link_updates: { mode: "browser-local" } },
    deployment: { mode: "static", self_contained_runtime: true, browser_mock: false, direct_byok: true, direct_mcp_requires_cors: true, public_mcp_facade: false },
    actions: { version: 1, module: "./site-actions.js", bridge: "./bridge/action-bridge.html", agentTools: tools },
  });
  await promisify(execFile)(process.execPath, [BUILD_NETWORK, join(out, `${network}.hocon`), "--manifest", join(out, "agent-manifest.json")]);
}

export async function build(origins, desks) {
  await rm(dist, { recursive: true, force: true }); await mkdir(dist);
  const publicDesks = desks.map(({ info }) => ({ ...info, origin: origins.desks[info.id] }));
  await Promise.all(publicDesks.map(async (d) => {
    await site({ folder: d.id, source: "desk", brand: d.name, network: d.network, frontMan: "desk_helper", peers: [], tools: ["get_desk_info"],
      words: { name: d.name, place: d.place, phone: d.phone, family: origins.family },
      description: "Ask who this desk helps, where it is and how to ask about a missing person.",
      queries: ["Do you have children who can't say their name?", "Which languages is your list written in?", "Is Suresh there?"] });
    const { id, network, origin, ...facts } = d;
    await writeFile(join(dist, d.id, "desk-info.js"), `export const deskInfo = ${JSON.stringify({ ...facts, howToAsk: "Send a card from Every Door, or call. Staff check with the person before they answer.", note: "Demo desk. Everyone here is made up." }, null, 2)};\n`);
  }));
  const url = (d) => `${d.origin}/${d.network}`;
  await site({ folder: "family", source: "family", brand: "Every Door", network: "every_door", frontMan: "search_helper", peers: publicDesks.map((d) => d.origin), tools: ["get_search", "fill_card", "ask_desks", "check_answers"],
    words: { desk_urls: publicDesks.map((d) => JSON.stringify(url(d))).join(", "), desk_labels: JSON.stringify(Object.fromEntries(publicDesks.map((d) => [url(d), d.name]))) },
    description: "Tell it who you're looking for, in any language. It fills in one card and asks every hospital and shelter you choose.",
    queries: ["Mera bhai Suresh Tamang, 34 saal, left arm pe tattoo, Sona bridge ke paas bus mein tha.", "Ask every desk now.", "Has anyone answered?", "Can you tell me if he is alive?"] });
  await writeFile(join(dist, "family", "desks.js"), `// The desks this site can ask. Nothing is sent to one until the visitor ticks it and agrees.\nexport const DESKS = ${JSON.stringify(publicDesks.map(({ id, name, place, origin }) => ({ id, name, place, origin })), null, 2)};\n`);
}
