// The animated part, drawn on the same canvas as the rest. Runs in the page, so it can't import anything.
// k: seconds since the scene started. at: when each spoken line starts.
window.drawDoors = (g, k, at, W, H) => {
  const INK = "#1f2433", BLUE = "#1f4fa3", RED = "#b3363c", TAU = Math.PI * 2;
  const clamp = (x) => Math.min(1, Math.max(0, x)), ease = (x) => { x = clamp(x); return x < 0.5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2; }, over = (from, dur) => ease((k - from) / dur);
  const pop = (from, dur = 0.45) => { const x = clamp((k - from) / dur); return x === 0 ? 0 : 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2; }, mix = (a, b, e) => a + (b - a) * e;
  const rr = (x, y, w, h, r, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); }, font = (px, w = 500) => { g.font = `${w} ${px}px Inter, sans-serif`; };
  const put = (x, y, s, f, a = 1) => { if (s <= 0 || a <= 0) return; g.save(); g.translate(x, y); g.scale(s, s); g.globalAlpha *= clamp(a); f(); g.restore(); };
  const shadow = (on) => { g.shadowColor = on ? "rgba(31,36,51,.18)" : "transparent"; g.shadowBlur = on ? 34 : 0; g.shadowOffsetY = on ? 12 : 0; };
  const DOORS = [[330, 270, "Hospital", BLUE], [330, 720, "School shelter", "#0f766e"], [1590, 720, "Relief camp", "#b45309"], [1590, 270, "Hospital", "#8a3557"]], MID = [960, 480];
  const [t0, t1, t2, t3] = at, step = 1.08, visit = DOORS.map((_, i) => t0 + 0.55 + i * step), hub = t3 - 0.35, land = DOORS.map((_, i) => t3 + 2.0 + i * 0.16);
  // background: a soft light that drifts
  g.fillStyle = "#f4f6fb"; g.fillRect(0, 0, W, H);
  for (const [x, y, r, c] of [[300 + 60 * Math.sin(k / 3), 960, 900, "rgba(126,160,226,.42)"], [1650, 80 + 40 * Math.cos(k / 3), 760, "rgba(245,200,140,.34)"]]) { const f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, c); f.addColorStop(1, "rgba(244,246,251,0)"); g.fillStyle = f; g.fillRect(0, 0, W, H); }

  // the walk between doors, and a camera that follows it
  const P = DOORS.map(([x, y]) => [x + (x < 960 ? 150 : -150), y + 62]);
  const leg = (i, e) => { const [a, b] = [P[i], P[i + 1]], side = i === 1 ? [0, -70] : [(a[0] < 960 ? 1 : -1) * 170, 0], c = [(a[0] + b[0]) / 2 + side[0] * 2, (a[1] + b[1]) / 2 + side[1] * 2]; return [0, 1].map((j) => (1 - e) ** 2 * a[j] + 2 * e * (1 - e) * c[j] + e * e * b[j]); };
  let walker = P[0], done = 0; for (let i = 0; i < 3; i++) { const e = over(visit[i] + 0.42, step - 0.42); if (e > 0) { walker = leg(i, e); done = i + e; } }
  const out = over(t1 - 0.75, 0.9), zoom = mix(1.75, 1, out), hw = W / 2 / zoom, hh = H / 2 / zoom, cam = [Math.max(hw, Math.min(W - hw, walker[0])), Math.max(hh, Math.min(H - hh, walker[1] - 40))];
  g.save(); g.translate(W / 2, H / 2); g.scale(zoom, zoom); g.translate(-mix(cam[0], W / 2, out), -mix(cam[1], H / 2, out));

  const gone = 1 - over(t1 - 0.3, 0.6);
  if (gone > 0) { g.globalAlpha = gone; g.strokeStyle = "#8b93a7"; g.lineWidth = 5; g.lineCap = "round"; g.setLineDash([1, 15]); g.beginPath(); g.moveTo(...P[0]); for (let i = 0; i < 3; i++) for (let s = 1; s <= 30 && i + s / 30 <= done + 0.001; s++) g.lineTo(...leg(i, s / 30)); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }

  const rows = (w, n, seed) => { for (let i = 0; i < n; i++) { rr(-w / 2 + 14, -n * 13 + i * 26 + 7, 12, 12, 6, "#b9c3da"); rr(-w / 2 + 36, -n * 13 + i * 26 + 8, (w - 56) * (0.55 + 0.4 * Math.abs(Math.sin(seed + i * 2.3))), 10, 5, "#cdd5e6"); } };
  const sheet = (w, h, n, seed) => { shadow(true); rr(-w / 2, -h / 2, w, h, 12, "#fff"); shadow(false); rows(w, n, seed); };
  const person = (c) => { shadow(true); rr(-34, -34, 68, 68, 34, c); shadow(false); g.fillStyle = "#fff"; g.beginPath(); g.arc(0, -9, 11, 0, TAU); g.fill(); g.beginPath(); g.arc(0, 22, 19, Math.PI, TAU); g.fill(); };
  const bubble = (text, c) => { font(25, 600); const w = g.measureText(text).width + 40; shadow(true); rr(-w / 2, -24, w, 48, 24, c); shadow(false); g.fillStyle = "#fff"; g.textAlign = "center"; g.fillText(text, 0, 9); };

  // four lines leave the phone, each with its own copy of the card
  const curve = ([x, y], e) => { const s = x < 960 ? -1 : 1, a = [960 + s * 152, 480], b = [x - s * 104, y + 8], m = 960 + s * 300; return [(1 - e) ** 3 * a[0] + 3 * (1 - e) ** 2 * e * m + 3 * (1 - e) * e * e * m + e ** 3 * b[0], (1 - e) ** 3 * a[1] + 3 * (1 - e) ** 2 * e * a[1] + 3 * (1 - e) * e * e * b[1] + e ** 3 * b[1]]; };
  const go = DOORS.map((_, i) => over(land[i] - 1.0, 1.0));
  DOORS.forEach((d, i) => { if (go[i] <= 0) return; g.strokeStyle = d[3]; g.globalAlpha = 0.75; g.lineWidth = 5; g.beginPath(); for (let s = 0; s <= 40; s++) g.lineTo(...curve(d, (go[i] * s) / 40)); g.stroke(); g.globalAlpha = 1; });

  const pool = over(t1 - 0.25, 1.0), back = over(hub - 0.45, 0.8); // the lists fly into one public list, and later home again
  DOORS.forEach(([x, y, label, c], i) => {
    const knock = over(visit[i], 0.22) * (1 - over(visit[i] + 0.62, 0.3)), lend = over(t1 - 0.5, 0.35) * (1 - over(hub + 0.4, 0.4)), take = over(land[i] - 0.05, 0.35), open = Math.max(knock * 0.8, lend * 0.55, take);
    put(x, y, 1, () => {
      shadow(true); rr(-92, -128, 184, 256, 16, "#fff"); shadow(false); rr(-80, -116, 160, 244, 8, "#dfe6f4");
      if (take > 0) put(0, 4, 0.92, () => { sheet(140, 186, 6, i); const scan = clamp((k - land[i] - 0.3) / 1.1); if (scan > 0) { const yy = -70 + 26 * Math.min(5, Math.floor(scan * 6)); g.globalAlpha = 0.28; rr(-66, yy - 1, 132, 22, 6, c); g.globalAlpha = 1; } });
      const w = 160 * (1 - 0.8 * open), sk = 26 * open; g.fillStyle = c; g.beginPath(); g.moveTo(-80, -116); g.lineTo(-80 + w, -116 + sk); g.lineTo(-80 + w, 128 + sk * 0.5); g.lineTo(-80, 128); g.closePath(); g.fill();
      g.fillStyle = "rgba(255,255,255,.18)"; g.beginPath(); g.moveTo(-80 + w * 0.16, -92 + sk * 0.2); g.lineTo(-80 + w * 0.84, -92 + sk * 0.85); g.lineTo(-80 + w * 0.84, -8 + sk * 0.7); g.lineTo(-80 + w * 0.16, -8 + sk * 0.15); g.closePath(); g.fill();
      g.fillStyle = "#fff"; g.beginPath(); g.ellipse(-80 + w * 0.86, 26 + sk * 0.7, 8 * (1 - 0.6 * open), 8, 0, 0, TAU); g.fill();
      font(28, 600); g.fillStyle = INK; g.textAlign = "center"; g.fillText(label, 0, 172);
    });
    put(x, y - 92, pop(visit[i] + 0.16, 0.35), () => bubble("Not here", "#5b647a"), 1 - over(t1 - 0.75, 0.3));
    if (pool > 0 && back < 1) { const e = pool * (1 - back), q = [mix(x, MID[0] + (i - 1.5) * 10, e), mix(y, MID[1] + (i - 1.5) * 8, e)]; put(q[0], q[1], mix(0.7, 1.5, e), () => { g.rotate((i - 1.5) * 0.12 * Math.sin(Math.PI * e)); sheet(200, 270, 9, i); }, Math.min(1, pool * 5) * (1 - over(hub + 0.1, 0.3))); }
  });
  put(...walker, 1, () => person(BLUE), Math.min(1, pop(0.05)) * gone);

  // one public list, and the two people who can read it
  const list = over(t1 + 0.6, 0.35) * (1 - over(hub - 0.5, 0.3));
  put(MID[0], MID[1] - 238, mix(0.7, 1, list), () => bubble("One public list", INK), list);
  const look = (when, s, c, name) => { const a = Math.min(1, pop(when)) * (1 - over(hub - 0.5, 0.3)), e = over(when + 0.25, 0.45); if (a <= 0) return; const x = 960 + s * 330;
    if (e > 0) { g.globalAlpha = 0.17 * a; g.fillStyle = c; g.beginPath(); g.moveTo(x - s * 40, 470); g.lineTo(mix(x, 960 + s * 20, e), mix(470, 372, e)); g.lineTo(mix(x, 960 + s * 20, e), mix(470, 560, e)); g.fill(); g.globalAlpha = a; g.strokeStyle = c; g.lineWidth = 6; g.beginPath(); g.roundRect(960 - 142 - s * 4, 441 - s * 4, 284, 44, 10); g.globalAlpha = a * e; g.stroke(); g.globalAlpha = 1; }
    put(x, 470, 1.45 * pop(when), () => person(c), a); put(x, 562, pop(when + 0.1), () => bubble(name, c), a); };
  look(t2 + 0.55, -1, BLUE, "His sister"); look(t2 + 1.75, 1, RED, "A stalker");

  // the phone and its card
  const ph = pop(hub + 0.25, 0.5); put(MID[0], MID[1], 1.3 * ph, () => { shadow(true); rr(-112, -200, 224, 400, 34, INK); shadow(false); rr(-100, -188, 200, 376, 24, "#fff"); rr(-30, -178, 60, 10, 5, INK);
    rr(-82, -128, 164, 176, 14, "#e9eefa"); font(20, 600); g.fillStyle = BLUE; g.textAlign = "left"; g.fillText("Looking for", -66, -96); [["My brother", 0], ["Age 34", 1], ["Tattoo, left arm", 2]].forEach(([s, i]) => { g.globalAlpha = over(hub + 0.55 + i * 0.16, 0.25); font(18, 500); g.fillStyle = INK; g.fillText(s, -66, -58 + i * 34); }); g.globalAlpha = 1;
    const press = over(t3 + 0.75, 0.12) * (1 - over(t3 + 0.9, 0.15)); put(0, 112, 1 - 0.08 * press, () => { rr(-82, -30, 164, 60, 30, BLUE); g.fillStyle = "#fff"; g.textAlign = "center"; font(22, 600); g.fillText("Ask once", 0, 8); }); });
  DOORS.forEach((d, i) => { if (go[i] > 0 && go[i] < 1) { const [x, y] = curve(d, go[i]); put(x, y, 1, () => { shadow(true); rr(-34, -24, 68, 48, 10, "#fff"); shadow(false); rr(-24, -12, 40, 8, 4, d[3]); rr(-24, 4, 28, 8, 4, "#cdd5e6"); }); } });
  DOORS.forEach(([x, y, , c], i) => put(x + 84, y - 118, pop(land[i] + 1.35, 0.4), () => { shadow(true); rr(-27, -27, 54, 54, 27, "#fff"); shadow(false); g.strokeStyle = c; g.lineWidth = 5; g.beginPath(); g.arc(0, -5, 8, Math.PI, TAU); g.stroke(); rr(-13, -5, 26, 19, 5, c); })); // a lock: the list stays theirs
  g.restore();
};
