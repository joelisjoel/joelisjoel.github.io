{
const $ = (s) => document.querySelector(s);
const fig = $('#fig'), cv = $('#cv'), ctx = cv.getContext('2d'), card = $('#card');
const COL = { '-1': '#4da3ff', '1': '#ff5f64', '0': '#d6ddd9' };
const CAT = ['field', 'parked', 'endzone', 'stands', 'refuted', 'withdrawn', 'truth'];
const CATW = { field: 'Open, pulling', parked: 'Parked (blocked)', endzone: 'Proved, in service', stands: 'Proved, retired to the stands', refuted: 'Refuted', withdrawn: 'Withdrawn', truth: 'Truth: neutral, supports neither side' };
const STW = ['proved', 'conjecture', 'in work', 'refuted', 'blocked', 'withdrawn'];
const n = (x) => Math.round(x).toLocaleString('en-US');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let D = null, U = [], grid = null, pinned = -1, geo = null;
// the replay (tug_hist.json, written by pipeline/build_tug_history.py and loaded on first use): each unit's moves
// from the split (Dec 7) to the snapshot, in minutes since HI.start. NOW is the minute shown, or null for the snapshot.
let HI = null, HC = null, KEYM = null, H_END = 0, NOW = null, CNT = null, histLoading = null;

async function load() {
  const r = await fetch('tug_v2.json'); if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const rd = r.body.getReader(), parts = []; let got = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; $('#load').textContent = `Loading the record… ${(got / 1e6).toFixed(1)} MB`; }
  return JSON.parse(new TextDecoder().decode(await new Blob(parts).arrayBuffer()));
}
// the Dec 12 record is 4.8 MB, so it loads when its picture is about to come into view
const near = new IntersectionObserver((es) => { if (!es.some((e) => e.isIntersecting)) return; near.disconnect();
  load().then(init).catch((e) => { $('#load').textContent = `Could not load the record (${e.message}).`; }); }, { rootMargin: '300px' });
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
  $('#asof2').textContent = `OpenGoat's record of ${t.toLocaleString('en-US', { timeZone: 'America/Los_Angeles', weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })} PT · ${n(d.counters.lemmas)} lemmas in the whole record`;
  $('#smin').textContent = d.service_min;
  $('#clock').textContent = `${t.toLocaleString('en-US', { timeZone: 'America/Los_Angeles', weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })} PT · the snapshot`;
  const duo = 'linear-gradient(90deg,#4da3ff 50%,#ff5f64 50%)', row = (c, sw) => `<tr><td><span class="sw" style="background:${sw}"></span>${CATW[c]}</td><td class="n">${n(E.count[c])}</td><td class="n">${n(N.count[c])}</td></tr>`;
  $('#key tbody').innerHTML = row('field', duo) + row('parked', 'transparent;box-shadow:inset 0 0 0 1.5px #98a59e') + row('endzone', duo) + row('stands', duo) + row('refuted', '#fff') + row('withdrawn', '#6d7771') +
    `<tr><th>Pull</th><td class="n" style="color:var(--eq)">${n(E.pull)}</td><td class="n" style="color:var(--neq)">${n(N.pull)}</td></tr>` +
    `<tr><td colspan="3"><span class="sw" style="background:var(--tru)"></span>Truth, in the stands below: ${n(T.count.truth)} units. ${n(T.rows.filter((r) => r[1] === 0).length)} checked (pale); the rest still open, doubted or withdrawn (amber)</td></tr>`;
  const top = (s, name, cls) => { const sd = d.sides[s];
    return `<div><h3 style="color:var(--${cls})">${name}: pulling hardest</h3><ol>${sd.top.map((id) => { const r = sd.rows[sd.ids.indexOf(id)];
      return `<li>${esc(d.titles[id] || 'Statement not loaded in this view')} <span>strength ${(r[2] / 1000).toFixed(2)} · <a href="https://opengoat.com/lemma#${esc(id)}" target="_blank" rel="noopener noreferrer" style="color:inherit">${esc(id)}</a></span></li>`; }).join('')}</ol></div>`; };
  $('#tops').innerHTML = top('-1', 'Equal', 'eq') + top('1', 'Not equal', 'neq');
  $('#load').hidden = true;
  const ro = new ResizeObserver(() => draw()); ro.observe(fig);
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
  if (m >= H_END) { setTime(null); clock.textContent = `${when(H_END)} · the snapshot`; }
  else { setTime(m, tr); clock.textContent = when(m); }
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
  if (!D) return;
  if (playing) { stop('Play'); return; }
  try { await loadHist(); } catch (e) { playBtn.textContent = 'Replay unavailable'; clock.textContent = e.message; return; }
  if (+scrub.value >= H_END) head = 0; else head = +scrub.value;
  playing = true; playBtn.textContent = 'Pause'; lastTs = 0;
  if (still.matches) { showAt(head, 0); timer = setTimeout(stepDay, 1200); } else timer = requestAnimationFrame(tick);
});
scrub.addEventListener('input', async () => {
  if (!D) return;
  if (playing) stop('Play');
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
function draw() {
  if (!D) return;
  const W = fig.clientWidth, H = fig.clientHeight, dpr = Math.min(3, devicePixelRatio || 1);
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const narrow = W < 900, pad = narrow ? 8 : 14, fieldEnd = H * 0.77, lab = narrow ? 22 : 34;
  // along: 0 = Equal's far stands, 1 = Not equal's; cross: 0..1 across the field
  const P = (A, c) => [pad + A * (W - 2 * pad), pad + lab + c * (fieldEnd - pad - lab - 6)];
  const along = (s, d) => 0.5 + s * 0.5 * d;
  geo = { W, H };
  ctx.fillStyle = '#0c100e'; ctx.fillRect(0, 0, W, H);
  // zones
  const zone = (s, [d0, d1], fill) => { const [x0, y0] = P(along(s, d0), 0), [x1, y1] = P(along(s, d1), 1); ctx.fillStyle = fill; ctx.fillRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0)); };
  for (const s of [-1, 1]) { zone(s, [0, 0.545], '#141a17'); zone(s, [0.545, 0.805], s < 0 ? '#0f1c2b' : '#2a1416'); zone(s, [0.805, 1], '#0b0f0d'); }
  ctx.fillStyle = '#10150f'; ctx.fillRect(0, fieldEnd + 8, W, H - fieldEnd);
  // centre line
  ctx.strokeStyle = 'rgba(238,241,239,.18)'; ctx.setLineDash([4, 6]); ctx.beginPath(); { const [a, b] = P(0.5, 0), [c, e] = P(0.5, 1); ctx.moveTo(a, b); ctx.lineTo(c, e); } ctx.stroke(); ctx.setLineDash([]);
  // positions
  const grids = seats(W, H, dpr, (Z.stands[1] - Z.stands[0]) / 2 * (W - 2 * pad), P(0, 0.98)[1] - P(0, 0.02)[1], W - 2 * pad, H - fieldEnd - 28);
  const [, top] = P(0, 0.02), [, bot] = P(0, 0.98);
  for (const u of U) if (LIVE.has(u.cat)) { const d = at0(u.cat, u.a, u.v); [u.x] = P(along(u.s, u.p < 1 ? u.d0 + (d - u.d0) * u.p : d), 0); u.y = top + u.c * (bot - top); }
  // the stands: each row is a slice of the record, and its length is how many lemmas of that slice have left play (proved, then refuted, then withdrawn)
  for (const s of [-1, 1]) { const S = grids[s].S, q = grids[s].q, rows = grids[s].rows, len = new Uint16Array(rows), [x0] = P(along(s, Z.stands[0]), 0);
    for (const c of ['stands', 'refuted', 'withdrawn']) for (const u of S) { if (u.cat !== c) continue; const r = Math.floor(u.c * rows); u.q = q; u.y = top + (r + 0.5) * q; u.x = x0 + s * (len[r]++ + 0.5) * q;
      if (u.p < 1) { const [a] = P(along(s, u.d0), 0); u.x = a + (u.x - a) * u.p; } } }
  // Truth: down, then across, in the record's order
  { const { S, q, rows } = grids[0]; for (const u of S) { u.q = q; u.x = pad + (Math.floor(u.k / rows) + 0.5) * q; u.y = fieldEnd + 20 + (u.k % rows + 0.5) * q; } }
  const byK = { '-1': [], '1': [] }; for (const u of U) if (u.s) byK[u.s][u.k] = u;
  // links: each open proposition to what it rests on
  ctx.lineWidth = 0.6;
  for (const u of U) { if (u.cat !== 'field' || !u.deps.length) continue; ctx.strokeStyle = COL[u.s]; ctx.globalAlpha = 0.025 + 0.1 * u.v;
    ctx.beginPath(); for (const dk of u.deps) { const w = byK[u.s][dk]; if (!w || !LIVE.has(w.cat)) continue; ctx.moveTo(u.x, u.y); ctx.lineTo(w.x, w.y); } ctx.stroke(); }
  ctx.globalAlpha = 1;
  // dots, faint first
  const order = ['truth', 'withdrawn', 'stands', 'refuted', 'endzone', 'parked', 'field']; // 'unborn' isn't drawn
  for (const c of order) for (const u of U) { if (u.cat !== c) continue; dot(u); }
  // the rope and the knot
  const E = D.sides['-1'], N = D.sides['1'];
  const pullOf = (s) => NOW === null ? D.sides[s].pull : pullAt(s, NOW), cnt = (s, c) => NOW === null ? D.sides[s].count[c] : CNT[s][c];
  const lean = (pullOf('1') - pullOf('-1')) / (pullOf('1') + pullOf('-1') || 1);
  const [r0x, r0y] = P(along(-1, 0.545), 0.5), [r1x, r1y] = P(along(1, 0.545), 0.5), [kx, ky] = P(0.5 + lean * 0.2725, 0.5);   // the rope's ends are 0.2725 from the middle, so the knot sits at each side's share of the pull
  ctx.strokeStyle = 'rgba(255,181,71,.75)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(r0x, r0y); ctx.lineTo(r1x, r1y); ctx.stroke();
  ctx.fillStyle = '#090c0b'; ctx.strokeStyle = '#ffb547'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(kx - 38, ky - 14, 76, 28, 14); ctx.fill(); ctx.stroke();
  label('P ?= NP', kx, ky + 1, '800 17px "Big Shoulders", "Big Shoulders Display", sans-serif', '#eef1ef', 'center');
  if (!narrow) label('leans by pull, not proof', kx, ky + 26, '12px ui-monospace, monospace', '#98a59e', 'center');
  // zone labels
  const zl = (s, d, top, sub, colr) => { const [x, y] = P(along(s, d), 0);
    if (narrow) { label(`${top} · ${sub}`, x, pad + lab + 6, '600 11px ui-monospace, monospace', colr, 'right', true); return; }
    ctx.font = '600 12px ui-monospace, monospace'; const half = Math.max(ctx.measureText(top).width, ctx.measureText(sub).width) / 2 + 4, cx = Math.max(half, Math.min(W - half, x));
    label(top, cx, 12, '600 12px ui-monospace, monospace', colr, 'center'); label(sub, cx, 27, '12px ui-monospace, monospace', colr, 'center'); };
  const names = { '-1': 'EQUAL', '1': 'NOT EQUAL' };
  for (const s of [-1, 1]) { const nm = names[s], colr = COL[s], f = cnt(s, 'field'), ez = cnt(s, 'endzone'), st = cnt(s, 'stands'), pl = pullOf(String(s));
    zl(s, 0.28, narrow ? 'FIELD' : `${nm} · FIELD`, `${n(f)} open`, colr);
    zl(s, 0.675, 'END ZONE', narrow ? n(ez) : `${n(ez)} in service`, colr);
    zl(s, 0.905, 'STANDS', narrow ? n(st) : `${n(st)} retired`, 'rgba(238,241,239,.62)');
    if (narrow) { const [tx] = P(along(s, 0.5), 0); label(`${nm} · pull ${n(pl)}`, tx, pad + 7, '600 11px ui-monospace, monospace', colr, 'center'); }
    else { const [px, py] = P(along(s, 0.5), 0.5); label(`pull ${n(pl)}`, px, py - 10, '600 13px ui-monospace, monospace', colr, 'center'); } }
  const tr = cnt('0', 'truth');
  label(narrow ? `TRUTH · ${n(tr)} · SUPPORTS NEITHER SIDE` : `TRUTH · IN THE STANDS BELOW · ${n(tr)} RE-CHECKED RESULTS, SUPPORTING NEITHER SIDE`, W / 2, fieldEnd + 10, '600 12px ui-monospace, monospace', 'rgba(214,221,217,.8)', 'center');
  // hit grid
  grid = new Map(); for (let i = 0; i < U.length; i++) { const u = U[i]; if (u.cat === 'unborn') continue; const key = `${Math.floor(u.x / 12)},${Math.floor(u.y / 12)}`; (grid.get(key) || grid.set(key, []).get(key)).push(i); }
  if (pinned >= 0) ring(U[pinned]);
}
function dot(u) {
  const c = COL[u.s];
  const sq = (col, al) => { ctx.globalAlpha = al; ctx.fillStyle = col; const R = Math.min(3, devicePixelRatio || 1), z = Math.max(1, Math.round(u.q * R * 0.72)) / R; ctx.fillRect(Math.round((u.x - z / 2) * R) / R, Math.round((u.y - z / 2) * R) / R, z, z); };
  if (u.cat === 'truth') sq(u.st === 0 ? '#d6ddd9' : '#ffb547', u.st === 0 ? 0.42 : 1);
  else if (u.cat === 'withdrawn') sq('#98a59e', 0.4);
  else if (u.cat === 'stands') sq(c, 0.75);
  else if (u.cat === 'refuted') sq('#ffffff', 0.95);
  else if (u.cat === 'endzone') { const q = Math.min(1, u.v / 0.6); ctx.globalAlpha = 0.25 + 0.6 * q; ctx.fillStyle = c; ctx.beginPath(); ctx.arc(u.x, u.y, 0.9 + 1.2 * q, 0, 7); ctx.fill(); }
  else if (u.cat === 'parked') { ctx.globalAlpha = 0.45; ctx.strokeStyle = c; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(u.x, u.y, 2, 0, 7); ctx.stroke(); }
  else { const h = u.v; if (h > 0.35) { ctx.globalAlpha = 0.12 + 0.25 * h; ctx.fillStyle = c; ctx.beginPath(); ctx.arc(u.x, u.y, 4 + 9 * h, 0, 7); ctx.fill(); }
    ctx.globalAlpha = 0.55 + 0.45 * h; ctx.fillStyle = h > 0.5 ? '#ffffff' : c; ctx.beginPath(); ctx.arc(u.x, u.y, 1.4 + 3.6 * h, 0, 7); ctx.fill(); }
  ctx.globalAlpha = 1;
}
function label(t, x, y, font, colr, align, vertical) {
  ctx.save(); ctx.font = font; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(9,12,11,.85)'; ctx.fillStyle = colr;
  if (vertical) { ctx.translate(x, y); ctx.rotate(-Math.PI / 2); ctx.strokeText(t, 0, 0); ctx.fillText(t, 0, 0); } else { ctx.strokeText(t, x, y); ctx.fillText(t, x, y); }
  ctx.restore();
}
function ring(u) { ctx.strokeStyle = '#ffb547'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(u.x, u.y, 8, 0, 7); ctx.stroke(); }
function pick(x, y) {
  if (!grid) return -1; let best = -1, bd = 100; const gx = Math.floor(x / 12), gy = Math.floor(y / 12);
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
cv.addEventListener('pointermove', (e) => { if (pinned >= 0 || e.pointerType !== 'mouse') return; const [x, y] = at(e); show(pick(x, y), x, y); });
cv.addEventListener('pointerleave', () => { if (pinned < 0) card.hidden = true; });
cv.addEventListener('click', (e) => { const [x, y] = at(e), i = pick(x, y); pinned = i === pinned ? -1 : i; draw(); show(pinned, x, y); });

// ---- the live rope: live.json, written by pipeline/build_tug_live.py from our own readings of OpenGoat's totals ----
const lv = $('#lv'), lx = lv.getContext('2d'), liveBox = $('#live');
let L = null; const dots = document.createElement('canvas');
const pt = (s, o) => new Date(s * 1000).toLocaleString('en-US', { timeZone: 'America/Los_Angeles', ...o });
const hm = (s) => pt(s, { hour: 'numeric', minute: '2-digit' }).replace(/\s/g, '').toLowerCase();
const longDay = (s) => pt(s, { month: 'long', day: 'numeric' });
const dayName = (s) => pt(s, { weekday: 'short', month: 'short', day: 'numeric' });
fetch('live.json').then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); }).then((d) => {
  L = d; const E = d.settled.eq, N = d.settled.ne, B = d.busiest, S = d.sample, one = (a, b) => longDay(a) === longDay(b);
  $('#find').innerHTML = `Two teams of AI agents, one trying to prove P = NP and the other P ≠ NP. Since ${esc(longDay(d.first))}, <b class="eq">Equal</b> has settled ${n(E)} tasks and <b class="neq">Not equal</b> ${n(N)}. ${Math.abs(N - E) / (N + E || 1) < 0.02 ? 'That is almost level, so the knot sits close to the middle.' : 'The rope leans toward the side that has settled more.'}`;
  $('#asof').textContent = `, ${dayName(d.first)}, ${hm(d.first)} to ${one(d.first, d.last) ? '' : `${dayName(d.last)}, `}${hm(d.last)} PT`;
  $('#lcap').textContent = `The knot sits at each side's share of the settled tasks: in the middle, it's half each. Below, each dot is one settled task, packed side by side, newest at the top. A block covers the hours between two of our readings, so the wider it is, the faster tasks were settled.${L.days.length > 1 ? ' A line across marks the last reading of each day, Pacific time, and the numbers are the tasks settled since the line below it.' : ''}${B.n > (E + N) / 2 ? ` Most came in one block: ${n(B.n)} of the ${n(E + N)}, from ${hm(B.from)} to ${one(B.from, B.to) ? '' : `${longDay(B.to)}, `}${hm(B.to)} PT${one(B.from, B.to) ? ` on ${longDay(B.to)}` : ''}.` : ''}`;
  $('#smp').textContent = `Of ${n(S.settled)} we sampled on December 27, ${n(S.checked_proofs)} are proofs that passed the Lean checker and ${n(S.accepted_answers)} are answers that OpenGoat's own reviewers accepted.`;
  $('#tru').textContent = `Truth, the program that re-checks known results for both sides, settled ${n(d.settled.truth)} and pulls for neither.`;
  $('#src').href = d.source;
  lv.setAttribute('aria-label', `A rope between Equal, with ${n(E)} tasks settled, and Not equal, with ${n(N)}. The knot sits ${Math.abs(N - E) / (N + E) < 0.02 ? 'almost at the middle' : `toward ${E > N ? 'Equal' : 'Not equal'}`}. Below it, one dot per settled task, by time.`);
  new ResizeObserver(() => rope()).observe(liveBox);
  if (document.fonts) document.fonts.ready.then(rope);
}).catch((e) => { $('#lcap').textContent = `Could not load the live totals (${e.message}).`; });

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
  text(`Equal, ${pc(E)}`, pad, narrow ? 34 : 40, `600 ${narrow ? 15 : 17}px ${sans}`, '#4da3ff'); text(n(E), pad, narrow ? 80 : 92, `800 ${narrow ? 46 : 56}px ${big}`, '#4da3ff');
  text(`Not equal, ${pc(N)}`, W - pad, narrow ? 34 : 40, `600 ${narrow ? 15 : 17}px ${sans}`, '#ff5f64', 'right'); text(n(N), W - pad, narrow ? 80 : 92, `800 ${narrow ? 46 : 56}px ${big}`, '#ff5f64', 'right');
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
  const many = L.days.length > 1, y0 = yR + 50, y1 = H - 26, gap = narrow ? (many ? 82 : 41) : (many ? 104 : 52), half = W / 2 - gap - (narrow ? 8 : pad), span = L.last - L.first, Y = (t) => y0 + (L.last - t) / span * (y1 - y0);
  const pace = Math.max(...L.bars.flatMap((b) => [b.eq, b.ne].map((v) => v / (b.to - b.from)))), room = half / pace * (y1 - y0) / span, sp = Math.sqrt(room), r = Math.min(2.6, sp * 0.34);
  const key = `${W} ${H} ${dpr}`; if (dots.key !== key) { dots.key = key; dots.width = lv.width; dots.height = lv.height; const g = dots.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); pile(g); }   // drawn once per size: there can be tens of thousands
  c.drawImage(dots, 0, 0, W, H);
  function pile(c) { L.bars.forEach((b, i) => { const top = Y(b.to), h = Y(b.from) - top;
    for (const [v, s, col] of [[b.eq, -1, '#4da3ff'], [b.ne, 1, '#ff5f64']]) { if (!v) continue;
      const rows = Math.max(1, Math.round(h / sp)), dy = h / rows, dx = room / dy; c.fillStyle = col; c.beginPath();
      for (let k = 0; k < v; k++) { const x = mid + s * (gap + (Math.floor(k / rows) + 0.5) * dx), y = top + (k % rows + 0.5) * dy;
        if (sp < 3) c.rect(x - dx * 0.36, y - dy * 0.36, dx * 0.72, dy * 0.72); else { c.moveTo(x + r, y); c.arc(x, y, r, 0, 7); } }
      c.fill(); } }); }
  // the time line between the two sides: days, and our readings where they fit
  const used = []; const free = (y, h) => used.every(([a, b]) => y + h < a || y > b) && used.push([y, y + h]);
  L.days.forEach((d, i) => { const from = i ? L.days[i - 1].to : L.first, a = Y(d.to), z = Y(from);
    if (i) { c.strokeStyle = 'rgba(238,241,239,.2)'; c.lineWidth = 1; c.beginPath(); c.moveTo(narrow ? 8 : pad, z); c.lineTo(W - (narrow ? 8 : pad), z); c.stroke(); }
    const room2 = z - a > 34, y = room2 ? a + 15 : (a + z) / 2 + 5; if (!free(y - 13, 17)) return;
    text(dayName(d.to).split(', ')[narrow ? 1 : 1], mid, y, `600 14px ${sans}`, '#eef1ef', 'center');
    if (many) for (const [v, s, col] of [[d.eq, -1, '#4da3ff'], [d.ne, 1, '#ff5f64']]) text(n(v), mid + s * (narrow ? 30 : 36), y, `600 ${narrow ? 13 : 14}px ${mono}`, col, s < 0 ? 'right' : 'left'); });
  if (L.days.length < 3) for (const b of [...L.bars].reverse()) for (const t of [b.to, b.from]) { const y = Math.min(y1 + 4, Y(t) + (t === L.last ? 33 : 5)); if (free(y - 12, 14)) text(hm(t), mid, y, `13px ${mono}`, '#98a59e', 'center'); }
}
}
