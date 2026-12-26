// Joins the recording, voice and subtitles into one video: node video/render.mjs <recording folder> <voice folder> <out.mp4> [still seconds,...]
import { createRequire } from "node:module"; import { readFile, writeFile, mkdir } from "node:fs/promises"; import { createServer } from "node:http";
import { execFileSync, spawn } from "node:child_process"; import { join } from "node:path"; import { SCENES } from "./script.mjs";
const { chromium } = createRequire("/opt/")("playwright");
const [rec, voice, outFile, stills] = process.argv.slice(2), FPS = 30, clips = {};
for (const n of ["family", "nurse", "stranger"]) clips[n] = JSON.parse(await readFile(join(rec, n, "log.json"), "utf8"));
const lengths = JSON.parse(await readFile(join(voice, "lengths.json"), "utf8"));
const at = (clip, [mark, off]) => clips[clip].marks[mark].t + off;
let T = 0; const lines = [], scenes = SCENES.map((s) => {
  const start = T; let t = T + (s.id === "open" ? 0.3 : 0.15);
  (s.say || []).forEach(([line, pause], i) => { const len = lengths[`${s.id}-${i}`]; lines.push({ text: line, start: t, end: t + len, file: `${s.id}-${i}.wav` }); t += len + pause + 0.35; }); // this voice talks fast, so give each line room
  if (s.split) { const from = at("nurse", ["release", 0.6]), gap = at("family", ["found", 0]) - from, shown = Math.min(gap, 3.6); s = { ...s, from, gap, shown, dur: shown + 3.2 }; }
  const dur = s.dur || t - start; T += dur;
  if (!s.clip) return { ...s, start, dur };
  const a = at(s.clip[0], s.clip[1]), b = at(s.clip[0], s.clip[2]); return { ...s, start, dur, from: a, to: b, rate: Math.max(1, (b - a) / dur) };
});
console.log(scenes.map((s) => `${s.start.toFixed(1)} ${s.id} ${s.dur.toFixed(1)}s x${(s.rate || 1).toFixed(2)}`).join("\n"), `\ntotal ${T.toFixed(1)} s`);
if (T >= 118) throw new Error("Too long. The contest limit is under 2 minutes.");
const server = createServer(async (q, r) => { try { r.end(q.url === "/" ? "<!doctype html><canvas id=c width=1920 height=1080></canvas><style>body{margin:0}canvas{display:block}</style>" : await readFile(join(rec, decodeURIComponent(q.url)))); } catch { r.statusCode = 404; r.end(); } }).listen(0);
const url = `http://127.0.0.1:${server.address().port}/`;
function setup({ scenes, lines, clips }) {
  const g = document.querySelector("#c").getContext("2d"), INK = "#1f2433", BLUE = "#1f4fa3", BAR = 46, H = 936, TOP = BAR, SUB = TOP + H, cache = new Map();
  const ease = (k) => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); }, font = (px, w = 400) => { g.font = `${w} ${px}px Inter, sans-serif`; };
  const load = (src) => { if (!cache.has(src)) { if (cache.size > 40) cache.delete(cache.keys().next().value); cache.set(src, new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; })); } return cache.get(src); };
  const wrap = (text, max) => { const rows = [""]; for (const w of text.split(" ")) { const n = rows.at(-1) ? `${rows.at(-1)} ${w}` : w; if (g.measureText(n).width > max) rows.push(w); else rows[rows.length - 1] = n; } return rows; };
  const box = (x, y, w, h, r, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
  const frameAt = (clip, t) => { const f = clips[clip].frames; let lo = 0, hi = f.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (f[m][0] <= t) lo = m; else hi = m - 1; } return f[lo][1]; };
  async function view(clip, t, [x, y, w], dx, dw) { // draws part of the page into the strip dx..dx+dw
    const img = await load(`/${clip}/${frameAt(clip, t)}`), h = (w * H) / dw, k = dw / w; y = Math.max(0, Math.min(722 - h, y)); g.save(); g.beginPath(); g.rect(dx, TOP, dw, H); g.clip(); g.imageSmoothingQuality = "high";
    g.drawImage(img, x * 2, y * 2, w * 2, h * 2, dx, TOP, dw, H);
    const m = clips[clip].mouse; let i = m.findIndex((p) => p[0] > t); if (i < 0) i = m.length; const p = m[i - 1];
    if (p) { const cx = dx + (p[1] - x) * k, cy = TOP + (p[2] - y) * k, hit = m.slice(0, i).findLast((q) => q[3]); if (hit && t - hit[0] < 0.45) { const e = (t - hit[0]) / 0.45; g.strokeStyle = `rgba(217,119,6,${1 - e})`; g.lineWidth = 6; g.beginPath(); g.arc(cx, cy, 14 + 40 * e, 0, 7); g.stroke(); }
      g.save(); g.translate(cx, cy); g.scale(1.9, 1.9); g.beginPath(); for (const [a, b] of [[0, 0], [0, 17], [4, 13.4], [6.8, 19.6], [9.6, 18.4], [6.9, 12.4], [12, 12]]) g.lineTo(a, b); g.closePath(); g.fillStyle = "#111"; g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 1.4; g.stroke(); g.restore(); }
    g.restore();
  }
  const bar = (label, dx = 0, dw = 1920) => { g.fillStyle = "#dfe3ec"; g.fillRect(dx, 0, dw, BAR); ["#c5cbd8", "#c5cbd8", "#c5cbd8"].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(dx + 26 + i * 24, BAR / 2, 7, 0, 7); g.fill(); }); font(22, 500); const w = g.measureText(label).width + 60; box(dx + dw / 2 - w / 2, 6, w, 34, 17, "#fff"); g.fillStyle = INK; g.textAlign = "center"; g.fillText(label, dx + dw / 2, 31); };
  const tag = (text, x, y, c = INK) => { font(24, 600); const w = g.measureText(text).width + 36; box(x, y, w, 44, 22, c); g.fillStyle = "#fff"; g.textAlign = "left"; g.fillText(text, x + 18, y + 31); };
  const cards = {
    why(k, s) { drawDoors(g, k, lines.filter((l) => l.file.startsWith("why-")).map((l) => l.start - s.start), 1920, SUB); },
    test(k, s) { const at = lines.filter((l) => l.file.startsWith("test-")).map((l) => l.start - s.start); g.fillStyle = "#f4f6fb"; g.fillRect(0, 0, 1920, SUB); g.textAlign = "left"; g.fillStyle = INK; font(56, 700); g.fillText("The right person shown to staff, in 200 made-up searches", 235, 170);
      font(36, 500); let x = 235; for (const [t, c] of [["The family types ", "#4a5268"], ["Suresh Tamang", BLUE], [", the list says ", "#4a5268"], ["सुरेश तामाङ", BLUE]]) { g.fillStyle = c; g.fillText(t, x, 250); x += g.measureText(t).width; }
      [["Looking for the exact same letters", 8, "#8b93a7"], ["Every Door", 199, BLUE]].forEach(([n, v, c], i) => { const y = 370 + i * 185, e = ease((k - at[i + 1] - 0.3) / 0.9); font(38, 600); g.fillStyle = INK; g.fillText(n, 235, y); box(235, y + 24, 1130, 74, 10, "#e3e7f1"); if (e > 0) { box(235, y + 24, Math.max(20, (1130 * v * e) / 200), 74, 10, c); font(54, 700); g.fillStyle = INK; g.fillText(`${Math.round(v * e)} of 200`, 1400, y + 80); } });
      font(28); g.fillStyle = "#4a5268"; g.fillText("Staff see possible matches, not a sure answer: about 1 wrong person per search, and a possible match 44% of the time", 235, 770); g.fillText("even when the person isn't on any list. That's why a person always checks before anything is sent.", 235, 810); },
    end(k) { g.fillStyle = INK; g.fillRect(0, 0, 1920, SUB); g.textAlign = "center"; g.globalAlpha = ease(k / 0.6); font(130, 700); g.fillStyle = "#fff"; g.fillText("Every Door", 960, 430); font(48); g.fillStyle = "#d5dbea"; g.fillText("Ask once. Every desk checks its own list.", 960, 530); g.globalAlpha = ease((k - 1) / 0.6); font(46, 600); const u = "every-door-family.vercel.app", w = g.measureText(u).width + 80; box(960 - w / 2, 610, w, 84, 42, "#fff"); g.fillStyle = BLUE; g.fillText(u, 960, 668); font(28); g.fillStyle = "#b8c0d4"; g.fillText("A demo with made-up people. Try it without an AI key.", 960, 770); g.globalAlpha = 1; },
  };
  window.draw = async (T) => {
    const s = scenes.findLast((x) => x.start <= T) || scenes[0], k = T - s.start, u = k / s.dur; g.globalAlpha = 1;
    if (s.card) cards[s.card](k, s);
    else if (s.split) { const quick = s.gap / s.shown, t = s.from + (k < s.shown ? k * quick : s.gap + k - s.shown); await view("nurse", t, [370, 20, 700], 0, 956); const z = ease((k - s.shown - 0.2) / 0.9); await view("family", t, [700 + 45 * z, 90 + 130 * z, 720 - 160 * z], 964, 956); g.fillStyle = INK; g.fillRect(956, 0, 8, SUB); bar("every-door-riverside.vercel.app", 0, 956); bar("every-door-family.vercel.app", 964, 956); tag("The nurse", 28, TOP + H - 72); tag("The sister", 992, TOP + H - 72); if (quick > 1.1 && k < s.shown) tag(`Sped up ${quick.toFixed(1)}×`, 1700, TOP + 20, "#92580a"); }
    else { let i = s.cam.findLastIndex((c) => c[0] <= u); const a = s.cam[i], b = s.cam[Math.min(i + 1, s.cam.length - 1)], e = b === a ? 0 : ease((u - a[0]) / (b[0] - a[0])); await view(s.clip[0], Math.min(s.to, s.from + k * s.rate), [1, 2, 3].map((j) => a[j] + (b[j] - a[j]) * e), 0, 1920); bar(s.label);
      if (s.rate > 1.1) tag(`Sped up ${s.rate.toFixed(1)}×`, 1700, TOP + 20, "#92580a");
      if (s.note) { font(32, 500); const rows = wrap(s.note, 710); box(130, TOP + H - 300, 780, rows.length * 46 + 78, 18, "rgba(31,36,51,.94)"); g.textAlign = "left"; font(24, 600); g.fillStyle = "#f5c26b"; g.fillText("What she typed, in English", 165, TOP + H - 255); font(32, 500); g.fillStyle = "#fff"; rows.forEach((r, j) => g.fillText(r, 165, TOP + H - 210 + j * 46)); } }
    g.fillStyle = "#11151f"; g.fillRect(0, SUB, 1920, 1080 - SUB); const line = lines.find((l) => T >= l.start - 0.05 && T < l.end + 0.15);
    if (line) { font(36, 500); g.fillStyle = "#fff"; g.textAlign = "center"; const rows = wrap(line.text, 1640); rows.forEach((r, i) => g.fillText(r, 960, SUB + (rows.length > 1 ? 39 : 61) + i * 41)); }
    const first = scenes[0] === s && k < 0.01; if (!first && k < 0.12 && !s.clip) { /* hard cuts between pages, no fades */ }
  };
}
const browser = await chromium.launch(), open = async () => { const p = await browser.newPage({ viewport: { width: 1920, height: 1080 } }); await p.goto(url); await p.addScriptTag({ path: join(import.meta.dirname, "doors.js") }); await p.evaluate(setup, { scenes, lines, clips }); return p; };
const grab = async (p, t) => { await p.evaluate((t) => window.draw(t), t); return p.screenshot({ type: "jpeg", quality: 96 }); };
await mkdir(join(outFile, "..", "parts"), { recursive: true });
if (stills) { const p = await open(); for (const t of stills.split(",").map(Number)) await writeFile(outFile.replace(/\.mp4$/, `-${String(t).padStart(5, "0")}.jpg`), await grab(p, t)); }
else {
  const total = Math.ceil(T * FPS), N = 4, parts = await Promise.all(Array.from({ length: N }, async (_, n) => {
    const file = join(outFile, "..", "parts", `${n}.mp4`), p = await open(), ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-", "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p", "-r", String(FPS), file], { stdio: ["pipe", "inherit", "inherit"] });
    for (let i = Math.floor((total * n) / N); i < Math.floor((total * (n + 1)) / N); i++) if (!ff.stdin.write(await grab(p, i / FPS))) await new Promise((r) => ff.stdin.once("drain", r));
    ff.stdin.end(); await new Promise((r) => ff.on("close", r)); return file; }));
  await writeFile(join(outFile, "..", "parts", "list.txt"), parts.map((f) => `file '${f}'`).join("\n"));
  const inputs = lines.flatMap((l) => ["-i", join(voice, l.file)]), mix = lines.map((l, i) => `[${i + 1}:a]adelay=${Math.round(l.start * 1000)}[a${i}]`).join(";") + ";" + lines.map((_, i) => `[a${i}]`).join("") + `amix=inputs=${lines.length}:normalize=0,apad,atrim=0:${T.toFixed(3)},loudnorm=I=-15:TP=-1.5:LRA=11,aresample=48000[out]`;
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", join(outFile, "..", "parts", "list.txt"), ...inputs, "-filter_complex", mix, "-map", "0:v", "-map", "[out]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", outFile], { stdio: "inherit" });
  const stamp = (t) => { const ms = Math.round(t * 1000); return `${String(Math.floor(ms / 3600000)).padStart(2, "0")}:${String(Math.floor(ms / 60000) % 60).padStart(2, "0")}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")},${String(ms % 1000).padStart(3, "0")}`; };
  await writeFile(outFile.replace(/\.mp4$/, ".srt"), lines.map((l, i) => `${i + 1}\n${stamp(l.start)} --> ${stamp(l.end)}\n${l.text}\n`).join("\n"));
}
await browser.close(); server.close();
