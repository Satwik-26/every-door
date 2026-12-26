// Talks to the assistant with a real model: GEMINI_API_KEY=... node test/ai.mjs [model]   (node server.mjs first)
// Google's free limit is small, so this sends as few messages as it can. curl is used because it follows the machine's proxy.
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
const { chromium } = createRequire("/opt/")("playwright");
const model = process.argv[2] || "models/gemini-3.5-flash-lite", router = "https://generativelanguage.googleapis.com/v1beta/openai";
const curl = (url, body) => new Promise((done) => { const p = spawn("curl", ["-s", "-m", "90", "-w", "\n%{http_code}", url, "-H", `Authorization: Bearer ${process.env.GEMINI_API_KEY || "dummy"}`, "-H", "content-type: application/json", "--data-binary", "@-"]); let o = ""; p.stdout.on("data", (d) => { o += d; }); p.on("close", () => { const i = o.lastIndexOf("\n"); done([Number(o.slice(i + 1)) || 502, o.slice(0, i)]); }); p.stdin.end(body); });
const browser = await chromium.launch(), ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
let calls = 0; const partners = [];
await ctx.route("https://generativelanguage.googleapis.com/**", async (r) => {
  const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
  if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers: cors });
  const body = r.request().postData(); let out;
  if (!body) return r.fulfill({ status: 200, headers: { ...cors, "content-type": "application/json" }, body: '{"data":[]}' }); // model list
  for (let i = 0; i < 5; i++) { calls += 1; out = await curl(r.request().url(), body); if (out[0] < 429 || process.env.NO_RETRY) break; console.log("  busy", out[0], out[1].replace(/\s+/g, " ").slice(0, 160)); await new Promise((s) => setTimeout(s, 5000 * (i + 1))); }
  if (/\+00 555 0199|Asha/.test(body)) console.log("  !! the visitor's own details reached the AI");
  if (/रमेश|R-0\d|canAnswer|Kamala Gurung/.test(body)) console.log("  !! list data reached the AI");
  return r.fulfill({ status: out[0], headers: { ...cors, "content-type": body.includes('"stream":true') ? "text/event-stream" : "application/json" }, body: out[1] });
});
const page = await ctx.newPage(); page.on("pageerror", (e) => console.log("  page error", e.message));
await page.goto("http://127.0.0.1:8080/");
await page.evaluate(async ([router, model]) => { (await import("./runtime/byok.js")).upsertByokProfile({ name: "test", router, model, key: "dummy" }); }, [router, model]);
await page.reload(); await page.waitForFunction(() => /^Who are you/.test(document.querySelector("#ns-msgs .ns-msg.bot")?.textContent || ""));
const card = () => page.evaluate(async () => (await import("./page.js")).App.page.person());
export async function say(text, { approve = true } = {}) {
  const from = await page.locator("#ns-msgs > *").count(), before = calls, t = Date.now();
  console.log(`\nYOU: ${text}`); await page.fill("#ns-input", text); await page.click("#ns-send");
  let quiet = 0;
  while (quiet < 5 && Date.now() - t < 240000) {
    await page.waitForTimeout(400);
    if (await page.locator("dialog.consent").count()) { console.log("  [approval box] ", approve ? "sent" : "refused"); await page.click(approve ? "text=Send to ticked desks" : "text=Don't send"); quiet = 0; continue; }
    const ask = page.locator(".ns-consent-actions button:visible"); if (await ask.count()) { console.log("  [contact partner?]", (await page.locator(".ns-consent").last().innerText()).replace(/\s+/g, " ")); await ask.first().click(); quiet = 0; continue; }
    quiet = await page.locator('.ns-inputbar[data-turn-active="true"]').count() ? 0 : quiet + 1;
  }
  const said = await page.locator("#ns-msgs > *").evaluateAll((x, n) => x.slice(n).map((e) => e.innerText.replace(/\s+/g, " ").slice(0, 400)), from);
  console.log(said.map((s) => `  | ${s}`).join("\n")); console.log(`  (${calls - before} calls, ${((Date.now() - t) / 1000).toFixed(0)} s)`);
}
const lines = process.env.SAY ? process.env.SAY.split("|") : ["Mera bhai Suresh Tamang, 34 saal, left arm pe tattoo hai. Sona bridge ke paas bus mein tha."];
for (const l of lines) {
  if (l === "+me") { await page.fill("[name=askerName]", "Asha Tamang"); await page.fill("[name=askerPhone]", "+00 555 0199"); continue; }
  await say(l); console.log("  card", JSON.stringify(await card()));
}
if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
console.log("answers", await page.locator("#answers article").evaluateAll((a) => a.map((x) => x.className))); await browser.close();
