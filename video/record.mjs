// Records the real sites for the demo video: node video/record.mjs <folder> [live]
// Saves every screen change with its time, the mouse path, and named moments (marks) with what was on screen where.
import { createRequire } from "node:module";
import { mkdir, writeFile } from "node:fs/promises";
const { chromium } = createRequire("/opt/")("playwright");
const [dir, mode] = process.argv.slice(2), live = mode === "live";
const FAMILY = live ? "https://every-door-family.vercel.app/" : "http://127.0.0.1:8080/";
const browser = await chromium.launch({ args: ["--force-device-scale-factor=2", "--window-size=1480,722"], proxy: { server: process.env.HTTPS_PROXY, bypass: "127.0.0.1,localhost" } });
const ctx = await browser.newContext({ viewport: null });
const now = () => Date.now() / 1000, wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function record(name) {
  const page = await ctx.newPage(), out = `${dir}/${name}`, log = { frames: [], mouse: [], marks: {} }; await mkdir(out, { recursive: true });
  page.on("pageerror", (e) => console.log(name, "page error", e.message));
  const cdp = await ctx.newCDPSession(page), writes = []; let at = [740, 700];
  cdp.on("Page.screencastFrame", (f) => { const file = `${String(log.frames.length).padStart(5, "0")}.jpg`; log.frames.push([f.metadata.timestamp, file]); writes.push(writeFile(`${out}/${file}`, Buffer.from(f.data, "base64"))); cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {}); });
  const self = {
    page, start: () => cdp.send("Page.startScreencast", { format: "jpeg", quality: 93, maxWidth: 2960, maxHeight: 1444, everyNthFrame: 1 }),
    async mark(label, sel) { const box = sel && await page.locator(sel).first().boundingBox(); log.marks[label] = { t: now(), box }; console.log(name, label); },
    async show(sel, block = "center") { await page.locator(sel).first().evaluate((x, block) => { const r = x.getBoundingClientRect(); if (block !== "center" || r.top < 20 || r.bottom > innerHeight - 20) x.scrollIntoView({ block, behavior: "smooth" }); }, block); await wait(700); },
    async move(sel) { await self.show(sel); const b = await page.locator(sel).first().boundingBox(), to = [b.x + b.width / 2, b.y + b.height / 2], from = at; for (let i = 1; i <= 24; i++) { const k = i / 24, e = k * k * (3 - 2 * k); at = [from[0] + (to[0] - from[0]) * e, from[1] + (to[1] - from[1]) * e]; await page.mouse.move(...at); log.mouse.push([now(), ...at, 0]); await wait(20); } },
    async click(sel) { await self.move(sel); await wait(250); log.mouse.push([now(), ...at, 1]); await page.mouse.down(); await wait(70); await page.mouse.up(); },
    async type(sel, text, ms = 45) { await self.click(sel); await page.keyboard.type(text, { delay: ms }); },
    async stop() { await cdp.send("Page.stopScreencast"); await Promise.all(writes); await writeFile(`${out}/log.json`, JSON.stringify(log)); console.log(name, log.frames.length, "frames"); },
  };
  return self;
}
const f = await record("family"); await f.page.goto(FAMILY);
await f.page.evaluate(async () => (await import("./runtime/byok.js")).upsertByokProfile({ name: "Google", router: "https://generativelanguage.googleapis.com/v1beta/openai", model: "models/gemini-3.5-flash-lite", key: "dummy" }));
await f.page.reload(); await f.page.waitForFunction(() => /^Who are you/.test(document.querySelector("#ns-msgs .ns-msg.bot")?.textContent || ""));
await f.page.evaluate(() => { document.documentElement.style.scrollBehavior = "auto"; document.querySelector("#ch").scrollIntoView({ block: "start" }); scrollBy(0, -14); });
await wait(600); await f.start(); await f.mark("open", "#ns-msgs"); await wait(500);
await f.mark("typing", "#ns-input"); await f.type("#ns-input", "Mera bhai Suresh Tamang, 34 saal, left arm pe tattoo hai. Sona bridge ke paas bus mein tha.");
await wait(400); await f.click("#ns-send"); await f.mark("sent", "#ns-msgs");
await f.page.waitForFunction(() => document.querySelector("[name=name]").value, null, { timeout: 60000 }); await f.mark("filled", "#card");
await f.page.waitForFunction(() => document.querySelector(".ns-inputbar").dataset.turnActive === "false"); await wait(1800);
await f.mark("asked"); await f.show("[name=name]"); await f.mark("card", "#card"); await wait(2200); await f.show("text=Choose who to ask"); await f.mark("contact", "[name=askerName]");
await f.type("[name=askerName]", "Asha Tamang", 40); await f.type("[name=askerPhone]", "+00 555 0199", 35); await f.type("[name=relation]", "sister", 40); await wait(500);
await f.mark("choose"); await f.click("text=Choose who to ask"); await f.page.waitForSelector("dialog.consent"); await wait(300); await f.mark("consent", "dialog.consent"); await wait(3500); await f.move("dialog.consent dl"); for (let i = 0; i < 12; i++) { await f.page.mouse.wheel(0, 20); await wait(40); } await f.mark("desks", "dialog.consent"); await wait(3500);
await f.mark("approve"); await f.click("text=Send to ticked desks"); await f.page.waitForFunction(() => document.querySelectorAll("#answers article").length === 4, null, { timeout: 30000 });
await f.show("#answers article:last-child"); await f.mark("waiting", "#answers"); await wait(4000);
const room = await f.page.evaluate(() => sessionStorage.getItem("room")), staffUrl = await f.page.locator("#staff-links a").first().getAttribute("href");
const n = await record("nurse"); await n.page.goto(staffUrl); await n.page.waitForSelector("article"); await wait(500); await n.start(); await n.mark("open", "section"); await wait(2500);
await n.page.evaluate(() => document.querySelector("article").scrollIntoView({ block: "center" })); await wait(400); await n.mark("match", "article"); await wait(6000);
await n.mark("ask", "article input"); await n.click("article input"); await wait(900); await n.mark("release"); await n.click("article >> text=Tell the family"); await n.page.waitForSelector(".done"); await n.mark("done", ".done");
await f.page.waitForSelector("article.found", { timeout: 15000 }); await f.mark("found", "article.found"); await wait(5000); await n.stop(); await f.stop();
// The stranger uses a separate visit, so nothing carries over from the sister.
const s = await record("stranger"); await s.page.goto(FAMILY); await s.page.evaluate(() => sessionStorage.clear()); await s.page.reload(); await s.page.waitForSelector("text=A stranger hunting for Suresh"); await wait(800);
await s.start(); await s.mark("open", "text=A stranger hunting for Suresh"); await wait(500); await s.click("text=A stranger hunting for Suresh"); await wait(1500); await s.page.evaluate(() => document.querySelector("#ch").scrollIntoView({ block: "start" })); await wait(500); await s.mark("card", "#card"); await wait(2500);
await s.click("text=Choose who to ask"); await wait(1200); await s.click("text=Send to ticked desks"); await s.page.waitForFunction(() => document.querySelectorAll("#answers article").length === 4, null, { timeout: 30000 });
await s.show("#answers article:last-child"); await s.mark("waiting", "#answers"); await wait(5000); await s.stop();
console.log("room", room); await browser.close();
