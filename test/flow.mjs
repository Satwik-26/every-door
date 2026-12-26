// Drives the real pages: node server.mjs first, then node test/flow.mjs [screenshot folder]
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const { chromium } = createRequire("/opt/")("playwright");
const shots = process.argv[2], browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } }), page = await ctx.newPage();
const shot = (p, name) => shots && p.screenshot({ path: `${shots}/${name}.png`, fullPage: true });
const errors = [], posts = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("request", (r) => { if (r.url().endsWith("/api/ask")) posts.push(r.postDataJSON()); });
await page.goto("http://127.0.0.1:8080/");
await page.waitForFunction(() => !document.querySelector("#assistant-status").textContent.startsWith("Connecting"));
await page.click("text=A sister looking for Suresh");
await page.click("text=Choose who to ask");
await shot(page, "1-consent");
await page.click("text=Don't send");
assert.equal(posts.length, 0, "refusing sends nothing");
await page.click("text=Choose who to ask");
await page.click("text=Send to ticked desks");
await page.waitForFunction(() => document.querySelectorAll("article.waiting").length === 4);
assert.equal(posts.length, 4, "one request to each desk");
const waiting = await page.textContent("#answers");
const room = await page.evaluate(() => sessionStorage.getItem("room"));
const staff = await ctx.newPage();
await staff.goto(`http://localhost:8081/staff/#${room}`);
await staff.waitForSelector("article"); await shot(staff, "2-staff");
await staff.click("article >> nth=0 >> text=Tell the family");
await staff.waitForFunction(() => document.querySelector("article [role=alert]").textContent); // refused without the person's yes
assert.equal(await page.textContent("#answers"), waiting);
await staff.check("article >> nth=0 >> input"); await staff.click("article >> nth=0 >> text=Tell the family");
await staff.waitForSelector(".done");
await page.waitForSelector("article.found", { timeout: 8000 }); await shot(page, "3-answer");
console.log(await page.textContent("#answers"));
const other = await (await browser.newContext()).newPage();
await other.goto("http://localhost:8081/staff/"); await other.waitForSelector("text=No requests yet");
for (const port of [8082, 8083, 8084]) { // no other desk has a match, and the family isn't told
  await staff.goto("about:blank"); await staff.goto(`http://localhost:${port}/staff/#${room}`); await staff.waitForSelector("text=is looking for");
  console.log(port, (await staff.textContent("#requests")).slice(0, 160));
}
assert.equal(await page.locator("article.waiting").count(), 3);
for (const port of [8080, 8081]) for (const path of ["desks/riverside.mjs", "server.mjs", "../../desks/riverside.mjs", "%2e%2e/%2e%2e/desks/riverside.mjs"]) assert.equal((await fetch(`http://localhost:${port}/${path}`)).status, 404);
// The boy who can't say his name: staff can't release him, only ask the family to get in touch.
await page.click("text=A father looking for his son"); await page.click("text=Choose who to ask"); await page.click("text=Send to ticked desks");
await page.waitForFunction(() => document.querySelectorAll("#answers article").length === 8);
await staff.goto("about:blank"); await staff.goto(`http://localhost:8081/staff/#${room}`); await staff.waitForSelector("text=No name given");
const boy = staff.locator("section", { hasText: "Bikash" });
assert.equal(await boy.locator("text=Tell the family").count(), 0); await shot(staff, "4-boy");
await boy.locator("text=Ask family to contact us").first().click(); await page.waitForSelector("article.contact", { timeout: 8000 });
const phone = await browser.newPage({ viewport: { width: 390, height: 844 } }); await phone.goto("http://127.0.0.1:8080/"); await phone.click("text=A sister looking for Suresh"); await phone.waitForTimeout(900);
assert.ok(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "no sideways scroll on a phone"); await shot(phone, "5-phone"); await phone.click("text=Choose who to ask"); await shot(phone, "6-phone-consent");
// Planted instructions and code: nothing runs on the staff page, and the card can't change behind an open approval box.
const bad = await (await browser.newContext()).newPage(); await bad.goto("http://127.0.0.1:8080/"); await bad.waitForFunction(() => document.querySelector("#staff-links a"));
await bad.click("text=A sister looking for Suresh"); await bad.fill("[name=askerName]", "<img src=x onerror=window.hacked=1>");
await bad.click("text=Choose who to ask"); let sent = 0; bad.on("request", (r) => { if (r.url().endsWith("/api/ask")) sent += 1; });
await bad.evaluate(async () => (await import("./page.js")).App.page.fillCard({ name: "Someone Else" }));
assert.equal(await bad.inputValue("[name=spellings]"), "", "a new name drops the old spellings");
await bad.click("text=Send to ticked desks"); await bad.waitForSelector("text=The card changed while you were choosing"); assert.equal(sent, 0);
await bad.click("text=Choose who to ask"); await bad.click("text=Send to ticked desks"); await bad.waitForFunction(() => document.querySelectorAll("#answers article").length === 4);
await bad.goto(`http://localhost:8081/staff/#${await bad.evaluate(() => sessionStorage.getItem("room"))}`); await bad.waitForSelector("text=<img src=x"); assert.equal(await bad.evaluate(() => window.hacked), undefined);
assert.deepEqual(errors, []); await browser.close(); console.log("flow ok");
