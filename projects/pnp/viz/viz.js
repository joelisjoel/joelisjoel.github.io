// The prize in the middle: P vs NP as OpenGoat's agents left it on Dec 12, 2026. Data: viz.json and ids.json, by pipeline/build_viz.py.
// Every mark is data and nothing is random:
//   place      an open claim stands nearer the prize the more layers of unproved work it rests on (log scale, 1 at the base ring)
//   around     each line of attack has its own sector, wider the more open claims and results it has; the widest in the middle
//   blocks     one square per result, stacked behind the line it is under; the dim blocks at the ends are results no open claim rests on
//   strings    one per line, from its head to the prize; its width is the share of claims that deep that got a result, and it brightens with that share, as the dots do
//   the prize  sits where the strings balance
(async () => {
  const $ = id => document.getElementById(id), cv = $('field'), g = cv.getContext('2d');
  const D = await (await fetch('viz.json' + (cv.dataset.v || ''))).json();
  const COL = { '-1': '#4da3ff', '1': '#ff5f64' }, NAME = { '-1': 'P = NP', '1': 'P ≠ NP' }, GOLD = '#ffb547', FG = '#eef1ef', MUTED = '#98a59e';
  const band = h => h === 1 ? 1 : h === 2 ? 2 : h < 5 ? 3 : 5, share = h => D.layers[band(h)][2], pct = h => Math.round(100 * share(h));
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, mono = '"IBM Plex Mono", ui-monospace, Menlo, Consolas, monospace', disp = '"Bricolage Grotesque", system-ui, sans-serif';
  const A = 1.36, R0 = 0.21, R1 = 0.69, HM = Math.max(...['-1', '1'].flatMap(k => D.sides[k].open.map(o => o[2]))) + 1;
  let W = 0, H = 0, DPR = 1, cx = 0, cy = 0, RX = 0, RY = 0, GR = 0, GX = 0, pitch = 4, cam = { z: 1, x: 0, y: 0 }, sel = null, lit = null, tug = still ? 1 : 0, labels = [], ids = null, mode = '', stop = -1, save = () => {};
  const sides = ['-1', '1'].map(k => {
    const S = D.sides[k], n = S.open.length, kids = S.open.map(() => []); S.open.forEach((o, i) => { if (o[1] >= 0) kids[o[1]].push(i); });
    const have = S.open.map(o => o[4]); for (let i = n - 1; i >= 0; i--) if (S.open[i][1] >= 0) have[S.open[i][1]] += have[i];
    const first = []; let at = S.loose; for (const o of S.open) { first.push(at); at += o[4]; }   // where each claim's own results start in ids.json
    return { k, s: +k, S, n, kids, have, first, total: at, ang: new Float64Array(n), px: new Float64Array(n), py: new Float64Array(n), rx: new Float32Array(at), ry: new Float32Array(at), sec: [] };
  });
  const rad = h => R0 + (R1 - 0.03 - R0) * (1 - Math.log2(h) / Math.log2(HM));
  const pos = (s, r, th) => [cx + s * RX * r * Math.cos(th), cy + RY * r * Math.sin(th)];

  function layout() { place(1, 1); for (let n = 0; n < 4; n++) { let ex = 0, ey = 0; for (const q of sides) for (let i = 0; i < q.total; i++) { ex = Math.max(ex, Math.abs(q.rx[i] - cx)); ey = Math.max(ey, Math.abs(q.ry[i] - cy)); } fx *= (bw - pitch / 2) / ex; fy *= (bh - pitch / 2) / ey; place(fx, fy); } }
  let fx = 1, fy = 1, bw = 0, bh = 0;
  function place(kx, ky) { fx = kx; fy = ky;
    DPR = Math.min(window.devicePixelRatio || 1, 3); W = cv.clientWidth; H = cv.clientHeight; cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    const phone = W < 700, top = phone ? 128 : 84, bot = phone ? 94 : 96; cx = W / 2; cy = (top + H - bot) / 2; bw = W / 2 - (phone ? 6 : 22); bh = (H - bot - top) / 2; RX = bw * kx; RY = bh * ky; GR = Math.max(21, Math.min(bw * 0.17, bh * 0.12));
    // one pitch for both sides, so a block's area always means the same number of results: the tallest block reaches the edge
    const secs = sides.map(q => { const { S, kids } = q, w = new Float64Array(q.n); for (let i = q.n - 1; i >= 0; i--) { let t = 0; for (const j of kids[i]) t += w[j]; w[i] = t + (kids[i].length ? 0.3 : 1); } q.w = w;
      const L = S.lines.map(([head, size, have], i) => ({ head, size, have, i })), sw = L.reduce((a, l) => a + w[l.head], 0), sh = L.reduce((a, l) => a + l.have, 0) + S.loose, span = 2 * A;
      const open = span * (1 - 0.72 * S.loose / sh); for (const l of L) l.d = open * (0.42 * w[l.head] / sw + 0.58 * l.have / (sh - S.loose)); q.gap = (span - open) / 2; L.sort((a, b) => b.d - a.d || a.i - b.i); const o = []; L.forEach((l, i) => i % 2 ? o.push(l) : o.unshift(l)); return o; });
    const loc = th => Math.hypot(RX * Math.cos(th), RY * Math.sin(th)), arc = (r, a, b) => { const m = (a + b) / 2; return Math.hypot(RX * r * Math.sin(m), RY * r * Math.cos(m)) * (b - a); };
    const stack = (q, list, a, b, p, put) => { const m = (a + b) / 2, dr = p / loc(m), pad = Math.min((b - a) * 0.07, 0.008); a += pad; b -= pad; let i = 0, r = R1 + dr; while (i < list) { const n = Math.min(list - i, Math.max(1, Math.floor(arc(r, a, b) / p))), full = Math.max(1, Math.floor(arc(r, a, b) / p)); if (put) for (let j = 0; j < n; j++) put(i + j, r, a + (b - a) * (full === 1 ? 0.5 : (j + 0.5) / full)); i += n; r += dr; } return r; };
    const tall = p => { let m = 0; sides.forEach((q, x) => { let th = -A + q.gap; for (const l of secs[x]) { if (l.have) m = Math.max(m, stack(q, l.have, th, th + l.d, p)); th += l.d; } const h1 = Math.ceil(q.S.loose / 2); m = Math.max(m, stack(q, h1, -A, -A + q.gap, p)); }); return m; };
    let lo = 0.4, hi = 12; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; tall(m) > 1 ? hi = m : lo = m; } pitch = lo;
    sides.forEach((q, x) => {
      const { s, S, kids, w, ang } = q; let th = -A + q.gap; q.sec = [];
      const put = (i, a, b) => { const ks = kids[i]; if (!ks.length) { ang[i] = (a + b) / 2; return; } let t = a, tot = 0, m = 0; for (const j of ks) tot += w[j]; for (const j of ks) { const e = (b - a) * w[j] / tot; put(j, t, t + e); m += ang[j] * w[j]; t += e; } ang[i] = m / tot; };
      for (const l of secs[x]) { l.a = th; l.b = th += l.d; put(l.head, l.a, l.b); q.sec.push(l);
        const mine = []; for (let i = l.head; i < l.head + l.size; i++) for (let j = 0; j < S.open[i][4]; j++) mine.push([ang[i], q.first[i] + j]);   // a line's claims follow its head in the file
        mine.sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (mine.length) stack(q, mine.length, l.a, l.b, pitch, (i, r, t) => { const [X, Y] = pos(s, r, t); q.rx[mine[i][1]] = X; q.ry[mine[i][1]] = Y; }); }
      const h1 = Math.ceil(S.loose / 2), lay = (from, n, a, b) => stack(q, n, a, b, pitch, (i, r, t) => { const [X, Y] = pos(s, r, t); q.rx[from + i] = X; q.ry[from + i] = Y; }); lay(0, h1, -A, -A + q.gap); lay(h1, S.loose - h1, A - q.gap, A);
      S.open.forEach((o, i) => { [q.px[i], q.py[i]] = pos(s, rad(o[2]), ang[i]); });
    });
  }

  // what a tap lights: the claim, its chain up to the prize, and everything under it
  function trace(q, i) { const on = new Set(), up = new Set(); let j = i; while (j >= 0) { up.add(j); j = q.S.open[j][1]; } (function down(x) { on.add(x); q.kids[x].forEach(down); })(i); return { q, i, on, up }; }
  const ease = t => 1 - Math.pow(1 - t, 3);

  const prizeAt = t => cx + D.knot * (RX * R0 - GR * 1.15) * ease(t);
  function draw() {
    const z = cam.z; g.setTransform(DPR, 0, 0, DPR, 0, 0); g.fillStyle = '#050706'; g.fillRect(0, 0, W, H); g.setTransform(DPR * z, 0, 0, DPR * z, DPR * cam.x, DPR * cam.y);
    GX = prizeAt(tug); const px = 1 / z;
    const vx0 = -cam.x / z - pitch, vx1 = (W - cam.x) / z + pitch, vy0 = -cam.y / z - pitch, vy1 = (H - cam.y) / z + pitch, sq = pitch * 0.7;
    // the line down the middle: where the prize would sit if both sides pulled the same
    g.strokeStyle = '#3a4741'; g.lineWidth = 1.5 * px; g.setLineDash([4 * px, 6 * px]); g.beginPath(); g.moveTo(cx, cy - RY * (R0 + 0.05)); g.lineTo(cx, cy + RY * (R0 + 0.05)); g.stroke(); g.setLineDash([]);
    for (const q of sides) {
      const { s, k, S, kids, ang, px: X, py: Y } = q, col = COL[k], t = lit && lit.q === q ? lit : null, off = lit ? 0.13 : 1, mb = mode === 'layers' || mode === 'prize' ? 0.2 : 1, mo = mode === 'base' || mode === 'prize' ? 0.14 : 1, ms = mode === 'base' || mode === 'layers' ? 0.1 : 1;
      const rects = (test, al) => { g.globalAlpha = al; g.fillStyle = col; g.beginPath(); for (let i = 0; i < q.total; i++) { const x = q.rx[i], y = q.ry[i]; if (x < vx0 || x > vx1 || y < vy0 || y > vy1 || !test(i)) continue; g.rect(x - sq / 2, y - sq / 2, sq, sq); } g.fill(); };
      rects(i => i < S.loose, 0.24 * off * mb);
      if (!t) rects(i => i >= S.loose, (mode === 'base' ? 0.95 : 0.66) * off * mb);
      else { const own = new Uint8Array(q.total); for (const i of t.on) own.fill(1, q.first[i], q.first[i] + S.open[i][4]); rects(i => i >= S.loose && !own[i], 0.66 * off); rects(i => own[i], 0.95); }
      // links between open claims
      const link = i => { const o = S.open[i], p = o[1], rm = (rad(o[2]) + rad(S.open[p][2])) / 2, a = pos(s, rm, ang[i]), b = pos(s, rm, ang[p]); g.moveTo(X[i], Y[i]); g.bezierCurveTo(a[0], a[1], b[0], b[1], X[p], Y[p]); };
      g.strokeStyle = col; g.lineWidth = Math.max(0.55, 0.9 * px) * (z > 1 ? Math.min(z, 1.8) * px : 1); g.globalAlpha = 0.34 * off * mo * (mode === 'layers' ? 0.5 : 1); g.beginPath(); for (let i = 0; i < q.n; i++) if (S.open[i][1] >= 0) link(i); g.stroke();
      if (mode === 'layers') for (const h of [1, 2, 3, 5]) { g.globalAlpha = 0.5; g.strokeStyle = FG; g.lineWidth = 1 * px; g.setLineDash([2 * px, 5 * px]); g.beginPath(); const a = q.sec[0].a, b = q.sec[q.sec.length - 1].b; for (let u = 0; u <= 60; u++) g.lineTo(...pos(s, rad(h), a + (b - a) * u / 60)); g.stroke(); g.setLineDash([]); }
      if (t) { g.globalAlpha = 0.95; g.lineWidth = 1.6 * px; g.beginPath(); for (const i of t.on) if (i !== t.i) link(i); g.stroke(); g.strokeStyle = GOLD; g.lineWidth = 2.2 * px; g.beginPath(); for (const i of t.up) if (S.open[i][1] >= 0) link(i); g.stroke(); }
      // the strings
      for (const l of q.sec) { const i = l.head, h = S.open[i][2], sh = share(h), th = ang[i], on = t && t.up.has(i), c = Math.cos(th), n = Math.sin(th), e = 2.3, m = pos(s, rad(h) * 0.62, th);
        g.globalAlpha = on ? 1 : (0.2 + 0.6 * sh) * off * ms; g.strokeStyle = on ? GOLD : col; g.lineWidth = 2.2 * sh * (W < 700 ? 0.75 : 1) * (on ? 2 : 1) * Math.pow(Math.max(1, z), -0.6); g.beginPath(); g.moveTo(GX + s * c * GR, cy + n * GR); g.bezierCurveTo(GX + s * c * GR * e, cy + n * GR * e, m[0], m[1], X[i], Y[i]); g.stroke(); }
      // the open claims
      const dot = W < 700 ? 1.5 : 2.3, grow = Math.pow(z, -0.45); for (let i = 0; i < q.n; i++) { const o = S.open[i], on = t && (t.on.has(i) || t.up.has(i)), head = o[1] < 0, r = dot * grow * (head ? 1.55 : 1) * (on ? 1.25 : 1); g.globalAlpha = on ? 1 : (0.3 + 0.7 * share(o[2])) * off * mo; g.fillStyle = on && t.i === i ? '#fff' : col; g.beginPath(); g.arc(X[i], Y[i], r, 0, 7); g.fill(); if (head && !(on && t.i === i)) { g.fillStyle = '#fff'; g.globalAlpha *= 0.95; g.beginPath(); g.arc(X[i], Y[i], r * 0.42, 0, 7); g.fill(); } }
      if (t) { g.globalAlpha = 1; g.strokeStyle = GOLD; g.lineWidth = 2.5 * px; g.beginPath(); g.arc(X[t.i], Y[t.i], 9 * px + dot, 0, 7); g.stroke(); }
      if (sel && sel.q === q && sel.r >= 0) { g.globalAlpha = 1; g.fillStyle = '#fff'; g.fillRect(q.rx[sel.r] - sq * 0.7, q.ry[sel.r] - sq * 0.7, sq * 1.4, sq * 1.4); g.strokeStyle = GOLD; g.lineWidth = 2.5 * px; g.strokeRect(q.rx[sel.r] - sq / 2 - 6 * px, q.ry[sel.r] - sq / 2 - 6 * px, sq + 12 * px, sq + 12 * px); }
    }
    g.globalAlpha = 1;
    const gr = g.createRadialGradient(GX - GR * 0.35, cy - GR * 0.4, GR * 0.1, GX, cy, GR); gr.addColorStop(0, '#fff1c6'); gr.addColorStop(0.45, '#ffc14a'); gr.addColorStop(1, '#a5620a');
    const ha = g.createRadialGradient(GX, cy, GR * 0.9, GX, cy, GR * 1.9); ha.addColorStop(0, 'rgba(255,181,71,0.34)'); ha.addColorStop(1, 'rgba(255,181,71,0)'); g.fillStyle = ha; g.beginPath(); g.arc(GX, cy, GR * 1.9, 0, 7); g.fill();
    g.fillStyle = gr; g.beginPath(); g.arc(GX, cy, GR, 0, 7); g.fill(); g.fillStyle = '#1c1203'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${GR * 0.44}px ${disp}`; g.fillText('P ?= NP', GX, cy + GR * 0.02);
    words(z);
  }
  // words are drawn in screen pixels, so they stay the same size at every zoom, and none sits on another
  function words(z) {
    g.setTransform(DPR, 0, 0, DPR, 0, 0); const sx = x => x * z + cam.x, sy = y => y * z + cam.y, phone = W < 700, used = [], clash = b => used.some(u => b[0] < u[2] && b[2] > u[0] && b[1] < u[3] && b[3] > u[1]);
    const r = GR * z + 6; used.push([sx(GX) - r, sy(cy) - r, sx(GX) + r, sy(cy) + r]); labels = [];
    const say = (t, x, y, { size = 13, font = disp, weight = 800, color = FG, align = 'left', alpha = 1, pad = 4, always = false, hit = null, back = true, half = 0 } = {}) => { g.font = `${weight} ${size}px ${font}`; const w = g.measureText(t).width, x0 = align === 'left' ? x : align === 'right' ? x - w : x - w / 2, b = [x0 - pad, y - size * 0.62 - pad / 2, x0 + w + pad, y + size * 0.62 + pad / 2]; if (!always && (clash(b) || (half < 0 && b[2] > sx(cx)) || (half > 0 && b[0] < sx(cx)) || b[0] < 4 || b[2] > W - 4 || b[1] < (phone ? (document.body.classList.contains('busy') ? 56 : 116) : 70) || b[3] > H - (phone ? 60 : 46))) return false; used.push(b); if (back) { g.globalAlpha = 0.72 * alpha; g.fillStyle = '#050706'; g.fillRect(b[0], b[1], b[2] - b[0], b[3] - b[1]); } g.globalAlpha = alpha; g.fillStyle = color; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(t, x0, y); g.globalAlpha = 1; if (hit) labels.push([...b, hit]); return true; };
    // the scale up the middle: how often claims on each ring had a result by Dec 29
    if (!lit && mode !== 'prize' && mode !== 'base' && (z > 0.8 || mode === 'layers')) {
    const top = sy(cy - RY * R1) - (phone ? 30 : 34), cap = phone ? ['got a result', 'by Dec 29'] : ['How many got a result', 'by December 29']; if (z > 0.8) cap.forEach((t, n) => say(t, sx(cx), top + n * (phone ? 13 : 16) - (phone ? 13 : 16), { size: phone ? 10.5 : 13, font: mono, weight: 400, color: MUTED, align: 'center', back: false, always: z < 1.05 && z > 0.8 }));
    for (const [h, at, t] of [[1, 1, '1 layer'], [5, 7, '5 or more'], [2, 2, '2 layers'], [3, 3.5, '3 or 4']]) { const y = sy(cy - RY * rad(at)); say(phone ? `${pct(h)}%` : `${t}  ${pct(h)}%`, sx(cx), y, { size: phone ? 12 : 13.5, font: mono, weight: 700, align: 'center', pad: 2, back: false }); } }
    if (mode !== 'prize') for (const q of sides) { const x0 = Math.min(...q.sec.map(l => q.px[l.head])), x1 = Math.max(...q.sec.map(l => q.px[l.head])); say(NAME[q.k], sx(phone ? cx + q.s * bw * 0.52 : (x0 + x1) / 2 + q.s * bw * 0.06), sy(cy + bh) + (phone ? 15 : 21) * Math.min(1, z), { size: (phone ? 21 : 32) * Math.min(1, Math.max(0.8, z)), color: COL[q.k], align: 'center', back: false, alpha: lit && lit.q !== q ? 0.35 : 1, always: true }); }
    if (mode && mode !== 'pull') return; const all = sides.flatMap(q => q.sec.map(l => ({ q, l }))).filter(o => o.q.S.names[o.q.S.open[o.l.head][0]]).sort((a, b) => b.l.have - a.l.have);
    if (lit) { let i = lit.i; while (lit.q.S.open[i][1] >= 0) i = lit.q.S.open[i][1]; const j = all.findIndex(o => o.q === lit.q && o.l.head === i); if (j > 0) all.unshift(...all.splice(j, 1)); }
    let left = phone && z < 1.4 ? (lit ? 1 : 0) : Math.round((phone ? 2 : 12) * Math.pow(z, 1.3)); for (const { q, l } of all) { if (left <= 0) break; const i = l.head, x = sx(q.px[i]), y = sy(q.py[i]), on = lit && lit.q === q && lit.up.has(i); if (x < -20 || x > W + 20 || y < 0 || y > H) continue; const t = q.S.names[q.S.open[i][0]], o = { size: phone ? 12 : 13.5, alpha: lit && !on ? 0.3 : 1, hit: { q, i }, half: q.s }; if (say(t, x - q.s * 9, y, { ...o, align: q.s < 0 ? 'left' : 'right' }) || say(t, x - q.s * 9, y - 14, { ...o, align: q.s < 0 ? 'left' : 'right' }) || say(t, x - q.s * 9, y + 14, { ...o, align: q.s < 0 ? 'left' : 'right' })) left--; }
  }
  let queued = false; const paint = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; draw(); }); } };
  const clampCam = () => { cam.z = Math.min(40, Math.max(0.5, cam.z)); if (cam.z < 1) { cam.x = Math.min(W - W * cam.z, Math.max(0, cam.x)); cam.y = Math.min(H - H * cam.z, Math.max(0, cam.y)); return; } const m = 0.35; cam.x = Math.min(W * m * (cam.z > 1), Math.max(W - W * cam.z - W * m * (cam.z > 1), cam.x)); cam.y = Math.min(H * m * (cam.z > 1), Math.max(H - H * cam.z - H * m * (cam.z > 1), cam.y)); };
  const zoomAt = (x, y, f) => { const z = Math.min(40, Math.max(1, cam.z * f)); f = z / cam.z; cam.x = x - (x - cam.x) * f; cam.y = y - (y - cam.y) * f; cam.z = z; clampCam(); $('home').hidden = cam.z <= 1.01; paint(); };
  let flying = 0; function fly(to) { const from = { ...cam }, t0 = performance.now(), id = ++flying, T = still ? 1 : 700; $('home').hidden = Math.abs(to.z - 1) < 0.01; (function step(now) { if (id !== flying) return; const u = Math.min(1, Math.max(0, (now - t0) / T)), e = u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u); cam.z = from.z * Math.pow(to.z / from.z, e); const k = to.z === from.z ? e : (cam.z - from.z) / (to.z - from.z); cam.x = from.x + (to.x - from.x) * k; cam.y = from.y + (to.y - from.y) * k; draw(); if (u < 1) requestAnimationFrame(step); })(t0); }
  const home = () => fly({ z: 1, x: 0, y: 0 });
  const room = side => { const phone = W < 700, c = $('card'), ch = c.hidden ? 0 : c.offsetHeight; return phone ? [8, ch ? 66 : 130, W - 8, H - (ch ? 18 + ch : 66)] : side < 0 ? [30, 110, W - (ch ? 420 : 30), H - 74] : [ch ? 420 : 30, 110, W - 30, H - 74]; };   // the part of the screen the card leaves free
  const into = (x0, y0, x1, y1, side, most = 14) => { const [a, b, c, d] = room(side), z = Math.min(most, Math.max(0.5, Math.min((c - a) / (x1 - x0), (d - b) / (y1 - y0)))); return { z, x: (a + c) / 2 - z * (x0 + x1) / 2, y: (b + d) / 2 - z * (y0 + y1) / 2 }; };
  function frame(q, i, r = -1) { GX = prizeAt(1); const t = trace(q, i); let x0 = GX - GR * 1.3, x1 = GX + GR * 1.3, y0 = cy - GR * 1.3, y1 = cy + GR * 1.3; const add = (x, y) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }; for (const j of [...t.on, ...t.up]) { add(q.px[j], q.py[j]); if (t.on.has(j)) for (let n = q.first[j]; n < q.first[j] + q.S.open[j][4]; n++) add(q.rx[n], q.ry[n]); } if (r >= 0) add(q.rx[r], q.ry[r]); return into(x0 - 6, y0 - 6, x1 + 6, y1 + 6, q.s); }

  // the card: OpenGoat's own words, where the claim stands and what became of it
  const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
  const num = n => n.toLocaleString('en-US'), many = (n, a, b) => `${num(n)} ${n === 1 ? a : b}`;
  const lineName = (q, i) => { while (q.S.open[i][1] >= 0) i = q.S.open[i][1]; return q.S.names[q.S.open[i][0]] || null; };
  function card(parts, side) { const c = $('card'), b = $('cardbody'); b.replaceChildren(...parts.filter(Boolean)); c.hidden = false; document.body.classList.add('busy'); c.dataset.at = side; c.scrollTop = 0; }
  const ogLink = id => { const p = el('p'), a = el('a', 'Read it on OpenGoat ›'); a.href = `https://opengoat.com/lemma#og-${id}`; p.append(a); return p; };
  function pick(q, i) { leave(); sel = { q, i, r: -1 }; lit = trace(q, i); const o = q.S.open[i], h = o[2], [got, of] = D.layers[band(h)], name = lineName(q, i), below = lit.on.size - 1, nav = el('p', null, 'steps');
    const up = el('button', 'Closer to the prize'), dn = el('button', 'Toward the base'); up.type = dn.type = 'button'; up.disabled = o[1] < 0; up.onclick = () => show(q, o[1]); const deep = q.kids[i].slice().sort((a, b) => q.S.open[b][2] - q.S.open[a][2])[0]; dn.disabled = deep == null; dn.onclick = () => show(q, deep); nav.append(up, dn);
    const kick = el('p', `${NAME[q.k]}  ·  ${o[1] < 0 ? 'a line of attack' : 'an open claim'}`, 'kick'); kick.style.color = COL[q.k]; const head = name ? el('h2', o[1] < 0 ? name : `Part of: ${name}`) : null, quote = el('blockquote', o[6]);
    const why = el('p'); why.append(el('b', h === 1 ? 'Nothing unproved under it.' : `${h} layers of unproved work, counting this one.`), ` Of the ${num(of)} claims ${band(h) === 1 ? 'like that' : band(h) === 2 ? 'with two layers' : band(h) === 3 ? 'with three or four' : 'with five or more'}, ${pct(h)}% had a result by December 29.`);
    const what = el('p'); what.append(el('b', o[5] === 1 ? 'This one did.' : o[5] === 0 ? 'This one was still open.' : 'This one was closed without a result.'), o[5] === 1 ? ' A result can be a proof, a refutation or an answer. None of them settled P vs NP.' : '');
    card([kick, head, quote, why, what, el('p', `Under it: ${many(below, 'open claim', 'open claims')} and ${many(q.have[i], 'result', 'results')}.`, 'small'), nav, ogLink(o[0])], q.s < 0 ? 'right' : 'left'); save(); paint(); }
  async function pickResult(q, r) { leave(); const S = q.S; let u = -1; if (r >= S.loose) { u = q.first.findIndex((f, i) => r >= f && r < f + S.open[i][4]); } sel = { q, i: u, r }; lit = u >= 0 ? trace(q, u) : null; paint(); const mine = sel; ids = ids || await (await fetch('ids.json' + (cv.dataset.v || ''))).json(); if (sel !== mine) return; const id = ids[q.k].substr(r * 12, 12), kick = el('p', `${NAME[q.k]}  ·  a result`, 'kick'); kick.style.color = COL[q.k];
    const go = u >= 0 ? el('button', 'Show the claim it is under') : null; if (go) { go.type = 'button'; go.onclick = () => show(q, u); } const st = el('p', null, 'steps'); if (go) st.append(go);
    card([kick, el('h2', 'Finished, so it’s part of the base'), el('p', u >= 0 ? 'An open claim still rests on it:' : 'No open claim rests on it any more.'), u >= 0 ? el('blockquote', S.open[u][6]) : null, go ? st : null, ogLink(id)], q.s < 0 ? 'right' : 'left'); if (W < 700) fly(u >= 0 ? frame(q, u, r) : into(0, cy - bh, W, cy + bh + 30, q.s, 1)); }
  function prize() { leave(); sel = null; lit = null; const n = sides.map(q => q.S.lines.length); card([el('p', 'The prize', 'kick gold'), el('h2', 'Is P equal to NP?'), el('p', 'If a computer can check an answer quickly, can it always find one quickly? Equal says yes. Not equal says no. Nobody has proved either, and no line here has reached it.'), el('p', `It sits where the strings balance: ${n[0]} lines pull for Equal and ${n[1]} for Not equal, each by how often claims as deep as it got a result. More lines aren’t more proof. One finished line could be enough.`)], 'left'); paint(); }
  const leave = () => { mode = ''; stop = -1; }, clear = () => { leave(); sel = lit = null; $('card').hidden = true; document.body.classList.remove('busy'); save(); if (cam.z < 1) home(); paint(); };

  // the tour: seven stops, each a view of the same picture. Numbers come from the data; the links are the sources
  const at = id => { for (const q of sides) { const i = q.S.open.findIndex(o => o[0] === id); if (i >= 0) return [q, i]; } }, lineOf = id => { const [q, i] = at(id), [, size, have] = q.S.lines.find(l => l[0] === i); return [num(size), num(have)]; };
  const total = sides.reduce((a, q) => a + q.S.count.result, 0), deep = at('ac9ddd4abb8b');
  const STOPS = [
    { key: 'prize', who: 'Stephen Cook, 1971', title: 'The prize is an answer', text: 'If a computer can check an answer quickly, can it always find one quickly? Blue says yes: P = NP. Red says no. Nobody has proved either, and a million dollars waits for whoever does.', mode: 'prize', cam: () => into(GX - GR * 4.2, cy - GR * 2.4, GX + GR * 4.2, cy + GR * 2.4, 1, 4), link: ['https://www.claymath.org/millennium-problems/', 'The Clay Institute’s prize'] },
    { key: 'base', who: 'The base', title: 'Finished work is the base', text: `Each square is a claim with a result, ${num(total)} in all. The bright ones sit under a claim that was still open. None of them answers the question.`, mode: 'base' },
    { key: 'layers', who: 'The layers', title: 'Nearer means less sure', text: `A dot on the outer ring has nothing unproved under it. Each step in adds a layer that still has to work out. By December 29, ${pct(1)}% of the outer ring had a result. At five layers or more, ${pct(5)}% did.`, mode: 'layers' },
    { key: 'permanent', who: 'Leslie Valiant, 1979', title: 'Blue’s biggest line', text: `Can one sum that looks hard, the permanent, be rewritten as one that’s easy, the determinant? ${lineOf('34ed54be3174')[1]} results sit under this. In November, Anthropic and OpenAI each claimed a proof that no small rewrite exists. If either holds up, this line can’t get there.`, sel: '34ed54be3174', link: ['https://scottaaronson.blog/?p=10362', 'Scott Aaronson on the proofs'] },
    { key: 'limits', who: 'Ryan Williams, 2010', title: 'A faster program proves a limit', text: `Williams showed that a slightly faster way to test circuits would prove that some problems need huge ones. This red line puts that to work, with ${lineOf('f273848a3537')[0]} open claims and ${lineOf('f273848a3537')[1]} results.`, sel: 'f273848a3537', link: ['https://people.csail.mit.edu/rrw/improved-algs-lbs2.pdf', 'The 2010 paper'] },
    { key: 'detour', who: 'All of these, or any of these?', title: 'The deepest claim wasn’t needed', text: `This claim stood on ${deep[0].S.open[deep[1]][2] - 1} more layers of unproved work, the most on the map. But OpenGoat’s breakdown of the line above it calls for four other claims, not this one. By December 29 it was closed without a result.`, sel: 'ac9ddd4abb8b', link: ['https://opengoat.com/lemma#og-9df9d6d82328', 'The line it belongs to'] },
    { key: 'pull', who: 'The pull', title: 'Why the prize leans', text: `Red has ${sides[1].S.lines.length} lines and blue has ${sides[0].S.lines.length}, so it leans right. That shows where the agents put their work, not who is right. One finished line could be enough. Your turn: tap any dot.`, mode: 'pull', link: ['/projects/pnp/tour/', 'Watch the series'] },
  ];
  function visit(n) { const w = STOPS[n]; panel(null); stop = n; mode = w.mode || ''; sel = lit = null; let q = sides[1];
    if (w.sel) { const [a, i] = at(w.sel); q = a; sel = { q, i, r: -1 }; lit = trace(q, i); }
    const k = el('p', w.who, 'kick gold'), nav = el('p', null, 'steps'), back = el('button', 'Back'), next = el('button', n + 1 < STOPS.length ? 'Next' : 'Explore'), p = el('p'); next.className = 'go'; back.type = next.type = 'button'; back.disabled = !n; back.onclick = () => visit(n - 1); next.onclick = () => { if (n + 1 < STOPS.length) visit(n + 1); else { clear(); home(); } };
    nav.append(back, next, el('span', `${n + 1} of ${STOPS.length}`)); if (w.link) { const a = el('a', `${w.link[1]} ›`); a.href = w.link[0]; p.append(a); }
    card([k, el('h2', w.title), el('p', w.text), w.link ? p : null, nav], w.sel ? (q.s < 0 ? 'right' : 'left') : w.cam ? 'left' : 'mid'); next.focus({ preventScroll: true });
    fly(w.cam ? w.cam() : w.sel ? frame(q, sel.i) : W < 700 ? into(0, cy - bh, W, cy + bh + 30, 1, 1) : { z: 1, x: 0, y: 0 }); if (w.mode === 'pull') pull(700); save(); }

  function tap(mx, my, touch) { const z = cam.z, x = (mx - cam.x) / z, y = (my - cam.y) / z, reach = (touch ? 22 : 12) / z; for (const l of labels) if (mx >= l[0] && mx <= l[2] && my >= l[1] && my <= l[3]) return show(l[4].q, l[4].i);
    if (Math.hypot(x - GX, y - cy) < GR) return prize(); let best = null, bd = reach; for (const q of sides) for (let i = 0; i < q.n; i++) { const d = Math.hypot(q.px[i] - x, q.py[i] - y) - (q.S.open[i][1] < 0 ? 3 / z : 0); if (d < bd) { bd = d; best = [q, i]; } } if (best) return show(...best);
    let r = null; bd = Math.max(pitch, reach * 0.6); for (const q of sides) for (let i = 0; i < q.total; i++) { const d = Math.hypot(q.rx[i] - x, q.ry[i] - y); if (d < bd) { bd = d; r = [q, i]; } } if (r) return pickResult(...r); clear(); }
  function show(q, i) { pick(q, i); const [a, b, c, d] = room(q.s), x = q.px[i] * cam.z + cam.x, y = q.py[i] * cam.z + cam.y; if (W < 700 || x < a || x > c || y < b || y > d) fly(frame(q, i)); }
  const ptr = new Map(); let moved = 0, pinch = 0;
  cv.addEventListener('pointerdown', e => { flying++; cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.offsetX, e.offsetY]); if (ptr.size === 1) moved = 0; else { const [a, b] = [...ptr.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); moved = 99; } });
  cv.addEventListener('pointermove', e => { const p = ptr.get(e.pointerId); if (!p) return; const dx = e.offsetX - p[0], dy = e.offsetY - p[1]; if (ptr.size === 1) { moved += Math.hypot(dx, dy); if (moved > 6) { cam.x += dx; cam.y += dy; clampCam(); paint(); } else return; } p[0] = e.offsetX; p[1] = e.offsetY; if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); cam.x += dx / 2; cam.y += dy / 2; zoomAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, d / (pinch || d)); pinch = d; } });
  const lift = e => { if (!ptr.delete(e.pointerId)) return; if (e.type === 'pointerup' && !ptr.size && moved <= 6) tap(e.offsetX, e.offsetY, e.pointerType !== 'mouse'); }; cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift);
  cv.addEventListener('wheel', e => { e.preventDefault(); flying++; zoomAt(e.offsetX, e.offsetY, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016))); }, { passive: false });
  cv.addEventListener('keydown', e => { const m = { '+': 1.4, '=': 1.4, '-': 1 / 1.4 }[e.key], d = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[e.key]; if (m) zoomAt(W / 2, H / 2, m); else if (d) { cam.x += d[0]; cam.y += d[1]; clampCam(); paint(); } else if (e.key === '0') home(); else return; e.preventDefault(); });
  addEventListener('keydown', e => { if (e.key === 'Escape') { if (!$('lines').hidden || !$('how').hidden) panel(null); else clear(); } });
  $('in').onclick = () => zoomAt(W / 2, H / 2, 1.7); $('out').onclick = () => zoomAt(W / 2, H / 2, 1 / 1.7); $('home').onclick = home; $('close').onclick = clear;
  // the two panels: the list of lines, and how it works
  function panel(id) { for (const p of ['lines', 'how']) { const on = p === id && $(p).hidden; $(p).hidden = !on; $('b-' + p).setAttribute('aria-expanded', on); } if (id) { $('card').hidden = true; document.body.classList.remove('busy'); leave(); paint(); } }
  $('b-tour').onclick = () => visit(stop >= 0 ? stop : 0); $('b-lines').onclick = () => panel('lines'); $('b-how').onclick = () => panel('how'); document.querySelectorAll('[data-shut]').forEach(b => b.onclick = () => panel(null));
  for (const q of sides) { const ul = $(q.s < 0 ? 'eq' : 'ne'), named = q.S.lines.filter(l => q.S.names[q.S.open[l[0]][0]]); for (const [i, size, have] of named) { const li = el('li'), b = el('button'), t = el('span', q.S.names[q.S.open[i][0]]), c = el('small', `${num(size)} open, ${num(have)} ${have === 1 ? 'result' : 'results'}`); b.type = 'button'; b.append(t, c); b.onclick = () => { panel(null); pick(q, i); fly(frame(q, i)); }; li.append(b); ul.append(li); } }

  // every stop and every claim has an address, #view=layers or #view=whole&sel=<id>, and one Share menu passes it on (viewlink.js, the studio's)
  const state = () => ({ view: stop >= 0 ? STOPS[stop].key : 'whole', ...(stop < 0 && sel && sel.r < 0 ? { sel: sel.q.S.open[sel.i][0] } : {}) });
  const go = v => { const n = STOPS.findIndex(w => w.key === v.view), c = v.sel && at(v.sel.replace(/^og-/, '')); if (c) { pick(...c); fly(frame(...c)); } else if (n >= 0) visit(n); else clear(); };
  const asked = () => /^#(?:view=|sel=|og-|tour)/.test(location.hash), ask = V => { const h = location.hash; if (h === '#tour') return go({ view: 'prize' }); const og = /^#og-([0-9a-f]{12})$/.exec(h); return go(og ? { sel: og[1] } : V ? V.readView(h, spec) : Object.fromEntries(new URLSearchParams(h.slice(1)))); };
  const spec = { views: ['whole', ...STOPS.map(w => w.key)], sel: id => /^(og-)?[0-9a-f]{12}$/.test(id) && !!at(id.replace(/^og-/, '')) };
  // the picture on screen, with what it shows, whose data it is and who drew it
  async function picture() { const c = document.createElement('canvas'), h = Math.round(46 * DPR), x = c.getContext('2d'); c.width = cv.width; c.height = cv.height + h; x.fillStyle = '#050706'; x.fillRect(0, 0, c.width, c.height); x.drawImage(cv, 0, 0); x.textBaseline = 'middle'; const put = (t, y, col, f) => { x.font = `${f} ${Math.round(12 * DPR)}px ${mono}`; x.fillStyle = col; x.fillText(t, 12 * DPR, cv.height + y * DPR, c.width - 24 * DPR); };
    put(stop >= 0 ? STOPS[stop].title : sel && sel.r < 0 ? `What is pulling on P vs NP? Up close: ${sel.q.S.open[sel.i][0]}` : 'What is pulling on P vs NP? As of Dec 12, 2026', 15, FG, '600'); put('data by OpenGoat · art by @joelisjoel + Claude · joelisjoel.org/pnp', 33, MUTED, '400'); return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('no picture')), 'image/png')); }

  let lastW = 0; const fit = () => { if (cv.clientWidth === lastW && Math.abs(cv.clientHeight - H) < 90 && H) return; lastW = cv.clientWidth; layout(); cam = { z: 1, x: 0, y: 0 }; $('home').hidden = true; draw(); if (stop >= 0) visit(stop); else if (sel && sel.r < 0) fly(frame(sel.q, sel.i)); };
  // the pull: both sides take the strain, and the prize slides from the middle to where the strings balance
  function pull(wait) { if (still) return; const t0 = performance.now() + wait; (function step(now) { const u = Math.min(1, Math.max(0, (now - t0) / 1500)); if (now > t0 - wait) tug = u; paint(); if (u < 1) requestAnimationFrame(step); })(t0 - wait); }
  try { await Promise.all([document.fonts.load(`800 20px ${disp}`, 'P ?= NP ≠'), document.fonts.ready]); } catch { /* the fallback face will do */ }
  fit(); new ResizeObserver(fit).observe(cv); let V = null; try { V = await import('./viewlink.js'); } catch { $('b-share').remove(); }
  if (asked()) { tug = 1; ask(V); } else pull(350);
  if (V) { save = V.keepAddress(state); V.followAddress(spec, v => { if (asked()) ask(V); else go(v); });
    V.sharePanel($('b-share'), { piece: 'pnp-viz', title: 'What is pulling on P vs NP?', text: 'Every line of attack on P vs NP, pulling on one golden prize.', getState: state, describe: v => v.sel ? `The claim ${v.sel}, up close` : v.view === 'whole' ? 'The whole picture' : `The tour, stop ${stop + 1}: ${STOPS[stop].title}`, download: { label: 'Download picture', name: v => `pnp-viz-${v.sel || v.view}.png`, blob: picture } }); }
  document.documentElement.dataset.ready = '1';
})();
