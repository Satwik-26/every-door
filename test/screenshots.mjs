// 3:2 pictures of the live site for the Devpost gallery: node test/screenshots.mjs <folder>
import { createRequire } from "node:module";
const { chromium } = createRequire("/opt/")("playwright");
const out = process.argv[2], browser = await chromium.launch(), ctx = await browser.newContext({ viewport: { width: 1320, height: 880 }, deviceScaleFactor: 2 });
const page = await ctx.newPage(), shot = async (p, name) => { await p.waitForTimeout(1200); await p.screenshot({ path: `${out}/${name}.png` }); };
await page.goto("https://every-door-family.vercel.app/"); await page.waitForFunction(() => !document.querySelector("#assistant-status").textContent.startsWith("Connecting"));
await shot(page, "1-family-page");
await page.click("text=A sister looking for Suresh"); await shot(page, "2-card-filled");
await page.click("text=Choose who to ask"); await shot(page, "3-what-will-be-sent");
await page.click("text=Send to ticked desks"); await page.waitForFunction(() => document.querySelectorAll("article.waiting").length === 4);
const staff = await ctx.newPage(); await staff.goto(await page.getAttribute("#staff-links a", "href")); await staff.waitForSelector("article"); await shot(staff, "4-nurse-checks");
await staff.check("article >> nth=0 >> input"); await staff.click("article >> nth=0 >> text=Tell the family"); await staff.waitForSelector(".done");
await page.waitForSelector("article.found", { timeout: 8000 }); await page.locator("article.found").evaluate((e) => e.scrollIntoView({ block: "center" })); await shot(page, "5-found");
await browser.close();
