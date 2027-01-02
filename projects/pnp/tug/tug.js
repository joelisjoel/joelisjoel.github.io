{
const $ = (s) => document.querySelector(s);
const fig = $('#fig'), cv = $('#cv'), ctx = cv.getContext('2d'), card = $('#card');
const COL = { '-1': '#4da3ff', '1': '#ff5f64', '0': '#d6ddd9' };
const CAT = ['field', 'parked', 'endzone', 'stands', 'refuted', 'withdrawn', 'truth'];
const CATW = { field: 'Open, pulling', parked: 'Parked (blocked)', endzone: 'Results, in service', stands: 'Results, retired to the stands', refuted: 'Refuted', withdrawn: 'Withdrawn, or closed without a result', truth: 'Truth: neutral, supports neither side' };
const STW = ['proved', 'conjecture', 'in work', 'refuted', 'blocked', 'withdrawn'];
const n = (x) => Math.round(x).toLocaleString('en-US');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let D = null, U = [], grid = null, pinned = -1, geo = null;
// the replay (tug_hist.json, written by pipeline/build_tug_history.py and loaded on first use): each unit's moves
// from the split (Dec 7) to the snapshot, in minutes since HI.start. NOW is the minute shown, or null for the snapshot.
let SNAP = 'The snapshot';   // the snapshot's own minute, set when the record loads
let HI = null, HC = null, KEYM = null, H_END = 0, NOW = null, CNT = null, histLoading = null;

async function load() {
  const walk = fetch('walk.json').then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); }).catch(() => null);   // the field works without it
  const r = await fetch('tug_v2.json'); if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const rd = r.body.getReader(), parts = []; let got = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; $('#load').textContent = `Loading the record… ${(got / 1e6).toFixed(1)} MB`; }
  const d = JSON.parse(new TextDecoder().decode(await new Blob(parts).arrayBuffer()));
  WALK = await walk; return d;
}
// the Dec 12 record is 4.7 MB, so it loads when its picture is about to come into view, or when a link asks for a view of it
let WALK = null, ready = null;
const start = () => ready || (near.disconnect(), ready = load().then(init).then(() => true).catch((e) => { $('#load').hidden = false; $('#load').textContent = `Could not load the record (${e.message}).`; return false; }));
const near = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) start(); }, { rootMargin: '300px' });
near.observe(fig);

function init(d) {
  D = d;
  for (const s of ['-1', '1', '0']) {
    const sd = d.sides[s]; if (!sd) continue;
    sd.rows.forEach((r, k) => U.push({ s: +s, k, id: sd.ids[k], cat: CAT[r[0]], st: r[1], v: r[2] / 1000, a: r[3] / 1000, deps: r[4] || [], c: (k + 0.5) / sd.rows.length }));
  }
  const E = d.sides['-1'], N = d.sides['1'], T = d.sides['0'];
  const lead = N.pull >= E.pull ? ['neq', 'Not equal', N, 'Equal', E] : ['eq', 'Equal', E, 'Not equal', N];
  $('#who').innerHTML = (`<b class="${lead[0]}">${lead[1]} pulled harder that day</b>: ${n(lead[2].count.field)} open lemmas with a pull of ${n(lead[2].pull)}, against ${lead[3]}'s ${n(lead[4].count.field)} and ${n(lead[4].pull)}. `);
  const t = new Date(d.generated_at);
  $('#asof2').textContent = `OpenGoat's record of ${t.toLocaleString('en-US', { timeZone: 'America/Los_Angeles', weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })} PT`;
  $('#smin').textContent = d.service_min;
  $('#clock').textContent = `${t.toLocaleString('en-US', { timeZone: 'America/Los_Angeles', weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })} PT · the snapshot`; SNAP = $('#clock').textContent;
  const duo = 'linear-gradient(90deg,#4da3ff 50%,#ff5f64 50%)', row = (c, sw) => `<tr><td><span class="sw" style="background:${sw}"></span>${CATW[c]}</td><td class="n">${n(E.count[c])}</td><td class="n">${n(N.count[c])}</td></tr>`;
  $('#key tbody').innerHTML = row('field', duo) + row('endzone', duo) + row('stands', duo) + row('refuted', '#fff') + row('withdrawn', '#6d7771') +
    `<tr><th>Pull</th><td class="n" style="color:var(--eq)">${n(E.pull)}</td><td class="n" style="color:var(--neq)">${n(N.pull)}</td></tr>` +
    `<tr><td colspan="3"><span class="sw" style="background:var(--tru)"></span>Truth, in the stands below: ${n(T.count.truth)} items. ${n(T.rows.filter((r) => r[1] === 0).length)} are proved (pale); the rest are open, in work, blocked, withdrawn or refuted (amber)</td></tr>`;
  const top = (s, name, cls) => { const sd = d.sides[s];
    return `<div><h3 style="color:var(--${cls})">${name}: pulling hardest</h3><ol>${sd.top.map((id) => { const r = sd.rows[sd.ids.indexOf(id)];
      return `<li>${esc(d.titles[id] || 'Statement not loaded in this view')} <span>strength ${(r[2] / 1000).toFixed(2)} · <a href="https://opengoat.com/lemma#${esc(id)}" target="_blank" rel="noopener noreferrer" style="color:inherit">${esc(id)}</a></span></li>`; }).join('')}</ol></div>`; };
  $('#tops').innerHTML = top('-1', 'Equal', 'eq') + top('1', 'Not equal', 'neq');
  $('#load').hidden = true;
  link();
  const ro = new ResizeObserver(() => { if (GEO && !sized()) return; dirty = true; reframe(); draw(); }); ro.observe(fig);
}

// zones along the field, as depth from the centre line (0) out to the far stands (1)
const Z = { field: [0.04, 0.53], end: [0.56, 0.79], stands: [0.82, 0.99] };
// a = how far up the field: half the proved work under it, the rest its reach (field, parked), v = service (end zone); the stands have rows of their own (seat, below)
const at0 = (cat, a, v) => cat === 'field' ? Z.field[0] + (Z.field[1] - Z.field[0]) * (1 - a) : cat === 'parked' ? 0.47 + 0.06 * (1 - a) :
  cat === 'endzone' ? Z.end[0] + (Z.end[1] - Z.end[0]) * (1 - Math.min(1, v / 0.6)) : Z.stands[0];
const LIVE = new Set(['field', 'parked', 'endzone']);
const smooth = (t) => t * t * (3 - 2 * t);
// put every unit where it was at minute m; a unit that moved less than tr minutes before is shown on its way
function setTime(m, tr = 90) {
  if (m === null) { for (const u of U) { u.cat = u.fcat; u.v = u.fv; u.a = u.fa; u.deps = u.fdeps; u.p = 1; } NOW = null; return; }
  NOW = m; CNT = { '-1': {}, '1': {}, '0': {} };
  for (const s of ['-1', '1', '0']) for (const c of HC) CNT[s][c] = 0;
  for (const u of U) {
    if (!u.s) { u.cat = u.bm != null && u.bm <= m ? 'truth' : 'unborn'; CNT['0'][u.cat]++; continue; }
    const t = u.tr; let lo = 0, hi = t ? t.length / 4 - 1 : -1, i = -1;
    while (lo <= hi) { const mid = (lo + hi) >> 1; if (t[mid * 4] <= m) { i = mid; lo = mid + 1; } else hi = mid - 1; }
    if (i < 0 || t[i * 4 + 1] === 0) { u.cat = 'unborn'; CNT[u.s].unborn++; u.deps = []; continue; }
    const c = t[i * 4 + 1], val = t[i * 4 + 2], h = t[i * 4 + 3];
    u.cat = HC[c]; CNT[u.s][u.cat]++;
    if (c === 1 || c === 2) { u.v = h / 100; u.a = val / 100; } else { u.v = c === 3 ? val / 100 : 0; u.a = 0; }
    const age = m - t[i * 4], from = i > 0 ? t[(i - 1) * 4 + 1] : 0, was = i > 0 ? t[(i - 1) * 4 + 2] / 100 : 0;
    u.p = age < tr && from !== 0 ? smooth(Math.max(0, age) / tr) : 1; if (u.p < 1) u.d0 = at0(HC[from], was, was);
    u.deps = u.cat === 'field' && u.hd ? u.hd : [];
  }
}
function pullAt(s, m) {
  const P = HI.sides[s].pull; let k = 0;
  while (k < KEYM.length - 2 && KEYM[k + 1] <= m) k++;
  const p = Math.max(0, Math.min(1, (m - KEYM[k]) / (KEYM[k + 1] - KEYM[k])));
  return P[k] + (P[Math.min(k + 1, P.length - 1)] - P[k]) * p;
}
const when = (m) => new Date((HI.start + m * 60) * 1000).toLocaleString('en-US', { timeZone: 'America/Los_Angeles', weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' PT';
function attachHist(h) {
  HI = h; HC = h.cats; KEYM = h.keys.map((t) => (t - h.start) / 60); H_END = Math.round((h.end - h.start) / 60);
  const bySK = { '-1': [], '1': [], '0': [] }; for (const u of U) bySK[u.s][u.k] = u;
  for (const s of ['-1', '1']) h.sides[s].track.forEach((tr, k) => { const u = bySK[s][k]; if (u) { u.tr = tr; u.hd = h.sides[s].deps[k] || null; } });
  h.sides['0'].born.forEach((b, k) => { const u = bySK['0'][k]; if (u) u.bm = b; });
  for (const u of U) { u.fcat = u.cat; u.fv = u.v; u.fa = u.a; u.fdeps = u.deps; }
  scrub.max = Math.ceil(H_END / 60) * 60; scrub.step = 60; scrub.value = scrub.max;   // the last stop is the snapshot
}
function loadHist() {
  if (!histLoading) histLoading = (async () => {
    const r = await fetch('tug_hist.json'); if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const rd = r.body.getReader(), parts = []; let got = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; playBtn.textContent = `Loading the replay… ${(got / 1e6).toFixed(1)} MB`; }
    attachHist(JSON.parse(new TextDecoder().decode(await new Blob(parts).arrayBuffer())));
  })();
  return histLoading;
}
// controls: play runs Dec 7 to the snapshot in about 45 s (day by day if the viewer prefers less motion); the slider scrubs
const playBtn = $('#play'), scrub = $('#scrub'), clock = $('#clock');
const still = matchMedia('(prefers-reduced-motion: reduce)');
let playing = false, head = 0, lastTs = 0, timer = 0;
function showAt(m, tr) {
  if (m >= H_END) { setTime(null); clock.textContent = SNAP; }
  else { setTime(m, tr); clock.textContent = when(m); }
  dirty = true;
  if (pinned >= 0 && U[pinned].cat === 'unborn') { pinned = -1; card.hidden = true; }
  draw();
}
function stop(label) { playing = false; cancelAnimationFrame(timer); clearTimeout(timer); playBtn.textContent = label; }
function tick(ts) {
  if (!playing) return;
  const dt = lastTs ? Math.min(100, ts - lastTs) : 16; lastTs = ts;
  head = Math.min(H_END, head + dt / 1000 * H_END / 45);
  scrub.value = head; showAt(head, 90);
  if (head >= H_END) stop('Play again'); else timer = requestAnimationFrame(tick);
}
function stepDay() {
  if (!playing) return;
  head = Math.min(H_END, head + 1440); scrub.value = head; showAt(head, 0);
  if (head >= H_END) stop('Play again'); else timer = setTimeout(stepDay, 1200);
}
playBtn.addEventListener('click', async () => {
  if (!D) { playBtn.disabled = true; playBtn.textContent = 'Loading the field…'; const ok = await start(); playBtn.disabled = false; if (!ok) { playBtn.textContent = 'Replay unavailable'; return; } }   // a tap that came before the field did
  if (playing) { stop('Play'); return; }
  go({ view: 'whole' });
  try { await loadHist(); } catch (e) { playBtn.textContent = 'Replay unavailable'; clock.textContent = e.message; return; }
  if (+scrub.value >= H_END) head = 0; else head = +scrub.value;
  playing = true; playBtn.textContent = 'Pause'; lastTs = 0;
  if (still.matches) { showAt(head, 0); timer = setTimeout(stepDay, 1200); } else timer = requestAnimationFrame(tick);
});
scrub.addEventListener('input', async () => {
  if (!D && !(await start())) return;
  if (playing) stop('Play');
  if (VIEW.name !== 'whole') go({ view: 'whole' });
  if (!HI) { const want = +scrub.value / +scrub.max; try { await loadHist(); } catch (e) { playBtn.textContent = 'Replay unavailable'; return; } scrub.value = Math.round(want * H_END / 60) * 60; playBtn.textContent = 'Play'; }
  head = +scrub.value; showAt(head, 0);
});
// the largest whole-pixel spacing at which the longest row of the stands fits its lane (as of the snapshot) and Truth's block fits its own; worked out once per size
let seatKey = '', seatGrid = null;
function seats(W, H, dpr, lane, high, tw, th) {
  const key = `${W} ${H} ${dpr}`; if (key === seatKey) return seatGrid;
  const g = {}; seatKey = key; seatGrid = g;
  for (const s of [-1, 1]) { const S = U.filter((u) => u.s === s); let q = 6 * dpr, rows, max;
    do { q--; rows = Math.floor(high * dpr / q); const len = new Uint16Array(rows); for (const u of S) if (!LIVE.has(u.fcat || u.cat)) len[Math.floor(u.c * rows)]++; max = Math.max(...len); } while (q > 1 && max * q > lane * dpr);
    g[s] = { S, q: q / dpr, rows }; }
  const S = U.filter((u) => !u.s); let q = 6 * dpr, rows; do { q--; rows = Math.ceil(S.length / Math.floor(tw * dpr / q)); } while (q > 1 && rows * q > th * dpr);
  g[0] = { S, q: q / dpr, rows }; return g;
}
// Where everything stands with the whole field in view. draw() then looks at it through the camera (CAM: the point at the centre, and the zoom).
let dirty = true, BYK = null, GEO = null;
function geometry() {
  const W = fig.clientWidth, H = fig.clientHeight, narrow = W < 900, pad = narrow ? 8 : 14, fieldEnd = H * 0.77, lab = narrow ? 22 : 34;
  // along: 0 = Equal's far stands, 1 = Not equal's; cross: 0..1 across the field
  return { W, H, narrow, pad, fieldEnd, lab, dpr: Math.min(3, devicePixelRatio || 1), P: (A, c) => [pad + A * (W - 2 * pad), pad + lab + c * (fieldEnd - pad - lab - 6)], along: (s, d) => 0.5 + s * 0.5 * d };
}
function place() {
  const { W, H, pad, fieldEnd, dpr, P, along } = GEO = geometry(); dirty = false;
  const grids = seats(W, H, dpr, (Z.stands[1] - Z.stands[0]) / 2 * (W - 2 * pad), P(0, 0.98)[1] - P(0, 0.02)[1], W - 2 * pad, H - fieldEnd - 28);
  const [, top] = P(0, 0.02), [, bot] = P(0, 0.98);
  for (const u of U) if (LIVE.has(u.cat)) { const d = at0(u.cat, u.a, u.v); [u.bx] = P(along(u.s, u.p < 1 ? u.d0 + (d - u.d0) * u.p : d), 0); u.by = top + u.c * (bot - top); }
  // the stands: each row is a slice of the record, and its length is how many lemmas of that slice have left play (proved, then refuted, then withdrawn)
  for (const s of [-1, 1]) { const S = grids[s].S, q = grids[s].q, rows = grids[s].rows, len = new Uint16Array(rows), [x0] = P(along(s, Z.stands[0]), 0);
    for (const c of ['stands', 'refuted', 'withdrawn']) for (const u of S) { if (u.cat !== c) continue; const r = Math.floor(u.c * rows); u.q = q; u.by = top + (r + 0.5) * q; u.bx = x0 + s * (len[r]++ + 0.5) * q;
      if (u.p < 1) { const [a] = P(along(s, u.d0), 0); u.bx = a + (u.bx - a) * u.p; } } }
  // Truth: down, then across, in the record's order
  { const { S, q, rows } = grids[0]; for (const u of S) { u.q = q; u.bx = pad + (Math.floor(u.k / rows) + 0.5) * q; u.by = fieldEnd + 20 + (u.k % rows + 0.5) * q; } }
  if (!BYK) { BYK = { '-1': [], '1': [], '0': [] }; for (const u of U) BYK[u.s][u.k] = u; }
}
const CAM = { x: 0, y: 0, k: 1 };
function draw() {
  if (!D) return;
  if (dirty || !GEO) place();
  const { W, H, narrow, pad, fieldEnd, lab, dpr, P, along } = GEO;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const k = CAM.k, X = (x) => (x - CAM.x) * k + W / 2, Y = (y) => (y - CAM.y) * k + H / 2, grow = Math.sqrt(k), rest = 1 - VIEW.dim;   // rest: how much of its light a claim keeps when the view isn't about it
  geo = { W, H };
  ctx.fillStyle = '#0c100e'; ctx.fillRect(0, 0, W, H);
  // zones
  const zone = (s, [d0, d1], fill) => { const [x0, y0] = P(along(s, d0), 0), [x1, y1] = P(along(s, d1), 1); ctx.fillStyle = fill; ctx.fillRect(X(Math.min(x0, x1)), Y(Math.min(y0, y1)), Math.abs(x1 - x0) * k, Math.abs(y1 - y0) * k); };
  for (const s of [-1, 1]) { zone(s, [0, 0.545], '#141a17'); zone(s, [0.545, 0.805], s < 0 ? '#0f1c2b' : '#2a1416'); zone(s, [0.805, 1], '#0b0f0d'); }
  ctx.fillStyle = '#10150f'; ctx.fillRect(X(0), Y(fieldEnd + 8), W * k, (H - fieldEnd) * k);
  // centre line
  ctx.strokeStyle = 'rgba(238,241,239,.18)'; ctx.setLineDash([4, 6]); ctx.beginPath(); { const [a, b] = P(0.5, 0), [c, e] = P(0.5, 1); ctx.moveTo(X(a), Y(b)); ctx.lineTo(X(c), Y(e)); } ctx.stroke(); ctx.setLineDash([]);
  for (const u of U) { u.x = X(u.bx); u.y = Y(u.by); }
  // links: each open proposition to what it rests on
  ctx.lineWidth = 0.6;
  for (const u of U) { if (u.cat !== 'field' || !u.deps.length) continue; ctx.strokeStyle = COL[u.s]; ctx.globalAlpha = (0.025 + 0.1 * u.v) * rest;
    ctx.beginPath(); for (const dk of u.deps) { const w = BYK[u.s][dk]; if (!w || !LIVE.has(w.cat)) continue; ctx.moveTo(u.x, u.y); ctx.lineTo(w.x, w.y); } ctx.stroke(); }
  ctx.globalAlpha = 1;
  // dots, faint first; the ones a tour stop is about go on top, at full light
  const order = ['truth', 'withdrawn', 'stands', 'refuted', 'endzone', 'parked', 'field'], lit = VIEW.lit; // 'unborn' isn't drawn
  for (const c of order) for (const u of U) { if (u.cat !== c || u.x < -20 || u.x > W + 20 || u.y < -20 || u.y > H + 20) continue; dot(u, lit && lit.has(u) ? 1 : c === 'truth' ? Math.max(0.25, rest) : rest, grow, k); }
  if (lit && VIEW.dim > 0) for (const c of order) for (const u of lit) if (u.cat === c) spot(u, VIEW.dim, grow, k, lit.size < 200 ? 3 : 1.7);
  const names = { '-1': 'EQUAL', '1': 'NOT EQUAL' };
  // the rope and the knot
  const pullOf = (s) => NOW === null ? D.sides[s].pull : pullAt(s, NOW), cnt = (s, c) => NOW === null ? D.sides[s].count[c] : CNT[s][c];
  const lean = (pullOf('1') - pullOf('-1')) / (pullOf('1') + pullOf('-1') || 1);
  const [r0x, r0y] = P(along(-1, 0.545), 0.5), [r1x, r1y] = P(along(1, 0.545), 0.5), [kx0, ky0] = P(0.5 + lean * 0.2725, 0.5), kx = X(kx0), ky = Y(ky0);   // the rope's ends are 0.2725 from the middle, so the knot sits at each side's share of the pull
  const rope = Math.max(0, 1 - VIEW.dim) * (1 - VIEW.open); if (rope > 0.07) { ctx.globalAlpha = rope;
  ctx.strokeStyle = 'rgba(255,181,71,.75)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(X(r0x), Y(r0y)); ctx.lineTo(X(r1x), Y(r1y)); ctx.stroke();
  ctx.fillStyle = '#090c0b'; ctx.strokeStyle = '#ffb547'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(kx - 38, ky - 14, 76, 28, 14); ctx.fill(); ctx.stroke();
  label('P ?= NP', kx, ky + 1, '800 17px "Big Shoulders", "Big Shoulders Display", sans-serif', '#eef1ef', 'center');
  if (!narrow) label('leans by pull, not proof', kx, ky + 26, '12px ui-monospace, monospace', '#98a59e', 'center');
  if (!narrow) for (const s of [-1, 1]) { const [px, py] = P(along(s, 0.5), 0.5); label(`pull ${n(pullOf(String(s)))}`, X(px), Y(py) - 10, '600 13px ui-monospace, monospace', COL[s], 'center'); } }
  ctx.globalAlpha = 1 - VIEW.open;
  // zone labels: at the top of whatever part of the zone is in view
  const seen = (s, [d0, d1]) => { const a = X(P(along(s, d0), 0)[0]), b = X(P(along(s, d1), 0)[0]); return [Math.max(0, Math.min(a, b)), Math.min(W, Math.max(a, b))]; };
  const zl = (s, span, top, sub, colr) => { const [l, r] = seen(s, span), x = (l + r) / 2, room = r - l;
    if (narrow) { if (room < 14) return; label(top ? `${top} · ${sub}` : sub, x, Math.max(26, Y(pad + lab)) + 6, '600 11px ui-monospace, monospace', colr, 'right', true); return; }
    ctx.font = '600 12px ui-monospace, monospace'; const half = Math.max(ctx.measureText(top).width, ctx.measureText(sub).width) / 2 + 4; if (room < 30) return; const cx = Math.max(half, Math.min(W - half, x));
    label(top, cx, 12, '600 12px ui-monospace, monospace', colr, 'center'); label(sub, cx, 27, '12px ui-monospace, monospace', colr, 'center'); };
  for (const s of [-1, 1]) { const nm = names[s], colr = COL[s], f = cnt(s, 'field'), ez = cnt(s, 'endzone'), st = cnt(s, 'stands'), pl = pullOf(String(s));
    zl(s, [0.015, 0.545], narrow ? H < 400 ? '' : 'FIELD' : `${nm} · FIELD`, `${n(f)} open`, colr);
    zl(s, [0.545, 0.805], 'END ZONE', narrow ? n(ez) : `${n(ez)} in service`, colr);
    zl(s, [0.82, 0.99], 'STANDS', narrow ? n(st) : `${n(st)} retired`, 'rgba(238,241,239,.62)');
    if (narrow) { const [l, r] = seen(s, [0, 1]); if (r - l > 120) label(`${nm} · pull ${n(pl)}`, (l + r) / 2, pad + 7, '600 11px ui-monospace, monospace', colr, 'center'); } }
  const tr = cnt('0', 'truth');
  if (Y(fieldEnd + 10) < H) label(narrow ? `TRUTH · ${n(tr)} · SUPPORTS NEITHER SIDE` : `TRUTH · IN THE STANDS BELOW · ${n(tr)} ITEMS IN ITS RECORD, SUPPORTING NEITHER SIDE`, W / 2, Y(fieldEnd + 10), '600 12px ui-monospace, monospace', 'rgba(214,221,217,.8)', 'center');
  ctx.globalAlpha = 1;
  if (VIEW.sel) near1(VIEW.open);
  if (pinned >= 0) ring(U[pinned]);
  grid = null;   // worked out again at the next tap or hover
}
function hits() {
  grid = new Map(); for (let i = 0; i < U.length; i++) { const u = U[i]; if (u.cat === 'unborn') continue; const key = `${Math.floor(u.x / 12)},${Math.floor(u.y / 12)}`; (grid.get(key) || grid.set(key, []).get(key)).push(i); }
}
// A dot's area is in step with its strength on the field, and with its service in an end zone. 0.5 px is the floor, for a strength of 0 in the replay.
const size = (u) => Math.max(0.5, (u.cat === 'field' ? 4.7 : 2.8) * Math.sqrt(u.v));
// al: the light the view leaves it; g: how much its radius has grown with the zoom; k: the zoom, which the stands' rows follow exactly
function dot(u, al, g, k) {
  const c = COL[u.s];
  const sq = (col, a) => { ctx.globalAlpha = a * al; ctx.fillStyle = col; const R = Math.min(3, devicePixelRatio || 1), z = Math.max(1, Math.round(u.q * k * R * 0.72)) / R; ctx.fillRect(Math.round((u.x - z / 2) * R) / R, Math.round((u.y - z / 2) * R) / R, z, z); };
  if (u.cat === 'truth') sq(u.st === 0 ? '#d6ddd9' : '#ffb547', u.st === 0 ? 0.42 : 1);
  else if (u.cat === 'withdrawn') sq('#98a59e', 0.4);
  else if (u.cat === 'stands') sq(c, 0.75);
  else if (u.cat === 'refuted') sq('#ffffff', 0.95);
  else if (u.cat === 'endzone') { const q = Math.min(1, u.v / 0.6); ctx.globalAlpha = (0.25 + 0.6 * q) * al; ctx.fillStyle = c; ctx.beginPath(); ctx.arc(u.x, u.y, size(u) * g, 0, 7); ctx.fill(); }
  else if (u.cat === 'parked') { ctx.globalAlpha = 0.45 * al; ctx.strokeStyle = c; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(u.x, u.y, 2 * g, 0, 7); ctx.stroke(); }
  else { const h = u.v; if (h > 0.35) { ctx.globalAlpha = (0.12 + 0.25 * h) * al * al; ctx.fillStyle = c; ctx.beginPath(); ctx.arc(u.x, u.y, (4 + 9 * h) * g, 0, 7); ctx.fill(); }
    ctx.globalAlpha = (0.55 + 0.45 * h) * al; ctx.fillStyle = h > 0.5 ? '#ffffff' : c; ctx.beginPath(); ctx.arc(u.x, u.y, size(u) * g, 0, 7); ctx.fill(); }
  ctx.globalAlpha = 1;
}
// a claim a tour stop is about: its own mark once more, never smaller than `least` px in radius, so one alone can be seen
function spot(u, t, g, k, least) {
  ctx.globalAlpha = t; ctx.fillStyle = u.cat === 'refuted' || u.cat === 'field' && u.v > 0.5 ? '#ffffff' : u.cat === 'withdrawn' ? '#98a59e' : COL[u.s];
  if (LIVE.has(u.cat)) { ctx.beginPath(); ctx.arc(u.x, u.y, Math.max(least, size(u) * g), 0, 7); ctx.fill(); }
  else { const z = Math.max(least * 1.5, u.q * k * 0.72); ctx.fillRect(u.x - z / 2, u.y - z / 2, z, z); }
  ctx.globalAlpha = 1;
}
function label(t, x, y, font, colr, align, vertical) {
  ctx.save(); ctx.font = font; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(9,12,11,.85)'; ctx.fillStyle = colr;
  if (vertical) { ctx.translate(x, y); ctx.rotate(-Math.PI / 2); ctx.strokeText(t, 0, 0); ctx.fillText(t, 0, 0); } else { ctx.strokeText(t, x, y); ctx.fillText(t, x, y); }
  ctx.restore();
}
function ring(u) { ctx.strokeStyle = '#ffb547'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(u.x, u.y, 8, 0, 7); ctx.stroke(); }
function pick(x, y) {
  if (!grid) hits(); let best = -1, bd = 100; const gx = Math.floor(x / 12), gy = Math.floor(y / 12);
  for (let a = gx - 1; a <= gx + 1; a++) for (let b = gy - 1; b <= gy + 1; b++) for (const i of grid.get(`${a},${b}`) || []) {
    const u = U[i], w = u.cat === 'field' ? 0.6 : u.cat === 'endzone' ? 1 : 1.6, dd = ((u.x - x) ** 2 + (u.y - y) ** 2) * w; if (dd < bd) { bd = dd; best = i; } }
  return best;
}
function show(i, x, y) {
  if (i < 0) { card.hidden = true; return; }
  const u = U[i], side = u.s < 0 ? 'Equal' : u.s > 0 ? 'Not equal' : 'Truth', t = D.titles[u.id], nt = D.notes[u.id];
  let fig2 = '';
  if (NOW !== null) fig2 = `Where it stood at ${when(NOW)}. Scores are shown for the snapshot only.`;
  else if (nt) fig2 = `Strength ${u.v.toFixed(2)}: ready ${Math.round(nt[0] * 100)}%, reach ${nt[1].toFixed(2)}${nt[6] ? ' (names P vs NP)' : ''}, momentum ${nt[2].toFixed(2)}, grit ${nt[3].toFixed(2)}${nt[4] ? ` (${nt[4]} failed attempt${nt[4] > 1 ? 's' : ''})` : ''}. Rests on ${n(nt[5])} proved.`;
  else if (u.cat === 'endzone' || u.cat === 'stands') fig2 = u.v > 0 ? `Service ${u.v.toFixed(2)}: the best strength it supports, fading with each step.` : 'Serves nothing open now.';
  card.innerHTML = `<div class="k">${esc(u.id)} · ${esc(side)} · ${STW[u.st]}</div><p><b>${esc(CATW[u.cat])}</b></p><p>${esc(t || 'Statement not loaded in this view; open it on OpenGoat.')}</p>${fig2 ? `<p class="k">${esc(fig2)}</p>` : ''}<a href="https://opengoat.com/lemma#${esc(u.id)}" target="_blank" rel="noopener noreferrer">Open on OpenGoat ↗</a>`;
  card.hidden = false;
  const W = fig.clientWidth, H = fig.clientHeight, cw = card.offsetWidth, ch = card.offsetHeight;
  card.style.left = `${Math.max(8, Math.min(W - cw - 8, x + 14))}px`; card.style.top = `${Math.max(8, Math.min(H - ch - 8, y + 14 > H - ch - 8 ? y - ch - 14 : y + 14))}px`;
}
const at = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
cv.addEventListener('pointermove', (e) => { if (pinned >= 0 || VIEW.sel || e.pointerType !== 'mouse') return; const [x, y] = at(e); show(pick(x, y), x, y); });
cv.addEventListener('pointerleave', () => { if (pinned < 0) card.hidden = true; });
cv.addEventListener('click', (e) => {
  if (!D) return; const [x, y] = at(e);
  if (NOW !== null || !WALK) { const i = pick(x, y); pinned = i === pinned ? -1 : i; draw(); show(pinned, x, y); return; }   // in the replay a tap only names the claim: the links are the snapshot's
  card.hidden = true;
  if (VIEW.sel) { const w = VIEW.nodes.find((o) => Math.hypot(o.x - x, o.y - y) <= Math.max(22, o.r + 8) && VIEW.nodes.every((q) => Math.hypot(q.x - x, q.y - y) >= Math.hypot(o.x - x, o.y - y))); if (w && w.u !== VIEW.sel) go({ view: VIEW.name, sel: w.u.id }); else if (!w) go({ view: VIEW.stop >= 0 && !WALK.stops[VIEW.stop].sel ? VIEW.name : 'whole' }); return; }
  let i = pick(x, y); if (VIEW.lit) { let bd = 24; for (const u of VIEW.lit) { const d = Math.hypot(u.x - x, u.y - y); if (d < bd) { bd = d; i = U.indexOf(u); } } }
  if (i >= 0) go({ view: VIEW.name, sel: U[i].id }); else if (VIEW.name !== 'whole') go({ view: 'whole' });
});

// ---- the tour and the claims up close (walk.json, written by pipeline/build_tug_walk.py) ----
// VIEW is what the page is showing: a stop of the tour (stop, lit), a claim up close (sel, nodes) or the whole field.
// dim: how far everything else has faded (0..1). open: how far the claims around `sel` have spread out (0..1).
const VIEW = { name: 'whole', stop: -1, lit: null, sel: null, nodes: [], dim: 0, open: 0 };
const walkBox = $('#walk'), body = $('#wbody'), bBack = $('#wback'), bGo = $('#wgo'), bHome = $('#whome'), bShare = $('#wshare');
let byId = null, flight = 0, saved = () => {};
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const said = (u) => D.titles[u.id] || WALK.said && WALK.said[u.id] || '';   // what a claim says, cut at 180 characters
const many = (k, one, more) => `${n(k)} ${k === 1 ? one : more}`;
function link() {   // each claim's one parent, and its parts in the order they were filed
  if (!WALK) { $('.go').closest('p').remove(); return; } byId = new Map(); const by = { '-1': [], '1': [], '0': [] };
  for (const u of U) { byId.set(u.id, u); by[u.s][u.k] = u; u.parts = []; u.par = null; u.p = u.p ?? 1; }
  for (const s of ['-1', '1']) WALK.up[s].forEach((o, k) => { if (o) { const u = by[s][k], q = by[s][k - o]; u.par = q; q.parts.push(u); } });
  walkBox.hidden = false; panel(); address();
}
// the camera that shows a set of claims, kept inside the picture
function frame(us, max = 1.9) {
  const { W, H } = GEO; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const u of us) { x0 = Math.min(x0, u.bx); x1 = Math.max(x1, u.bx); y0 = Math.min(y0, u.by); y1 = Math.max(y1, u.by); }
  const k = Math.max(1, Math.min(max, (W - 40) / (x1 - x0 + 1), (H - 84) / (y1 - y0 + 1))); return hold({ x: (x0 + x1) / 2, y: (y0 + y1) / 2 - 14 / k, k });
}
const hold = ({ x, y, k }) => { const { W, H } = GEO, a = W / 2 / k, b = H / 2 / k; return { x: Math.max(a, Math.min(W - a, x)), y: Math.max(b, Math.min(H - b, y)), k }; };
function target() {
  const { W, H } = GEO;
  if (VIEW.sel) return hold({ x: VIEW.sel.bx, y: VIEW.sel.by, k: 2.6 });
  if (VIEW.lit && new Set([...VIEW.lit].map((u) => u.s)).size === 1) return frame(VIEW.lit);
  return { x: W / 2, y: H / 2, k: 1 };
}
// up close: the claim, the one it serves above it, and the claims it rests on in rows below, inner row first, each row from the left
function spread(u) {
  const { W, H, narrow } = GEO, up = u.par, cy = Math.max(up ? 100 : 44, H * (narrow || u.parts.length > 8 ? 0.13 : 0.26)), cx = W / 2, m = u.parts.length, out = [{ u, x: cx, y: cy, r: narrow ? 15 : 20, no: 0 }];
  if (up) out.push({ u: up, x: cx, y: cy - 66, r: 13, no: -1 });
  if (m) { let rings, few = narrow && m <= 6, s = few ? Math.min(84, (W - 30) / m) : narrow ? 54 : 128; const edge = W / 2 - 22;
    const wide = (R) => Math.min(1.25, Math.asin(Math.min(1, edge / R)));   // half the angle a row may take
    do { s -= 2; rings = []; let left = m; for (let R = Math.max(74, s * 1.5, few ? Math.min(40 + s * m / 1.6, H - cy - 34) : !narrow && m <= 8 ? Math.min(s * m / 2.5, H - cy - 34) : 0); left > 0 && R * 1 + cy < H - 16; R += s) { const cap = Math.max(1, Math.floor(2 * wide(R) * R / s)), take = Math.min(cap, left); rings.push([R, take]); left -= take; } if (left > 0) rings = null; } while (!rings && s > 6);
    if (!rings) rings = [[Math.max(74, H * 0.5), m]];
    let i = 0; for (const [R, take] of rings) { const a = Math.min(s / R, 2 * wide(R) / Math.max(1, take)); for (let j = 0; j < take; j++, i++) { const t = (j - (take - 1) / 2) * a; out.push({ u: u.parts[i], x: cx + R * Math.sin(t), y: cy + R * Math.cos(t), r: Math.max(2, Math.min(narrow ? 14 : 19, s * 0.3)), no: i + 1 }); } } }
  return out;
}
const plain = (u) => u.s === 0 ? (u.st === 0 ? 'proved' : STW[u.st]) : u.cat === 'field' ? 'open' : u.cat === 'endzone' || u.cat === 'stands' ? 'has a result' : u.cat === 'refuted' ? 'refuted' : u.cat === 'withdrawn' ? 'closed, no result' : 'blocked';
function near1(t) {   // draws the claims around VIEW.sel, t of the way from their places on the field
  const e = smooth(t), pos = (o) => { const [a, b] = o.from || [o.u.x, o.u.y]; return [a + (o.x - a) * e, b + (o.y - b) * e]; }, [c, ...rest] = VIEW.nodes, [cx, cy] = pos(c);
  ctx.lineWidth = 1.2; for (const o of rest) { const [x, y] = pos(o); ctx.strokeStyle = COL[o.u.s]; ctx.globalAlpha = (o.no < 0 ? 0.8 : rest.length > 60 ? 0.25 : 0.45) * e; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(x, y); ctx.stroke(); }
  for (const o of [...rest, c]) { const [x, y] = pos(o), u = o.u, R = 2 + (o.r - 2) * e, open = u.cat === 'field', side = COL[u.s]; o.px = x; o.py = y; ctx.globalAlpha = Math.min(1, 0.25 + e);
    // the same marks as on the field: round on the pitch, square in the stands; white when open or refuted, gray when closed without a result
    const fill = open || u.cat === 'refuted' ? '#ffffff' : u.cat === 'withdrawn' ? '#7d8983' : side;
    if (open) { ctx.save(); ctx.globalAlpha *= 0.35; ctx.fillStyle = side; ctx.beginPath(); ctx.arc(x, y, R + 5 * e, 0, 7); ctx.fill(); ctx.restore(); }
    ctx.fillStyle = fill; ctx.beginPath(); if (LIVE.has(u.cat)) ctx.arc(x, y, R, 0, 7); else ctx.rect(x - R * 0.86, y - R * 0.86, R * 1.72, R * 1.72); ctx.fill();
    if (o === c) { ctx.strokeStyle = '#ffb547'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, R + 7, 0, 7); ctx.stroke(); }
    if (e > 0.9 && o.no > 0 && R >= 9) { ctx.font = `700 ${R >= 12 ? 13 : 11}px ui-monospace, monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#090c0b'; ctx.fillText(o.no, x, y + 0.5); } }
  ctx.globalAlpha = 1; if (e > 0.9 && rest[0] && rest[0].no < 0) label('serves', cx + 8, cy - 38, '12px ui-monospace, monospace', '#98a59e', 'left');
}
const sized = () => GEO.W !== fig.clientWidth || GEO.H !== fig.clientHeight;
function reframe() { if (!D) return; cancelAnimationFrame(flight); if (dirty || !GEO) place(); Object.assign(CAM, target()); Object.assign(VIEW, GOAL); if (VIEW.sel) VIEW.nodes = spread(VIEW.sel); }   // no flight: after a resize
const GOAL = { dim: 0, open: 0 };
function fly(dim, open) {
  cancelAnimationFrame(flight); Object.assign(GOAL, { dim, open }); const to = target(), a = { ...CAM }, d0 = VIEW.dim, o0 = VIEW.open, t0 = performance.now(), far = Math.hypot(to.x - a.x, to.y - a.y) > 1 || Math.abs(to.k - a.k) > 0.01, dur = still.matches ? 0 : far || open !== o0 ? 900 : 350;
  const step = (now) => { const p = dur ? Math.min(1, (now - t0) / dur) : 1, e = smooth(p); CAM.k = Math.exp(Math.log(a.k) + (Math.log(to.k) - Math.log(a.k)) * e); CAM.x = a.x + (to.x - a.x) * e; CAM.y = a.y + (to.y - a.y) * e;
    VIEW.dim = d0 + (dim - d0) * e; VIEW.open = o0 + (open - o0) * p; draw(); if (p < 1) flight = requestAnimationFrame(step); };
  if (dur) flight = requestAnimationFrame(step); else step(t0);
}
// go to a view: { view: a stop's key or 'whole', sel: a claim's id }
function go({ view = 'whole', sel }, quiet) {
  if (!WALK || !byId) return;
  const stop = WALK.stops.findIndex((w) => w.key === view), w = WALK.stops[stop]; let u = sel ? byId.get(sel) : null;
  if (w || u) { if (playing) stop0(); if (NOW !== null) { setTime(null); dirty = true; scrub.value = scrub.max; clock.textContent = SNAP; } }
  fig.classList.toggle('touring', !!(w || u));
  if (GEO && sized()) { CAM.x *= fig.clientWidth / GEO.W; CAM.y *= fig.clientHeight / GEO.H; dirty = true; }
  if (dirty || !GEO) place();
  pinned = -1; card.hidden = true;
  const was = new Map(VIEW.open > 0.5 ? VIEW.nodes.map((o) => [o.u, [o.px, o.py]]) : []);
  VIEW.name = w ? view : 'whole'; VIEW.stop = stop; VIEW.free = !!u;   // free: the reader left the stop's own picture
  if (w && !u && w.sel) u = byId.get('og-' + w.sel);
  VIEW.sel = u; VIEW.lit = !u && w && w.lit ? new Set(Object.entries(w.lit).flatMap(([s, ks]) => ks.map((k) => BYK[s][k]))) : null;
  VIEW.nodes = u ? spread(u) : []; if (u) { VIEW.open = 0; for (const o of VIEW.nodes) if (was.has(o.u)) o.from = was.get(o.u); }
  fly(VIEW.sel ? 0.94 : VIEW.lit ? 0.94 : 0, VIEW.sel ? 1 : 0); panel(); if (!quiet) saved();
}
const stop0 = () => stop('Play');
function panel() {
  const w = WALK.stops[VIEW.stop], u = VIEW.free || !w ? VIEW.sel : null, last = VIEW.stop === WALK.stops.length - 1; body.replaceChildren();
  bBack.hidden = !w; bBack.textContent = u && w ? '‹ Back to the stop' : '‹ Back'; bBack.disabled = false;
  bGo.textContent = !w ? 'Take the tour' : u ? 'Next ›' : last ? 'Finish' : 'Next ›'; bHome.hidden = VIEW.name === 'whole' && !VIEW.sel || !!w && last && !u; bShare.hidden = false;
  body.className = w && !u ? 'wbody stop' : 'wbody';
  if (u) return claim(u);
  if (!w) { body.append(el('h3', '', 'Fifty-five years on one field'), el('p', '', `${['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'][WALK.stops.length]} stops, in the order the ideas came. Each lights up the claims that build on one of them. Or tap any dot to see what it rests on.`)); return; }
  // the years, at true scale: a mark for each stop
  const y0 = WALK.stops[0].year, y1 = WALK.stops.at(-1).year, yrs = el('div', 'years'); yrs.setAttribute('aria-hidden', 'true');
  WALK.stops.forEach((o, i) => { const m = el('i', i === VIEW.stop ? 'on' : ''); m.style.left = `${(o.year - y0) / (y1 - y0) * 100}%`; yrs.append(m); });
  const who = el('div'), words = el('div', 'words'); body.append(who, words);
  who.append(yrs, el('p', 'wkick', `${w.year} · ${w.who}`), el('h3', '', w.title)); words.append(el('p', '', w.text.replace(/P ([=≠]) NP/g, 'P\u00a0$1\u00a0NP')), el('p', 'k', `Stop ${VIEW.stop + 1} of ${WALK.stops.length}. ${w.legend}.`));
  const p = el('p', 'wl'), go1 = (o, mark) => { const a = el('a', '', `${o.label} ${mark}`); a.href = o.href; p.append(a); return a; };
  if (w.watch) go1(w.watch, '›'); { const a = go1(w.source, '↗'); a.target = '_blank'; a.rel = 'noopener noreferrer'; } words.append(p);
}
function claim(u) {
  const side = u.s < 0 ? 'Equal' : u.s > 0 ? 'Not equal' : 'Truth', t = said(u), kinds = {}; for (const q of u.parts) kinds[plain(q)] = (kinds[plain(q)] || 0) + 1;
  body.append(el('p', 'k', `${u.id} · ${side} · ${plain(u)}`), el('p', '', t ? (t.length >= 178 ? `${t.trimEnd()}…` : t) : "OpenGoat's copy for downloading leaves out this one's words. Its own page has them."));
  const NAME = { 'has a result': 'with a result', open: 'open (white)', refuted: 'refuted (white square)', 'closed, no result': 'closed without a result (gray)' }, ks = Object.keys(kinds).sort((a, b) => kinds[b] - kinds[a]);
  const split = ks.length === 1 && u.parts.length > 1 ? `all ${NAME[ks[0]] || ks[0]}` : ks.map((k) => `${n(kinds[k])} ${NAME[k] || k}`).join(', ');
  if (u.s) body.append(el('p', 'k', `${u.parts.length ? `Rests on ${many(u.parts.length, 'claim', 'claims')}${ks.length === 1 && u.parts.length > 1 ? ',' : ':'} ${split}.` : 'Rests on no other claim here.'}${u.par ? '' : ' Serves no other claim: it starts a line of its own.'}`));
  else body.append(el('p', 'k', 'Truth re-checks known results, and supports neither side.'));
  const p = el('p', 'wl'), a = el('a', '', 'Open it on OpenGoat ↗'); a.href = `https://opengoat.com/lemma#${encodeURIComponent(u.id)}`; a.target = '_blank'; a.rel = 'noopener noreferrer'; p.append(a); body.append(p);
  const ul = el('ul', 'wrows'), row = (q, no) => { const li = el('li'), b = el('button', 'wrow'); b.type = 'button'; b.append(el('b', '', no), el('span', '', said(q) || `${q.id}: words on OpenGoat`), el('em', '', plain(q))); b.addEventListener('click', () => { go({ view: VIEW.name, sel: q.id }); look(); }); li.append(b); return li; };
  if (u.par) ul.append(row(u.par, '↑')); u.parts.slice(0, 6).forEach((q, i) => ul.append(row(q, i + 1))); if (ul.firstChild) body.append(ul);
  if (u.parts.length > 6) { const m = el('button', 'wmore', `Show all ${n(u.parts.length)}`); m.type = 'button'; m.addEventListener('click', () => { u.parts.slice(6).forEach((q, i) => ul.append(row(q, i + 7))); m.remove(); }); body.append(m); }
}
// a shared link opens on the field and stays there while the rest of the page loads above it, until the reader moves
function arrive() {
  const top = () => fig.scrollIntoView({ block: 'start', behavior: 'auto' }), ro = new ResizeObserver(top), moves = ['wheel', 'touchstart', 'pointerdown', 'keydown'], end = () => { ro.disconnect(); moves.forEach((e) => removeEventListener(e, end)); };
  top(); ro.observe(document.body); moves.forEach((e) => addEventListener(e, end, { passive: true })); setTimeout(end, 15000);
}
const look = () => fig.scrollIntoView({ block: 'start', behavior: still.matches ? 'auto' : 'smooth' });
bGo.addEventListener('click', () => { const i = VIEW.stop + 1; if (i >= WALK.stops.length) go({ view: 'whole' }); else go({ view: WALK.stops[i].key }); look(); });
bBack.addEventListener('click', () => { if (VIEW.free) go({ view: VIEW.name }); else go({ view: VIEW.stop > 0 ? WALK.stops[VIEW.stop - 1].key : 'whole' }); look(); });
bHome.addEventListener('click', () => { go({ view: 'whole' }); });
// every stop and every claim has an address, #view=cook-1971 or #view=whole&sel=og-…, and one Share menu passes it on (viewlink.js, the studio's)
const asked = () => /^#(?:view|sel)=/.test(location.hash);
async function address() {
  let V; try { V = await import('./viewlink.js'); } catch (e) { bShare.remove(); if (asked()) { const q = new URLSearchParams(location.hash.slice(1)); go({ view: q.get('view') || 'whole', sel: q.get('sel') }, true); arrive(); } return; }
  const spec = { views: ['whole', ...WALK.stops.map((w) => w.key)], sel: (id) => byId.has(id) }, state = () => ({ view: VIEW.name, ...(VIEW.sel && (VIEW.free || VIEW.stop < 0) ? { sel: VIEW.sel.id } : {}) });
  const keep = V.keepAddress(state); saved = keep;
  const open = (v) => { if (!asked()) return; go(v, true); look(); };
  V.followAddress(spec, open); if (asked()) { go(V.readView(location.hash, spec), true); arrive(); }
  V.sharePanel(bShare, { piece: 'pnp-tug', title: 'P vs NP: the tug of war', text: 'Every claim on both sides of P vs NP, and the ideas they build on.', getState: state,
    describe: (v) => v.sel ? `The claim ${v.sel}, up close` : v.view === 'whole' ? 'The whole field' : `The tour, stop ${VIEW.stop + 1}: ${WALK.stops[VIEW.stop].title}`,
    download: { label: 'Download picture', name: (v) => `pnp-tug-${v.sel || v.view}.png`, blob: picture } });
}
// the picture on screen, with what it shows, whose data it is and who drew it
async function picture() {
  const c = document.createElement('canvas'), q = cv.width / fig.clientWidth, h = Math.round(46 * q); c.width = cv.width; c.height = cv.height + h; const g = c.getContext('2d');
  g.fillStyle = '#090c0b'; g.fillRect(0, 0, c.width, c.height); g.drawImage(cv, 0, 0); g.textBaseline = 'middle'; const w = WALK.stops[VIEW.stop], put = (t, y, col, f) => { g.font = `${f} ${Math.round(12 * q)}px ui-monospace, Menlo, monospace`; g.fillStyle = col; g.fillText(t, 12 * q, cv.height + y * q, c.width - 24 * q); };
  put(w && !VIEW.free ? `${w.year} · ${w.title}` : VIEW.sel ? `P vs NP, up close: ${VIEW.sel.id}` : 'P vs NP: the tug of war, Dec 12, 2026', 15, '#eef1ef', '600'); put('data by OpenGoat · art by @joelisjoel + Claude · joelisjoel.org/pnp', 33, '#98a59e', '400');
  return new Promise((ok, no) => c.toBlob((b) => b ? ok(b) : no(new Error('no picture')), 'image/png'));
}
if (asked()) start();
addEventListener('hashchange', () => { if (asked() && !byId) start(); });

// ---- the live rope: live.json, written by pipeline/build_tug_live.py from OpenGoat's public event log ----
const lv = $('#lv'), lx = lv.getContext('2d'), liveBox = $('#live');
let L = null; const dots = document.createElement('canvas');
const pt = (s, o) => new Date(s * 1000).toLocaleString('en-US', { timeZone: 'America/Los_Angeles', ...o });
const hm = (s) => pt(s, { hour: 'numeric', minute: '2-digit' }).replace(/\s/g, '').toLowerCase();
const longDay = (s) => pt(s, { month: 'long', day: 'numeric' });
const dayName = (s) => pt(s, { weekday: 'short', month: 'short', day: 'numeric' });
const ANS = { eq: '#2a66a8', ne: '#a63c41' };   // an accepted answer: the side's color, darker
const BACK = 1798790400;   // midnight on Jan 1, Pacific: nothing settled from Dec 29, 2:51am until after this
fetch('live.json', { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); }).then((d) => {
  L = d; const E = d.settled.eq, N = d.settled.ne, one = (a, b) => longDay(a) === longDay(b);
  $('#find').innerHTML = `Two teams of AI agents, one trying to prove P = NP and the other P ≠ NP. Since ${esc(longDay(d.first))}, <b class="eq">Equal</b> has settled ${n(E)} tasks and <b class="neq">Not equal</b> ${n(N)}. ${Math.abs(N - E) / (N + E || 1) < 0.02 ? 'That is almost level, so the knot sits close to the middle.' : 'The rope leans toward the side that has settled more.'}`;
  $('#asof').textContent = `, ${dayName(d.first)}, ${hm(d.first)} to ${one(d.first, d.last) ? '' : `${dayName(d.last)}, `}${hm(d.last)} PT`;
  $('#lcap').textContent = `The knot sits at each side's share of the settled tasks: in the middle, it's half each. Below, each dot is one settled task, packed side by side, newest at the top. In each block the results that passed the checker sit nearest the middle and the accepted answers outside them. A block covers ${d.step > 1 ? `${d.step} hours` : 'one hour'}, so the wider it is, the more tasks were settled then.${L.days.length > 1 ? ' A line across marks midnight, Pacific time, and the numbers are the tasks settled that day.' : ''}${quiet(d) ? ` The dashed break leaves out OpenGoat's pause, ${quiet(d).words}, when nothing settled.` : ''}`;
  $('#smp').textContent = `The two sides' ${n(E + N)} so far are ${n(d.how.proof)} proofs that passed the Lean checker, ${n(d.how.refutation)} refutations that did too, and ${n(d.how.answer)} answers that OpenGoat accepted.${d.last > BACK ? " Since Jan 1 OpenGoat's log marks each proof “author,” “recheck” or “house.” We read those as the author's own run of the checker, a repeat run, and OpenGoat's own run." : ''}`;
  // the same tasks counted two ways: what the checker passed, and what OpenGoat accepted
  const ea = d.settled.eqa || 0, na = d.settled.nea || 0, ways = [['Passed the Lean checker', E - ea, N - na, 'eq', 'neq'], ['Answers OpenGoat accepted', ea, na, 'eqa', 'neqa']], share = (x, y) => Math.round(100 * Math.max(x, y) / (x + y || 1)), who = (x, y) => share(x, y) < 51 ? 'the sides are level' : `${x > y ? 'Equal' : 'Not equal'} has ${share(x, y)}%`, flip = (E - ea > N - na) !== (ea > na);
  $('#wsay').textContent = `${flip ? 'Which side has more depends on what you count. ' : ''}Of the results that passed the checker, ${who(ways[0][1], ways[0][2])}. Of the accepted answers, ${who(ea, na)}.`;
  $('#two-ways').innerHTML = ways.map(([t, x, y, a, b]) => `<dt>${t}</dt><dd><div class="bar" aria-hidden="true"><span class="${a}" style="flex:${x} 0 0"></span><span class="${b}" style="flex:${y} 0 0"></span></div><div class="nums"><b>Equal ${n(x)}</b><b>Not equal ${n(y)}</b></div></dd>`).join('');
  $('#ways').hidden = $('#two').hidden = d.settled.eqa === undefined;   // an older live.json doesn't tell them apart
  // since the pause: work done since, and work finished before it that OpenGoat only signed off now
  const none = { eq: 0, ne: 0 }, { new: fresh, old, undated } = d.since || { new: none, old: none, undated: none }, gone = undated.eq + undated.ne, all = fresh.eq + fresh.ne + old.eq + old.ne + gone, most = Math.max(fresh.eq + old.eq, fresh.ne + old.ne, 1);
  if (all) {
    // no entry of any kind for three hours or more when we last looked: say so, and don't call it a pause
    const quiet = d.looked - d.last >= 10800;
    if (quiet) $('#state').textContent = 'Quiet again.';
    $('#old').textContent = (quiet ? `When we last looked, ${dayName(d.looked)}, ${hm(d.looked)} PT, its log had been silent since ${one(d.last, d.looked) ? '' : `${dayName(d.last)}, `}${hm(d.last)}. ` : '') + `Of the ${n(all)} tasks the two sides have settled since the pause, ${n(old.eq + old.ne)} were finished before it and only signed off now.`;
    $('#msay').textContent = `OpenGoat's log counts a task when it signs the result off, which can be weeks after the work. Since the pause, ${n(fresh.eq + fresh.ne)} of the two sides' ${n(all)} are new work.${gone ? ` ${n(gone)} more ${gone === 1 ? 'carries' : 'carry'} no date, so ${gone === 1 ? "it isn't" : "they aren't"} in the bars.` : ''}`;
    $('#new-old').innerHTML = [['Equal', fresh.eq, old.eq, 'eq'], ['Not equal', fresh.ne, old.ne, 'neq']].map(([t, x, y, k]) => `<dt>${t}</dt><dd><div class="bar one" aria-hidden="true" style="width:${100 * (x + y) / most}%"><span class="${k}" style="flex:${x} 0 0"></span><span class="${k} hollow" style="flex:${y} 0 0"></span></div><div class="nums plain"><b>new ${n(x)}</b><b>from before the pause ${n(y)}</b></div></dd>`).join('');
    $('#made').hidden = false;
  }
  $('#tru').textContent = `Truth, the program that re-checks known results for both sides, settled ${n(d.settled.truth)} and pulls for neither.`;
  lv.setAttribute('aria-label', `A rope between Equal, with ${n(E)} tasks settled, and Not equal, with ${n(N)}. The knot sits ${Math.abs(N - E) / (N + E) < 0.02 ? 'almost at the middle' : `toward ${E > N ? 'Equal' : 'Not equal'}`}. Below it, one dot per settled task, by time.`);
  new ResizeObserver(() => rope()).observe(liveBox);
  if (document.fonts) document.fonts.ready.then(rope);
}).catch((e) => { $('#lcap').textContent = `Could not load the rope (${e.message}).`; });

// a run of a day or more in which neither side settled anything: the picture leaves it out, and says so
function quiet(d) {
  let run = null; for (const b of d.bars) { if (b.eq + b.ne) { if (run && run.to - run.from >= 86400) break; run = null; } else run = { from: run ? run.from : b.from, to: b.to }; }
  if (!run || run.to - run.from < 86400) return null;
  return { ...run, words: `${pt(run.from, { month: 'short', day: 'numeric' })}, ${hm(run.from).replace(':00', '')} to the end of ${pt(run.to - 1, { month: 'short', day: 'numeric' })}` };
}
function rope() {
  if (!L) return;
  const W = liveBox.clientWidth, H = liveBox.clientHeight, dpr = Math.min(3, devicePixelRatio || 1), c = lx, narrow = W < 600;
  if (lv.width !== Math.round(W * dpr) || lv.height !== Math.round(H * dpr)) { lv.width = Math.round(W * dpr); lv.height = Math.round(H * dpr); }
  c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
  const E = L.settled.eq, N = L.settled.ne, mid = W / 2, pad = narrow ? 14 : 28, yR = narrow ? 118 : 122, th = narrow ? 14 : 18;
  const text = (s, x, y, font, col, al = 'left') => { c.font = font; c.textAlign = al; c.textBaseline = 'alphabetic'; c.fillStyle = col; c.fillText(s, x, y); };
  const big = '"Big Shoulders", "Arial Narrow", system-ui, sans-serif', mono = 'ui-monospace, Menlo, Consolas, monospace', sans = 'system-ui, sans-serif';
  // who pulls, and how many
  const pc = (v) => `${(100 * v / (N + E || 1)).toFixed(1)}%`;
  text(`Equal, ${pc(E)}`, pad, narrow ? 34 : 40, `600 ${narrow ? 15 : 17}px ${sans}`, '#4da3ff'); text(n(E), pad, narrow ? 80 : 92, `800 ${W < 330 ? 40 : narrow ? 46 : 56}px ${big}`, '#4da3ff');
  text(`Not equal, ${pc(N)}`, W - pad, narrow ? 34 : 40, `600 ${narrow ? 15 : 17}px ${sans}`, '#ff5f64', 'right'); text(n(N), W - pad, narrow ? 80 : 92, `800 ${W < 330 ? 40 : narrow ? 46 : 56}px ${big}`, '#ff5f64', 'right');
  text(narrow ? 'settled since' : 'settled', mid, narrow ? 54 : 40, `${narrow ? 13 : 14}px ${sans}`, '#98a59e', 'center'); text(narrow ? dayName(L.first).split(', ')[1] : `since ${dayName(L.first)}`, mid, narrow ? 71 : 60, `${narrow ? 13 : 14}px ${sans}`, '#98a59e', 'center');
  // the rope is a scale: its left end is every settled task Equal's, its right end every one Not equal's, a tick at each tenth
  const x0 = pad, x1 = W - pad, kx = x0 + N / (N + E || 1) * (x1 - x0);
  c.fillStyle = '#b9c3bd'; c.fillRect(x0, yR - 2, x1 - x0, 4);
  for (let k = 0; k <= 10; k++) c.fillRect(x0 + k / 10 * (x1 - x0) - 0.75, yR - (k % 5 ? 6 : 11), 1.5, k % 5 ? 12 : 22);
  text('all Equal', x0, yR + 28, `13px ${sans}`, '#98a59e'); text('all Not equal', x1, yR + 28, `13px ${sans}`, '#98a59e', 'right');
  c.fillRect(mid - 0.75, yR - 36, 1.5, 11); c.fillRect(mid - 0.75, yR + 25, 1.5, 11);   // half each
  const kw = narrow ? 92 : 112, kh = narrow ? 36 : 42; c.fillStyle = '#090c0b'; c.strokeStyle = '#ffb547'; c.lineWidth = 3; c.beginPath(); c.roundRect(kx - kw / 2, yR - kh / 2, kw, kh, kh / 2); c.fill(); c.stroke();
  c.fillStyle = '#ffb547'; c.fillRect(kx - 1.5, yR - 36, 3, 36 - kh / 2); c.fillRect(kx - 1.5, yR + kh / 2, 3, 36 - kh / 2);   // the knot's exact place
  text('P ?= NP', kx, yR + (narrow ? 7 : 8), `800 ${narrow ? 21 : 25}px ${big}`, '#eef1ef', 'center');
  // the dots: one per settled task, packed side by side. A block is as tall as the hours it covers and exactly as wide as its pace, so every dot has the same area
  const many = L.days.length > 1, y0 = yR + 50, y1 = H - 26, gap = narrow ? (many ? 82 : 41) : (many ? 104 : 52), half = W / 2 - gap - (narrow ? 8 : pad), off = quiet(L), cut = off ? 50 : 0, span = L.last - L.first - (off ? off.to - off.from : 0), tall = y1 - y0 - cut,
    Y = (t) => y0 + (off && t <= off.from ? cut + (L.last - t - (off.to - off.from)) / span * tall : off && t < off.to ? (off.to - t) / (off.to - off.from) * cut + (L.last - off.to) / span * tall : (L.last - t) / span * tall);
  const pace = Math.max(...L.bars.flatMap((b) => [b.eq, b.ne].map((v) => v / (b.to - b.from)))), room = half / pace * tall / span, sp = Math.sqrt(room), r = Math.min(2.6, sp * 0.34);
  const key = `${W} ${H} ${dpr}`; if (dots.key !== key) { dots.key = key; dots.width = lv.width; dots.height = lv.height; const g = dots.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); pile(g); }   // drawn once per size: there can be tens of thousands
  c.drawImage(dots, 0, 0, W, H);
  function pile(c) { L.bars.forEach((b, i) => { const top = Y(b.to), h = Y(b.from) - top;
    for (const [v, a, s, col, dim] of [[b.eq, b.eqa, -1, '#4da3ff', ANS.eq], [b.ne, b.nea, 1, '#ff5f64', ANS.ne]]) { if (!v) continue;
      const rows = Math.max(1, Math.round(h / sp)), dy = h / rows, dx = room / dy; c.fillStyle = col; c.beginPath();
      for (let k = 0; k < v; k++) { if (a && k === v - a) { c.fill(); c.fillStyle = dim; c.beginPath(); }   // nearest the time line: results that passed the checker; outside them: accepted answers
        const x = mid + s * (gap + (Math.floor(k / rows) + 0.5) * dx), y = top + (k % rows + 0.5) * dy;
        if (sp < 3) c.rect(x - dx * 0.36, y - dy * 0.36, dx * 0.72, dy * 0.72); else { c.moveTo(x + r, y); c.arc(x, y, r, 0, 7); } }
      c.fill(); } }); }
  // the time line between the two sides: days, and the hours where they fit
  const used = []; const free = (y, h) => used.every(([a, b]) => y + h < a || y > b) && used.push([y, y + h]);
  if (off) { const a = Y(off.to), z = Y(off.from), y = (a + z) / 2; free(a + 2, cut - 4); c.strokeStyle = 'rgba(238,241,239,.45)'; c.lineWidth = 1; c.setLineDash([3, 5]);
    for (const v of [a, z]) { c.beginPath(); c.moveTo(narrow ? 8 : pad, v); c.lineTo(W - (narrow ? 8 : pad), v); c.stroke(); } c.setLineDash([]);
    text(narrow ? `Paused · nothing settled` : `OpenGoat paused · nothing settled, ${off.words}`, mid, narrow ? y - 3 : y + 5, `14px ${sans}`, '#cbd5cf', 'center'); if (narrow) text(off.words, mid, y + 15, `13px ${sans}`, '#98a59e', 'center'); }
  L.days.forEach((d, i) => { const from = i ? L.days[i - 1].to : L.first; if (off && from >= off.from && d.to <= off.to) return; const a = Y(off && from < off.from && d.to > off.from ? off.from : d.to), z = Y(from);
    if (i && !(off && from === off.to)) { c.strokeStyle = 'rgba(238,241,239,.2)'; c.lineWidth = 1; c.beginPath(); c.moveTo(narrow ? 8 : pad, z); c.lineTo(W - (narrow ? 8 : pad), z); c.stroke(); }
    const room2 = z - a > 34, y = room2 ? a + 15 : (a + z) / 2 + 5; if (!free(y - 13, 17)) return;
    text(dayName(d.from).split(', ')[1], mid, y, `600 14px ${sans}`, '#eef1ef', 'center');
    if (many) for (const [v, s, col] of [[d.eq, -1, '#4da3ff'], [d.ne, 1, '#ff5f64']]) text(n(v), mid + s * (narrow ? 30 : 36), y, `600 ${narrow ? 13 : 14}px ${mono}`, col, s < 0 ? 'right' : 'left'); });
  if (L.days.length < 3) for (const b of [...L.bars].reverse()) for (const t of [b.to, b.from]) { const y = Math.min(y1 + 4, Y(t) + (t === L.last ? 33 : 5)); if (free(y - 12, 14)) text(hm(t), mid, y, `13px ${mono}`, '#98a59e', 'center'); }
}
}
