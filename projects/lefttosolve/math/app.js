/* Left to Solve on the tree of math (joelisjoel.org/projects/lefttosolve/math/). Exported from the studio's
   research/topical-tree by to_site.py: change it there, not here.
   Base: the foundations tree (research/foundations-tree): 60 ideas from grade school to college, each pinned to
   Mathlib, branching by what each one depends on (../branches.py).
   Crown: every Left to Solve problem by its primary field, on feathers of up to 400. One hair is one problem.
   Colour code (Joel, Dec 24 and 27): light blue = known foundations, gold = open, green = closed. A feather is green from its
   base as far as its problems are closed, then gold to the tip (Joel, Dec 27).
   Style: viz/20261226a (viz-kit.css and viewlink.js, pinned copies next to this file), and Visual's direction in
   Saga style/reviews/2026-12-27-lts-tree-direction.md. Data: data.js, from ../build.py.
   Addresses: #view=<whole|open|roots>[&sel=<idea id|b-<topic>|f-<field>|p-<problem id>>][&at=x,y,zoom&v=2][&labels=8|all] */
import { readView, keepAddress, followAddress, viewsMenu, sharePanel, linkButton } from './viewlink.js?v=20261227e';

const D = window.TOPICAL;
const $ = (id) => document.getElementById(id);
const fmt = (n) => Number(n).toLocaleString('en-US');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pct = (a, b) => (b && a ? (100 * a / b).toFixed(a / b < 0.1 ? 1 : 0) : '0');
const slug = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const clip = (t, m) => (t.length <= m ? t : t.slice(0, m - 1).replace(/\s+\S*$/, '').replace(/[\s,;:(—–-]+$/, '') + '…');   // cut at a word
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const css = getComputedStyle(document.documentElement);
const v = (name) => css.getPropertyValue(name).trim();
const KNOWN = v('--known'), GOLD = v('--gold'), GREEN = v('--green'), TWIG = v('--twig'), RIM = v('--rim');
const mix = (p, q, u) => '#' + [1, 3, 5].map((i) => { const a = parseInt(p.slice(i, i + 2), 16), b = parseInt(q.slice(i, i + 2), 16); return Math.round(a + (b - a) * u).toString(16).padStart(2, '0'); }).join('');
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
const UNF_A = 0.62;  // dim gold, for no Lean statement yet
const BG = '#000103', FG = '#eef0ff', MUTED = '#a3a9c6', DIM = 'rgba(238,240,255,0.5)', SELC = '#ffffff';
const SANS = v('--vz-sans') || 'system-ui, sans-serif';

// ---------------------------------------------------------------- data ------
const BNAME = Object.fromEntries(D.branches_found.map((b) => [b.id, b.name])); BNAME.none = 'No field yet';
const LNAME = Object.fromEntries(D.levels.map((l) => [l.id, l.name]));
const SHORT_B = { logic: 'Logic & sets', disc: 'Combinatorics', num: 'Number theory', alg: 'Algebra', geo: 'Geometry', ana: 'Analysis', prob: 'Probability', none: 'No field yet' };
const C = new Map(D.concepts.map((c) => [c.id, c]));
const kids = new Map(D.concepts.map((c) => [c.id, []])), grows = new Map(D.concepts.map((c) => [c.id, []]));
for (const c of D.concepts) { for (const p of c.parents) kids.get(p).push(c.id); if (c.main) grows.get(c.main).push(c.id); }
const T = D.total;
const FIELDS = D.fields.map((f, i) => ({ ...f, i, sid: 'f-' + slug(f.field) }));
const FBY = new Map(FIELDS.map((f) => [f.sid, f]));
const BR = D.branches.map((b) => ({ ...b, sid: 'b-' + b.id, fs: FIELDS.filter((f) => f.branch === b.id) }));
const BBY = new Map(BR.map((b) => [b.sid, b]));
const P = D.problems, PBY = new Map(P.id.map((id, k) => [id, k])), NP = P.id.length;
const MANY = D.meta.feather;                  // the most problems one feather holds

// ---------------------------------------------------------------- layout ----
// The crown stands on a true circle, RB from the centre, at every screen size. Inside it the ideas branch from a root
// below the centre: they are placed in a disc by angle and by how many ideas deep they are, and a Moebius map moves the
// disc's centre down to the root. It keeps circles circular, so branches still meet the crown squarely.
const deg = Math.PI / 180, SWEEP = 248, RB = 7, LF = 4.5, RX = RB + LF, LOW = 0.55, DROOP = 0.005, ROW = LF / (MANY / 2), GROUND = -RB - 0.6;
const GAP_FIELD = 0.12, GAP_TOPIC = 1.1;       // gaps in the crown, in feathers
const droop = (a) => -DROOP * Math.sin(a - Math.PI / 2);                    // feathers hang a little, away from the top
const F = []; { let at = 0; for (const [f, m] of D.feathers) { F.push({ i: F.length, f: FIELDS[f], at, m }); at += m; } }
{
  let tot = 0;
  F.forEach((g, i) => { g.w = 0.3 + 0.7 * g.m / MANY; g.gap = !i || F[i - 1].f === g.f ? 0 : F[i - 1].f.branch === g.f.branch ? GAP_FIELD : GAP_TOPIC; tot += g.w + g.gap; });
  const per = SWEEP / tot; let cur = 90 + SWEEP / 2;
  for (const g of F) { cur -= g.gap * per; g.a0 = cur * deg; cur -= g.w * per; g.a1 = cur * deg; g.a = (g.a0 + g.a1) / 2; g.half = (g.a0 - g.a1) / 2; g.bend = droop(g.a); (g.f.fe ??= []).push(g); }
  for (const f of FIELDS) { f.a0 = f.fe[0].a0; f.a1 = f.fe[f.fe.length - 1].a1; }
  for (const b of BR) { b.a0 = b.fs[0].a0; b.a1 = b.fs[b.fs.length - 1].a1; }
}
const crownAt = (a, al) => { const t = a - droop(a) * al * al, r = RB + 0.04 + al; return [r * Math.cos(t), r * Math.sin(t)]; };
const disc = (rho, phi) => {                    // the map: 0 goes to the root, the rim to the rim
  const x = rho * Math.cos(phi), y = rho * Math.sin(phi), ni = y - LOW, dr = 1 - LOW * y, di = LOW * x, d = dr * dr + di * di;
  return [RB * (x * dr + ni * di) / d, RB * (ni * dr - x * di) / d];
};
const rimPhi = (th) => {                        // the angle at the root of the branch that meets the rim at angle th
  const x = Math.cos(th), ni = Math.sin(th) + LOW, dr = 1 + LOW * Math.sin(th), di = -LOW * x, p = Math.atan2(ni * dr - x * di, x * dr + ni * di);
  return p < -Math.PI / 2 ? p + 2 * Math.PI : p;
};
const rhoOf = (t) => { const y = -LOW + t * (1 + LOW); return (y + LOW) / (1 + LOW * y); };   // even steps up the middle
const at0 = (p) => disc(rhoOf(p.t), p.p);
F.forEach((g) => { g.phi = rimPhi(g.a); });
const POS = {};                                 // idea id → { t: how far out, 0 to 1; p: angle at the root }
{
  // Tips first: a tip stands near its own feathers, or in order between its neighbours, with room to breathe.
  const tips = [], own = {}, DEEP = Math.max(...D.concepts.map((c) => c.step));
  for (const c of D.concepts) {                 // concepts come in drawing order; its own fields come after its branches
    const fe = FIELDS.filter((f) => f.grows_from === c.id).flatMap((f) => f.fe);
    if (!grows.get(c.id).length || fe.length) tips.push({ id: c.id, fe, w: 0.9 + 0.13 * Math.sqrt(fe.length) });
  }
  const order = []; (function walk(id) { grows.get(id).forEach(walk); const q = tips.find((x) => x.id === id); if (q) order.push(q); })('logic');
  const p0 = rimPhi(F[0].a0), p1 = rimPhi(F.filter((g) => g.f.grows_from).pop().a1), tw = order.reduce((s, q) => s + q.w, 0);
  let cur = p0;
  for (const q of order) { const w = q.w / tw * (p0 - p1), mid = cur - w / 2; cur -= w; own[q.id] = q.fe.length ? 0.22 * mid + 0.78 * q.fe.reduce((s, g) => s + g.phi, 0) / q.fe.length : mid; }
  for (let it = 0; it < 400; it++) for (let i = 1; i < order.length; i++) { const e = (0.05 - own[order[i - 1].id] + own[order[i].id]) / 2; if (e > 0) { own[order[i - 1].id] += e; own[order[i].id] -= e; } }
  const ang = {};
  (function up(id) { const ks = grows.get(id); ks.forEach(up); const xs = ks.map((k) => ang[k]); if (id in own) xs.push(own[id]); ang[id] = xs.reduce((s, x) => s + x, 0) / xs.length; })('logic');
  for (const c of D.concepts) POS[c.id] = { t: 0.84 * c.step / DEEP, p: c.id === 'logic' ? Math.PI / 2 : ang[c.id] };
}
const posC = (c) => at0(POS[c.id]);
const thick = (id) => 0.055 * Math.sqrt(1 + C.get(id).rests);    // the more ideas rest on it, the thicker the branch

// a branch: leaves its parent the way the parent was growing, arrives pointing outward
function dirAt(p) { const a = at0({ t: Math.max(0, p.t - 0.01), p: p.p }), b = at0({ t: Math.min(1, p.t + 0.01), p: p.p }), d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; }
function strip(p0, p1, w0, w1, m = 26) {
  const a = at0(p0), b = at0(p1), dd = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ch = [(b[0] - a[0]) / dd, (b[1] - a[1]) / dd];
  const o = p0.t === 0 ? [0, 1] : dirAt(p0), e = dirAt(p1), pts = [], l = [], r = [];
  const c0 = [0, 1].map((q) => a[q] + (o[q] * 0.55 + ch[q] * 0.45) * dd * 0.42), c1 = [0, 1].map((q) => b[q] - (e[q] * 0.6 + ch[q] * 0.4) * dd * 0.36);
  for (let k = 0; k <= m; k++) { const u = k / m, w = 1 - u; pts.push([0, 1].map((q) => w * w * w * a[q] + 3 * w * w * u * c0[q] + 3 * w * u * u * c1[q] + u * u * u * b[q])); }
  for (let k = 0; k <= m; k++) {
    const s = pts[Math.max(0, k - 1)], t = pts[Math.min(m, k + 1)], dx = t[0] - s[0], dy = t[1] - s[1], d = Math.hypot(dx, dy) || 1, w = (w0 + (w1 - w0) * Math.pow(k / m, 0.7)) / 2;
    l.push([pts[k][0] - dy / d * w, pts[k][1] + dx / d * w]); r.push([pts[k][0] + dy / d * w, pts[k][1] - dx / d * w]);
  }
  return { l, r };
}
function outline(s, p = new Path2D()) { s.l.forEach((q, i) => (i ? p.lineTo(...q) : p.moveTo(...q))); for (let i = s.r.length - 1; i >= 0; i--) p.lineTo(...s.r[i]); p.closePath(); return p; }
function grain(s, w) {                          // fine lines along a branch, more on a thicker one
  const p = new Path2D(), m = Math.min(7, Math.floor(w / 0.075));
  for (let q = 1; q <= m; q++) s.l.forEach((a, k) => { const b = s.r[k], u = q / (m + 1), x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u; k ? p.lineTo(x, y) : p.moveTo(x, y); });
  return p;
}
const LIMBS = [...D.concepts].sort((a, b) => a.rests - b.rests).map((c) => {
  const w = thick(c.id), knot = new Path2D(); knot.arc(...posC(c), w / 2, 0, 7);
  let s;
  if (c.main) s = strip(POS[c.main], POS[c.id], Math.min(thick(c.main) * 0.94, w * 1.3), w);
  else {                                        // the trunk, from the root down to the ground
    const y0 = posC(c)[1], ys = Array.from({ length: 25 }, (_, k) => GROUND + (y0 - GROUND) * k / 24);
    const half = (y) => { const u = (y0 - y) / (y0 - GROUND); return w / 2 * (1 + 0.15 * u + 2.1 * u ** 5); };
    s = { l: ys.map((y) => [-half(y), y]), r: ys.map((y) => [half(y), y]) };
  }
  return { id: c.id, w, path: outline(s), grain: grain(s, w), knot };
});
const THREADS = [];                             // an idea's other dependencies
for (const c of D.concepts) for (const q of c.parents) if (q !== c.main) {
  const a = POS[q], b = POS[c.id], p = new Path2D();
  for (let k = 0; k <= 24; k++) { const u = k / 24, e = u * u * (3 - 2 * u), xy = disc(rhoOf(a.t + (b.t - a.t) * u), a.p + (b.p - a.p) * e); k ? p.lineTo(...xy) : p.moveTo(...xy); }
  THREADS.push({ from: q, to: c.id, p });
}
for (const f of FIELDS) {                       // twigs: from the idea a field grows from, splitting until each reaches a feather
  f.twigs = new Path2D(); f.lines = new Path2D();
  if (!f.grows_from) {                          // no field yet: a shoot from the ground
    for (const g of f.fe) { const b = crownAt(g.a, 0); f.lines.moveTo(0.12, GROUND + 0.35); f.lines.bezierCurveTo(0.7, -RB * 0.72, b[0] * 0.62, b[1] * 0.78, ...b); }
    continue;
  }
  const wide = (m) => 0.022 * Math.sqrt(m) + 0.012;
  (function split(lo, hi, p0, w) {
    const m = hi - lo;
    if (m === 1) { outline(strip(p0, { t: 1, p: f.fe[lo].phi }, w, 0.025, 18), f.twigs); return; }
    const mean = f.fe.slice(lo, hi).reduce((s, g) => s + g.phi, 0) / m, mid = { t: p0.t + (1 - p0.t) * (m > 9 ? 0.34 : m > 3 ? 0.5 : 0.45), p: p0.p + (mean - p0.p) * 0.85 }, ways = Math.min(m, 3);
    outline(strip(p0, mid, w, wide(m), 18), f.twigs);
    for (let q = 0; q < ways; q++) split(lo + Math.round(q * m / ways), lo + Math.round((q + 1) * m / ways), mid, wide(m));
  })(0, f.fe.length, POS[f.grows_from], wide(f.fe.length));
}

// the feathers: a spine, and one hair for each problem, on alternate sides
const BREEZE = 5 * deg;                          // every hair leans the same way a little
const jitter = (id) => { let h = 2166136261; for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15; return [0, 10, 20].map((q) => ((h >>> q) & 1023) / 511.5 - 1); };   // small, and always the same for one problem
const HAIR = new Float32Array(NP * 6), FE = new Uint16Array(NP);   // each hair's start, control and end
const isClosed = (k) => P.s[k] >= 2, share = (k) => (isClosed(k) ? 1 : P.k[k] ? P.c[k] / P.k[k] : 0);   // how much of a hair is green
for (const g of F) {
  const size = Math.min(0.55, (RB + LF / 2) * g.half * 1.7);
  g.green = 0; while (g.green < g.m && isClosed(g.at + g.green)) g.green++;
  g.len = g.m / 2 * ROW;
  g.spine = (al) => { const a = g.a - g.bend * al * al, r = RB + 0.04 + al; return [r * Math.cos(a), r * Math.sin(a), a - 2 * g.bend * al * r]; };
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let q = 0; q < g.m; q++) {
    const k = g.at + q, side = q % 2 ? 1 : -1, work = Math.min(1.25, Math.log(1 + P.k[k]) / Math.log(101));   // more reductions and steps, a longer hair
    const [j1, j2, j3] = jitter(P.id[k]), al = Math.max(0, (q / 2 + 0.3 * j1) * ROW), shut = 1 - 0.7 * Math.max(0, Math.min(1, 1 - (g.len - al) / 0.4));   // near the tip hairs close along the spine
    const len = size * (0.8 + 2.6 * work) * (1 + 0.04 * j2), a0 = 52 * deg * shut, a1 = ((isClosed(k) ? 32 : 32 - 17 * Math.min(1, work)) + 4 * j3) * deg * shut, [x, y, an] = g.spine(al), ca = Math.cos(an), sa = Math.sin(an);
    const u0 = 0.45 * len * Math.cos(a0), v0 = side * 0.36 * size * Math.sin(a0), a2 = side * a1 + BREEZE, u1 = len * Math.cos(a2), v1 = len * Math.sin(a2);
    const h = [x, y, x + u0 * ca - v0 * sa, y + u0 * sa + v0 * ca, x + u1 * ca - v1 * sa, y + u1 * sa + v1 * ca];
    HAIR.set(h, k * 6); FE[k] = g.i;
    x0 = Math.min(x0, x, h[4]); x1 = Math.max(x1, x, h[4]); y0 = Math.min(y0, y, h[5]); y1 = Math.max(y1, y, h[5]);
  }
  g.box = [x0, y0, x1, y1];
}
const onHair = (k, t) => { const i = k * 6, w = 1 - t; return [w * w * HAIR[i] + 2 * w * t * HAIR[i + 2] + t * t * HAIR[i + 4], w * w * HAIR[i + 1] + 2 * w * t * HAIR[i + 3] + t * t * HAIR[i + 5]]; };
function piece(p, k, t0, t1) {                  // the part of a hair from t0 to t1
  if (t1 - t0 < 1e-3) return;
  const i = k * 6, a = 1 - t0, b = 1 - t1, mix = (q) => a * b * HAIR[i + q] + (a * t1 + t0 * b) * HAIR[i + 2 + q] + t0 * t1 * HAIR[i + 4 + q];
  p.moveTo(...onHair(k, t0)); p.quadraticCurveTo(mix(0), mix(1), ...onHair(k, t1));
}
const PART = [0, 0.5, 0.86, 1], FADE = [1, 0.78, 0.34];   // each hair is strongest near the spine and fades out at its tip
for (const g of F) {
  g.hair = { g: PART.slice(1).map(() => new Path2D()), o: PART.slice(1).map(() => new Path2D()), u: PART.slice(1).map(() => new Path2D()) }; g.sg = new Path2D(); g.so = new Path2D();
  const spine = (p, a, b) => { for (let q = 0; q <= 14; q++) { const [x, y] = g.spine(a + (b - a) * q / 14); q ? p.lineTo(x, y) : p.moveTo(x, y); } };
  spine(g.sg, 0, g.green / 2 * ROW); if (g.green < g.m) spine(g.so, g.green / 2 * ROW, g.len);
  for (let k = g.at; k < g.at + g.m; k++) for (let q = 0; q < 3; q++) {
    const s = share(k), lo = PART[q], hi = PART[q + 1];
    if (s > lo) piece(g.hair.g[q], k, lo, Math.min(s, hi));
    if (s < hi) piece(g.hair[P.s[k] ? 'o' : 'u'][q], k, Math.max(s, lo), hi);
  }
}

// ---------------------------------------------------------------- camera ----
const cv = $('cv'), mainCtx = cv.getContext('2d');
let ctx = mainCtx;                               // drawing helpers use ctx; the tree's bitmap swaps it
const treeCv = document.createElement('canvas'), treeCtx = treeCv.getContext('2d');
let cache = null, busyUntil = 0, idleT = 0;       // the tree as a bitmap, for smooth pans and zooms
let W = 0, H = 0, DPR = 1;
const cam = { x: 0, y: 0, s: 40 };               // one scale for x and y: a circle stays a circle
const sx = (x) => W / 2 + (x - cam.x) * cam.s, sy = (y) => H / 2 - (y - cam.y) * cam.s;
const wx = (X) => cam.x + (X - W / 2) / cam.s, wy = (Y) => cam.y - (Y - H / 2) / cam.s;
const WORLD = () => { const m = W >= 760 ? 1.5 : 0.4; return [-RX - m, GROUND - 0.7, RX + m, RX + (W >= 760 ? 1 : 2.6)]; };
const ROOTS = () => [-RB - 0.3, GROUND - 0.7, RB + 0.3, RB + 0.3];
const COMPACT = matchMedia('(max-width: 760px), (max-width: 980px) and (orientation: portrait), (max-height: 520px)');   // same rule as the page's CSS: the panel is folded
let beside = true, small = false;                // the tree stands beside the panel, or below it; a small tree has shorter names
function freeRect(withPop = true) {              // where the tree goes: beside or below the panel, whichever shows it larger
  const h = $('hud').getBoundingClientRect(), p = !$('pop').hidden && withPop ? $('pop').getBoundingClientRect() : null, side = p && p.width < W * 0.6;
  const bar = $('controls').querySelector('.vz-row').getBoundingClientRect().top - 10, r = (side ? p.left : W) - 12, b = p && !side ? p.top - 10 : bar;
  const next = [h.right + 12, 12, r, Math.max(120, b)], under = [8, h.bottom + 8, r + 4, Math.max(h.bottom + 120, b)];
  const size = (q) => Math.min((q[2] - q[0]) / (2 * RX), (q[3] - q[1]) / (RX - GROUND));
  beside = size(next) > size(under); return beside ? next : under;
}
function fitBox(b, rect = freeRect()) {
  const [l, tp, r, bt] = rect;
  const s = Math.min((r - l) / (b[2] - b[0]), (bt - tp) / (b[3] - b[1]));
  const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
  return { x: cx - ((l + r) / 2 - W / 2) / s, y: cy + ((tp + bt) / 2 - H / 2) / s, s };
}
const home = () => fitBox(WORLD(), freeRect(false));
let fly = null, raf = 0, grow = 1, growT0 = 0;    // grow: the opening, when the tree comes up from its root
const ease = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
function flyTo(to, ms = 900) {
  if (reduceMotion || ms === 0) { Object.assign(cam, to); fly = null; draw(); return; }
  fly = { from: { ...cam }, to, t0: performance.now(), ms }; frame();
}
function frame() { if (!raf) raf = requestAnimationFrame(tick); }
function tick(now) {
  raf = 0;
  if (fly) {
    const u = Math.min(1, (now - fly.t0) / fly.ms), e = ease(u);
    const ls = Math.log(fly.from.s) + (Math.log(fly.to.s) - Math.log(fly.from.s)) * e;
    cam.x = fly.from.x + (fly.to.x - fly.from.x) * e; cam.y = fly.from.y + (fly.to.y - fly.from.y) * e; cam.s = Math.exp(ls);
    if (u >= 1) fly = null;
  }
  if (grow < 1) grow = Math.min(1, (now - growT0) / 1500);
  draw();
  if (fly || grow < 1) frame(); else sync();
}

// ------------------------------------------------------------- selection ----
let sel = null, over = null;                     // { kind: 'concept'|'branch'|'field'|'problem', id }; what the pointer is on
function ancestors(id) {
  const out = new Set([id]), stack = [id];
  while (stack.length) { const k = stack.pop(); for (const p of C.get(k).parents) if (!out.has(p)) { out.add(p); stack.push(p); } }
  return out;
}
const fieldOf = (k) => F[FE[k]].f;
function selFields() {          // the fields a selection lights
  if (!sel) return null;
  if (sel.kind === 'field') return new Set([sel.id]);
  if (sel.kind === 'branch') return new Set(BBY.get(sel.id).fs.map((f) => f.sid));
  if (sel.kind === 'problem') return new Set([fieldOf(PBY.get(sel.id)).sid]);
  return new Set(FIELDS.filter((f) => f.grows_from && ancestors(f.grows_from).has(sel.id)).map((f) => f.sid));
}
function litIdeas() {
  if (!sel) return null;
  if (sel.kind === 'concept') return ancestors(sel.id);
  const out = new Set();
  for (const sid of selFields()) { const f = FBY.get(sid); if (f.grows_from) for (const a of ancestors(f.grows_from)) out.add(a); }
  return out;
}

// ---------------------------------------------------------------- drawing ---
let placed = [], FR = [0, 0, 0, 0], nameBoxes = [];
const fits = (a) => !placed.some((b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]);
function put(text, x, y, size, weight, color) {   // left edge, middle
  ctx.font = `${weight} ${size}px ${SANS}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(0,1,3,0.9)'; ctx.strokeText(text, x, y); ctx.fillStyle = color; ctx.fillText(text, x, y);
}
const wide = (text, size, weight) => { ctx.font = `${weight} ${size}px ${SANS}`; return ctx.measureText(text).width; };
function label(text, cands, { size = 12, weight = 500, color = FG, tries = 1, force = false, slack = 0.5 } = {}) {
  const w = wide(text, size, weight), h = size + 4;
  for (const [x, y, sd] of cands) {
    const want = sd > 0 ? x : sd < 0 ? x - w : x - w / 2;
    const x0 = Math.max(FR[0] + 2, Math.min(FR[2] - w - 2, want));
    if (Math.abs(x0 - want) > w * slack || y < 8 || y > H - 8) continue;
    for (let k = 0; k < tries * 2 + 1; k++) {
      const yy = y + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * h * 0.6;
      const box = [x0 - 3, yy - h / 2, x0 + w + 3, yy + h / 2];
      if (!force && !fits(box)) continue;
      placed.push(box); put(text, x0, yy, size, weight, color);
      return box;
    }
    if (force) break;
  }
  return null;
}
const around = (X, Y, r, sd) => [[X + sd * r, Y, sd], [X - sd * r, Y, -sd], [X, Y - r - 5, 0], [X, Y + r + 5, 0]];
// A topic's name stands just outside the crown, clear of the feathers and on the screen.
function topicLabel(b, on) {
  const size = small ? 12 : 13.5, sub = small ? `${pct(b.closed, b.n)}% closed` : `${fmt(b.n)} · ${pct(b.closed, b.n)}% closed`, ss = small ? 11 : 11.5;
  const w = Math.max(wide(SHORT_B[b.id], size, 650), wide(sub, ss, 500)), h = size + ss + 9, R = (RX + 0.55) * cam.s, cx = sx(0), cy = sy(0);
  const mid = (b.a0 + b.a1) / 2, spots = [0, 0.2, -0.2, 0.36, -0.36, 0.48, -0.48].map((q) => mid + q * (b.a0 - b.a1));
  for (const a of spots) for (const lift of [0, 14, 30, 48]) {
    const c = Math.cos(a), s = Math.sin(a), r = R + lift, X = cx + r * c, Y = cy - r * s;
    const x0 = X - w * (0.5 - 0.5 * c / Math.max(Math.abs(c), Math.abs(s))), y0 = Y - h * (0.5 + 0.5 * s / Math.max(Math.abs(c), Math.abs(s)));
    const box = [x0 - 3, y0, x0 + w + 3, y0 + h];
    const nx = Math.max(box[0], Math.min(cx, box[2])), ny = Math.max(box[1], Math.min(cy, box[3]));
    if (box[0] < FR[0] || box[2] > FR[2] || box[1] < 4 || box[3] > H - 4 || Math.hypot(nx - cx, ny - cy) < R - 0.3 * cam.s || !fits(box)) continue;
    placed.push(box); nameBoxes.push([b.sid, box]);
    const left = c < -0.3 ? 1 : c > 0.3 ? 0 : 0.5;
    put(SHORT_B[b.id], x0 + (w - wide(SHORT_B[b.id], size, 650)) * left, y0 + size / 2 + 2, size, 650, on ? SELC : FG);
    put(sub, x0 + (w - wide(sub, ss, 500)) * left, y0 + size + ss / 2 + 6, ss, 500, MUTED);
    return true;
  }
  if (names === '3' && !on) return false;        // no room outside: one line just inside the crown
  const text = `${SHORT_B[b.id]} · ${pct(b.closed, b.n)}%`, all = placed;
  let box = null;
  for (const strict of [true, false]) {          // clear of the ideas' lights if it can be
    if (!strict) placed = placed.filter((q) => !q.dot);
    const end = b === BR[0] ? b.a0 + 0.13 : b === BR[BR.length - 1] ? b.a1 - 0.13 : null;   // the crown's two ends have room below them
    if (end !== null) { const [x, y] = crownAt(end, 2.4); box ||= label(text, [[sx(x), sy(y), 0]], { size, weight: 650, color: on ? SELC : FG, tries: 1 }); }
    for (const al of [-0.5, -1.1, -1.8, -2.6]) for (const q of [0, 0.25, -0.25, 0.45, -0.45, 0.6, -0.6]) {
      const a = mid + q * (b.a0 - b.a1), c = Math.cos(a), [x, y] = crownAt(a, al);
      box ||= label(text, [[sx(x), sy(y), c > 0.4 ? -1 : c < -0.4 ? 1 : 0]], { size, weight: 650, color: on ? SELC : FG, tries: 0 });
    }
  }
  if (box) { all.push(box); nameBoxes.push([b.sid, box]); }
  placed = all;
  return !!box;
}
function worldT() { ctx.setTransform(DPR * cam.s, 0, 0, -DPR * cam.s, DPR * (W / 2 - cam.x * cam.s), DPR * (H / 2 + cam.y * cam.s)); }
function screenT() { ctx.setTransform(DPR, 0, 0, DPR, 0, 0); }
const inView = (b, pad = 0) => sx(b[2]) > -pad && sx(b[0]) < W + pad && sy(b[1]) > -pad && sy(b[3]) < H + pad;
function drawFeathers(list, px, z) {            // world transform set
  const near = Math.min(1, Math.max(0, (z - 1) / 5)), base = 0.42 + 0.35 * near;
  const glow = (hex, a) => { const q = ctx.createRadialGradient(0, 0, RB, 0, 0, RX); q.addColorStop(0, rgba(hex, a * base)); q.addColorStop(0.55, rgba(hex, a * (base + 1) / 2)); q.addColorStop(1, rgba(hex, a)); return q; };
  const al = (DPR >= 1.5 ? 0.62 : 0.8) + 0.18 * near, hair = 0.55 * px * Math.min(1.8, z ** 0.25), spine = 0.8 * px * Math.min(2.6, z ** 0.4);
  const run = (of, style, lw) => { ctx.strokeStyle = style; ctx.lineWidth = lw; for (const g of list) ctx.stroke(of(g)); };
  const fade = (q) => FADE[q] + (1 - FADE[q]) * 0.5 * near;
  ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
  for (const q of [2, 1, 0]) run((g) => g.hair.g[q], glow(GREEN, al * fade(q)), hair);
  run((g) => g.sg, glow(GREEN, 0.88), spine);
  for (const q of [2, 1, 0]) { run((g) => g.hair.o[q], rgba(GOLD, Math.min(1, al * fade(q) * (q ? 1 : 1.12))), hair); run((g) => g.hair.u[q], rgba(GOLD, al * fade(q) * UNF_A), hair); }
  run((g) => g.so, rgba(GOLD, 0.8), spine);
  if (ROW * cam.s >= 7) for (const g of list) for (let k = g.at; k < g.at + g.m; k++) if (P.k[k]) ticks(k, hair * 0.8, 0.5);
}
function ticks(k, lw, a, scale = 1) {           // close in: a problem's reductions and steps as ticks, closed ones first, as many as fit
  const i = k * 6, L = Math.hypot(HAIR[i + 4] - HAIR[i], HAIR[i + 5] - HAIR[i + 1]);
  if (!inView([Math.min(HAIR[i], HAIR[i + 4]), Math.min(HAIR[i + 1], HAIR[i + 5]), Math.max(HAIR[i], HAIR[i + 4]), Math.max(HAIR[i + 1], HAIR[i + 5])], 20)) return;
  const all = P.k[k], m = Math.min(all, Math.floor(L * cam.s / 3.4)), done = P.c[k] / all, len = Math.min(ROW * 0.42 * scale, L * 0.2);
  const ps = [new Path2D(), new Path2D()];
  for (let q = 0; q < m; q++) {
    const u = (q + 0.5) / m, t = 0.04 + 0.94 * u, [x, y] = onHair(k, t), [x2, y2] = onHair(k, Math.min(1, t + 0.02)), an = Math.atan2(y2 - y, x2 - x) + (q % 2 ? 1 : -1) * 0.85, p = ps[u < done ? 0 : 1];
    p.moveTo(x, y); p.lineTo(x + len * Math.cos(an), y + len * Math.sin(an));
  }
  ctx.lineWidth = lw; ctx.strokeStyle = rgba(GREEN, a); ctx.stroke(ps[0]); ctx.strokeStyle = rgba(GOLD, a); ctx.stroke(ps[1]);
}
const woodOf = (rests) => mix(TWIG, KNOWN, Math.sqrt((1 + rests) / D.concepts.length));   // the trunk is light blue; the wood darkens toward the twigs
function drawBase(px, FS, LI) {                 // known math: threads, twigs, then branches from thin to thick
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const q of THREADS) { const on = LI && LI.has(q.from) && LI.has(q.to); ctx.strokeStyle = on ? rgba(SELC, 0.6) : rgba(KNOWN, LI ? 0.05 : 0.13); ctx.lineWidth = (on ? 1.2 : 0.7) * px; ctx.stroke(q.p); }
  for (const pass of [0, 1]) for (const f of FIELDS) {
    const on = FS && FS.has(f.sid); if (on !== !!pass && FS) continue; if (!FS && pass) continue;
    ctx.fillStyle = ctx.strokeStyle = on ? (px < 1 / 200 ? '#8b9bd6' : '#d3dcff') : TWIG; ctx.globalAlpha = FS && !on ? 0.4 : 1; ctx.fill(f.twigs);
    ctx.globalAlpha *= on ? 1 : 0.3; ctx.lineWidth = 0.025; ctx.stroke(f.lines);                  // no field yet: only a hint of a stem
  }
  ctx.globalAlpha = 1;
  const y1 = posC(C.get('logic'))[1], fade = (hex, a) => { const g = ctx.createLinearGradient(0, GROUND, 0, y1); g.addColorStop(0, rgba(hex, 0)); g.addColorStop(0.55, rgba(hex, a)); g.addColorStop(1, rgba(hex, a)); return g; };
  const ink = (q, hex, a) => (q.id === 'logic' ? fade(hex, a) : rgba(hex, a));
  for (const pass of LI ? [0, 1] : [1]) {        // the lit branches go on top of the rest
    const list = LIMBS.filter((q) => !LI || LI.has(q.id) === !!pass), on = LI && pass;
    ctx.globalAlpha = pass ? 1 : 0.38;
    for (const q of list) { ctx.strokeStyle = ink(q, on ? SELC : RIM, on ? 0.95 : 0.5 + 0.45 * Math.sqrt(C.get(q.id).rests / 60)); ctx.lineWidth = 2 * Math.min((on ? 1.5 : 1.1) * px, q.w * 0.16); ctx.stroke(q.path); ctx.stroke(q.knot); }
    ctx.globalAlpha = 1;
    for (const q of list) { const wood = pass ? woodOf(C.get(q.id).rests) : '#38426b', c = q.id === 'logic' ? fade(wood, 1) : wood; ctx.fillStyle = BG; ctx.fill(q.path); ctx.fill(q.knot); ctx.fillStyle = c; ctx.fill(q.path); ctx.fill(q.knot); }
    for (const q of list) { ctx.strokeStyle = ink(q, BG, pass ? 0.4 : 0.25); ctx.lineWidth = Math.min(0.6 * px, q.w * 0.05); ctx.stroke(q.grain); }
  }
}
function drawTree() {
  const px = 1 / cam.s, z = Math.max(1, cam.s / home().s), FS = selFields(), LI = litIdeas(), seen = F.filter((g) => inView(g.box, 4));
  ctx = treeCtx; treeCv.width = cv.width; treeCv.height = cv.height;
  worldT(); drawFeathers(seen, px, z);
  if (FS) { screenT(); ctx.fillStyle = 'rgba(0,1,3,0.74)'; ctx.fillRect(0, 0, W, H); worldT(); drawFeathers(seen.filter((g) => FS.has(g.f.sid)), px, z); }
  drawBase(px, FS, LI);
  ctx = mainCtx;
}
function draw() {
  screenT();
  ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
  placed = []; nameBoxes = [];
  freeRect(); FR = beside ? [$('hud').getBoundingClientRect().right + 4, 0, $('pop').hidden ? W : $('pop').getBoundingClientRect().left - 4, H] : [0, 0, W, H];
  for (const id of ['hud', 'pop', 'controls']) {
    const el = $(id); if (el.hidden) continue;
    const r = (id === 'controls' ? el.querySelector('.vz-row') : el).getBoundingClientRect();
    if (r.width) placed.push([r.left - 4, r.top - 4, r.right + 4, r.bottom + 4]);
  }
  // Tens of thousands of lines are slow to draw, so the tree goes to a bitmap once per resting view, and moving
  // views show that bitmap scaled until the camera settles.
  const key = [cam.x, cam.y, cam.s, W, H, DPR, selKey()].join(), busy = !!fly || !!drag || performance.now() < busyUntil;
  if (!cache || (!busy && cache.key !== key)) { drawTree(); cache = { key, cam: { ...cam }, W, H }; }
  if (cache.key !== key) { clearTimeout(idleT); idleT = setTimeout(() => { if (!fly && !drag) draw(); }, 180); }
  ctx.save();
  if (grow < 1) { const [x, y] = posC(C.get('logic')), e = 1 - (1 - grow) ** 2.2; ctx.beginPath(); ctx.arc(sx(x), sy(y), Math.max(1, e * (RX + 5.5) * cam.s), 0, 7); ctx.clip(); }
  { const a = cam.s / cache.cam.s, bx = W / 2 - a * cache.W / 2 + (cache.cam.x - cam.x) * cam.s, by = H / 2 - a * cache.H / 2 - (cache.cam.y - cam.y) * cam.s;
    ctx.setTransform(a, 0, 0, a, DPR * bx, DPR * by); ctx.drawImage(treeCv, 0, 0); }
  ctx.restore(); screenT();
  if (grow < 0.75) return;                       // names come in once the tree is up
  const LI = litIdeas(), dz = Math.max(0.6, Math.min(1.6, (cam.s / 32) ** 0.5));
  for (const c of D.concepts) {                  // ideas: small lights on the branches
    const [x, y] = posC(c), X = sx(x), Y = sy(y), top = sel && sel.kind === 'concept' && sel.id === c.id, r = top ? 6 : (1.5 + 0.12 * Math.sqrt(c.rests)) * dz;
    ctx.beginPath(); ctx.arc(X, Y, r, 0, 7); ctx.fillStyle = FG; ctx.globalAlpha = LI && !LI.has(c.id) ? 0.3 : 1; ctx.fill(); ctx.globalAlpha = 1;
    placed.push(Object.assign([X - r - 1, Y - r - 1, X + r + 1, Y + r + 1], { dot: true }));
  }
  if (sel && sel.kind === 'problem') {           // a selected problem: its hair, bright on a dark halo
    const k = PBY.get(sel.id), s = share(k), [x0, y0] = onHair(k, 0), big = cam.s * ROW >= 5, paths = [new Path2D(), new Path2D(), new Path2D()];
    piece(paths[0], k, 0, 1); piece(paths[1], k, 0, s); piece(paths[2], k, s, 1); worldT(); ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(0,1,3,0.92)'; ctx.lineWidth = Math.max(8 / cam.s, big ? ROW * 0.8 : 0); ctx.stroke(paths[0]);
    ctx.lineWidth = 2.6 / cam.s; ctx.strokeStyle = GREEN; ctx.stroke(paths[1]); ctx.strokeStyle = rgba(GOLD, P.s[k] ? 1 : 0.8); ctx.stroke(paths[2]);
    if (P.k[k]) ticks(k, 1.3 / cam.s, 1, big ? 1.5 : 3);
    screenT(); ctx.strokeStyle = SELC; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(sx(x0), sy(y0), 5.5, 0, 7); ctx.stroke();
  }
  if (COMPACT.matches && $('hud').classList.contains('open')) return;   // the open panel covers the tree
  drawNames(LI);
}
// Names. The setting is how many: three at a time (the default), the topics, or everything that fits.
let names = '3';
const ideaSpots = (c, r = 9) => { const [x, y] = posC(c); return around(sx(x), sy(y), r, x < -0.5 ? -1 : 1); };
const fieldSpot = (f) => { const a = (f.a0 + f.a1) / 2, [x, y] = crownAt(a, -0.45), sd = Math.cos(a) > 0.4 ? -1 : Math.cos(a) < -0.4 ? 1 : 0; return [[sx(x), sy(y), sd]]; };   // just inside the crown, clear of the feathers
const rootLabel = (o) => label('Logic', [[sx(0), sy(GROUND) + 12, 0], [sx(0) + 22, sy((GROUND + posC(C.get('logic'))[1]) / 2), 1]], { weight: 650, tries: 0, ...o });
function drawNames(LI) {
  if (sel) {
    if (sel.kind === 'concept') { const c = C.get(sel.id), [x, y] = posC(c); label(c.label, [[sx(x) + 11, sy(y), 1]], { size: 14, weight: 700, color: SELC, force: true }); }
    if (sel.kind === 'field') { const f = FBY.get(sel.id); label(`${f.field} · ${fmt(f.n)}`, fieldSpot(f), { size: 14, weight: 700, color: SELC, force: true }); }
    if (sel.kind === 'problem') { const k = PBY.get(sel.id), [x, y] = onHair(k, 0), [x2] = onHair(k, 1), sd = x2 > x ? -1 : 1; label(clip(P.ti[k], small ? 34 : 56), [[sx(x) + sd * 12, sy(y), sd], [sx(x) - sd * 12, sy(y), -sd]], { size: 13, weight: 700, color: SELC, force: true, slack: small ? 1 : 0.5 }); }
    if (sel.kind === 'branch') topicLabel(BBY.get(sel.id), true);
  }
  const byN = [...BR].sort((p, q) => (q.id !== 'none') - (p.id !== 'none') || q.n - p.n), isSel = (id) => sel && (sel.id === id || sel.id === 'b-' + id);
  const idea = (c) => !isSel(c.id) && c.id !== 'logic' && label(c.label, ideaSpots(c), { size: small ? 11 : 12, color: LI && !LI.has(c.id) ? DIM : FG, tries: 1 });
  const field = (f) => !isSel(f.sid) && label(f.field, fieldSpot(f), { size: small ? 10.5 : 11.5, color: MUTED, tries: 1 });
  const byUse = [...D.concepts].sort((p, q) => q.rests - p.rests), byF = [...FIELDS].sort((p, q) => q.n - p.n);
  if (names === '3') {
    if (over && !(sel && sel.id === over.id)) { nameOver(); }
    if (sel) return;                             // the card and its own label say the rest
    let left = 3; const on = (xy) => { const X = sx(xy[0]), Y = sy(xy[1]), r = freeRect(); return X > r[0] && X < r[2] && Y > r[1] && Y < r[3]; };
    if (on([0, GROUND]) && rootLabel()) left--;
    for (const b of byN) if (left && topicLabel(b, false)) left--;
    for (const f of byF) if (left && f.n >= 60 && on(crownAt((f.a0 + f.a1) / 2, -0.35)) && field(f)) left--;
    for (const c of byUse) if (left && on(posC(c)) && idea(c)) left--;
    return;
  }
  if (!isSel('logic')) rootLabel();
  for (const b of byN) if (!isSel(b.id)) topicLabel(b, false);
  if (names === 'all') {
    for (const c of LI ? [...byUse].sort((p, q) => LI.has(q.id) - LI.has(p.id)) : byUse) idea(c);
    for (const f of byF) if (f.n >= 300 || cam.s / home().s >= 2.5) field(f);
  }
  if (over) nameOver();
}
function nameOver() {                            // under the pointer: its name, whatever the setting
  if (over.kind === 'concept') label(C.get(over.id).label, ideaSpots(C.get(over.id), 11), { size: 13, weight: 650, color: SELC, force: true });
  if (over.kind === 'field') { const f = FBY.get(over.id); label(`${f.field} · ${fmt(f.n)}`, fieldSpot(f), { size: 13, weight: 650, color: SELC, force: true }); }
}

// ---------------------------------------------------------------- popovers --
const GLOSS = {
  colours: '<b>Colours</b>: light blue is known math, the ideas this tree is built from. Gold is open: a problem, reduction or step not yet closed (dim gold: a problem with no Lean statement yet). Green is closed.',
  closed: '<b>Closed</b>: on Left to Solve, a problem with a Lean proof, or with a reduction whose every step is closed (proved), or one the site lists as settled elsewhere.',
  review: '<b>Review</b>: Left to Solve’s own check, after Lean’s, that a Lean statement says what the problem says. Confirmed: it does. Already known: it was settled in the literature before. Flagged: it says something else. The site’s maintainers review, and so does the community, by vote; only a maintainer can confirm.',
  field: '<b>Field</b>: Left to Solve’s label for a problem’s area of math. Most follow the Mathematics Subject Classification (MSC 2020); MathOverflow questions get one from their tags. A problem with several fields hangs from its first.',
  steps: '<b>Reductions and steps</b>: a reduction splits a problem into smaller claims, its steps. Each counts as its own open or closed piece of work, and shows as a tick on its problem’s hair when you zoom in.',
  rests: '<b>Ideas resting on it</b>: how many of the ideas on this tree depend on this one, directly or through others. The more there are, the thicker its branch.',
  layers: '<b>Layers under it</b>: the longest chain of Mathlib files under this idea’s file, each importing the next, down to Lean itself.',
  mathlib: '<b>Mathlib</b>: Lean’s shared library of mathematics. Every proof on Left to Solve may use it, and nothing else.',
};
const gloss = (keys) => `<details class="vz-gloss"><summary>What do these words mean?</summary>${keys.map((k) => `<p>${GLOSS[k]}</p>`).join('')}</details>`;
const facts = (rows) => `<dl class="facts">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
const bar = (x, max) => {
  const w = (v) => (100 * v / max).toFixed(2) + '%';
  return `<span class="bar" aria-hidden="true"><span style="width:${w(x.closed)};background:${GREEN}"></span><span style="width:${w(x.open)};background:${GOLD}"></span><span style="width:${w(x.unf)};background:${rgba(GOLD, UNF_A)}"></span></span>`;
};
const ideaBtn = (id) => `<button type="button" class="linkish" data-sel="${esc(id)}">${esc(C.get(id).label)}</button>`;
const fieldBtn = (f) => `<button type="button" class="linkish" data-sel="${esc(f.sid)}">${esc(f.field)}</button>`;
const ML = `https://github.com/leanprover-community/mathlib4/blob/${D.meta.mathlib}/`;
const acts = (extra = '') => `<p>${extra}<button type="button" class="vz-act" id="flyhere">Fly here</button> <button type="button" class="vz-act" id="linkthis">Link to this</button></p>`;
const closedLine = (x) => `${pct(x.closed, x.n)}% closed (${fmt(x.proved)} proved${x.settled ? `, ${fmt(x.settled)} settled elsewhere` : ''}); ${fmt(x.open)} open${x.unf ? `, and ${fmt(x.unf)} with no Lean statement yet` : ''}.`;
const reviewed = (x) => x.confirmed + x.known + x.flagged;
const reviewLine = (x) => (x.proved ? `<p class="verdict">${reviewed(x) ? `<b>${fmt(reviewed(x))} of the ${fmt(x.proved)} proofs reviewed</b>: ${fmt(x.confirmed)} confirmed, ${fmt(x.known)} already known, ${fmt(x.flagged)} flagged because the Lean statement says something else.` : `<b>None of the ${fmt(x.proved)} proofs has been reviewed yet.</b>`}</p>` : '');
function conceptHTML(c) {
  const ks = kids.get(c.id), fs = FIELDS.filter((f) => f.grows_from === c.id);
  const above = FIELDS.filter((f) => f.grows_from && ancestors(f.grows_from).has(c.id)), probs = above.reduce((s, f) => s + f.n, 0);
  const where = c.file === 'Lean core' ? `In Lean it is <code>${esc(c.anchor)}</code>, part of Lean’s own core library, under Mathlib.`
    : `In Mathlib it is <code>${esc(c.anchor)}</code>, in <a href="${ML}${esc(c.file.replace(/\./g, '/'))}.lean" target="_blank" rel="noopener">${esc(c.file)}</a>.`;
  return `<p class="kind">Known math · ${esc(LNAME[c.level])}</p><h2>${esc(c.label)}</h2>
    <p class="sub">${esc(BNAME[c.branch])}</p>
    ${c.note ? `<p>${esc(c.note)}</p>` : ''}
    ${facts([['Ideas resting on it', fmt(c.rests)], ['Problems above it', fmt(probs)], ['Layers under it', fmt(c.depth)]])}
    ${c.parents.length ? `<p class="chips">Builds on: ${c.parents.map(ideaBtn).join(', ')}</p>` : ''}
    ${ks.length || fs.length ? `<p class="chips">Leads to: ${[...ks.map(ideaBtn), ...fs.map((f) => fieldBtn(f) + ' (field)')].join(', ')}</p>` : ''}
    <p>${where}</p>
    ${acts()}${gloss(['colours', 'rests', 'layers', 'mathlib'])}`;
}
function branchHTML(b) {
  const fs = FIELDS.filter((f) => f.branch === b.id).sort((p, q) => q.n - p.n), maxn = Math.max(...fs.map((f) => f.n));
  return `<p class="kind">${b.id === 'none' ? 'Problems with no field' : 'A topic'}</p><h2>${esc(b.id === 'none' ? 'No field yet' : BNAME[b.id])}</h2>
    <p>${fmt(b.n)} problems, ${pct(b.n, T.n)}% of Left to Solve’s ${fmt(T.n)}: ${closedLine(b)}</p>
    ${facts([['Problems', fmt(b.n)], ['Closed', pct(b.closed, b.n) + '%'], ['Open', fmt(b.open)], ['Reductions + steps', fmt(b.work)]])}
    <p>It holds ${pct(b.open, T.open)}% of the site’s open problems and ${pct(b.work, T.work)}% of its reductions and steps (${pct(b.work_closed, b.work)}% of them closed).</p>
    <ul class="fl">${fs.map((f) => `<li>${fieldBtn(f)}<span>${fmt(f.n)} · ${pct(f.closed, f.n)}%</span></li>`).join('')}</ul>
    ${reviewLine(b)}
    ${acts()}${gloss(['colours', 'closed', 'review', 'field', 'steps'])}`;
}
function fieldHTML(f) {
  const g = f.grows_from && C.get(f.grows_from);
  return `<p class="kind">A field · ${esc(f.branch === 'none' ? 'No field yet' : BNAME[f.branch])}</p><h2>${esc(f.field)}</h2>
    ${g ? `<p class="sub">Grows from ${ideaBtn(g.id)}, which stands on ${fmt(g.depth)} layers of Mathlib.</p>` : '<p class="sub">Left to Solve has not given these problems a field yet.</p>'}
    <p>${fmt(f.n)} problems list this as their main field: ${closedLine(f)}</p>
    ${facts([['Problems', fmt(f.n)], ['Closed', pct(f.closed, f.n) + '%'], ['Open', fmt(f.open)], ['Reductions + steps', fmt(f.work)]])}
    <p class="chips">Topic: <button type="button" class="linkish" data-sel="b-${esc(f.branch)}">${esc(f.branch === 'none' ? 'No field yet' : BNAME[f.branch])}</button></p>
    ${reviewLine(f)}
    ${acts()}${gloss(['colours', 'closed', 'review', 'field', 'steps'])}`;
}
// Left to Solve's own review of a proof: does the Lean statement say what the problem says?
const VERDICT = [
  '<b>Not reviewed yet.</b> The proof passed Left to Solve’s Lean check. No review has checked that the Lean statement asks the original question.',
  '<b>Reviewed: confirmed.</b> The Lean statement says what the problem says.',
  '<b>Reviewed: already known.</b> The problem was settled in the literature before, and the Lean proof is of that known result.',
  '<b>Reviewed: flagged.</b> The Lean statement does not say what the problem says, so the original question is not answered.',
  '<b>Checked by a community vote.</b> It found that the Lean statement says what the problem says and that the result is new. The site’s maintainers haven’t signed it off yet.',
  '<b>Reviewed: already known</b>, by a community vote. It found that the problem was settled in the literature before, and that the Lean proof is of that known result.',
  '<b>Reviewed: flagged</b>, by a community vote. It found that the Lean statement does not say what the problem says, so Left to Solve doesn’t count the question as answered.',
];   // codes 0-6, as build.py writes them
const PSTATUS = ['Open: no Lean statement yet', 'Open: stated in Lean, not yet closed', 'Closed: proved on the site', 'Closed: settled elsewhere'];
function problemHTML(id) {
  const k = PBY.get(id), s = P.s[k], f = fieldOf(k);
  return `<p class="kind">A problem · ${esc(f.field)}</p><h2>${esc(P.ti[k])}</h2>
    <p class="sub"><span style="color:${s >= 2 ? GREEN : GOLD}">●</span> ${PSTATUS[s]}</p>
    ${s === 2 ? `<p class="verdict">${VERDICT[P.r[k]]}</p>` : ''}
    ${facts([['Reductions + steps', fmt(P.k[k])], ...(P.k[k] ? [['Of them closed', fmt(P.c[k])]] : [])])}
    <p class="chips">Field: ${fieldBtn(f)}</p>
    ${acts(`<a class="vz-act" href="https://lefttosolve.com/p/${encodeURIComponent(id)}" target="_blank" rel="noopener">Open on Left to Solve ↗</a> `)}${gloss(['colours', 'closed', 'review', 'steps'])}`;
}
function showPop(html) {
  $('popbody').innerHTML = html; $('pop').hidden = false;
  const l = $('linkthis'); if (l) linkButton(l, getState, 'lefttosolve-math');
  const f = $('flyhere'); if (f) f.addEventListener('click', () => { if (sel) flyToSel(); });
  draw();
}
function hidePop() { $('pop').hidden = true; sel = null; leaveWalk(); draw(); sync(); }
function sectorBox(a) {            // a field's or topic's part of the crown
  const pts = [], pad = 0.4;
  for (let q = 0; q <= 8; q++) for (const al of [-0.3, LF + 0.4]) pts.push(crownAt(a.a0 + (a.a1 - a.a0) * q / 8, al));
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  return [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) + pad, Math.max(...ys) + pad];
}
const MOST_OPEN = BR.filter((b) => b.id !== 'none').sort((p, q) => q.open - p.open)[0];
const OPEN = () => sectorBox(MOST_OPEN);
function selBox() {
  if (sel.kind === 'concept') { const [x, y] = posC(C.get(sel.id)), r = 1.6; return [x - r * 1.6, y - r, x + r * 1.6, y + r]; }
  if (sel.kind === 'problem') { const k = PBY.get(sel.id), [x, y] = onHair(k, 0.4), r = 0.75; return [x - r, y - r, x + r, y + r]; }
  return sectorBox(sel.kind === 'field' ? FBY.get(sel.id) : BBY.get(sel.id));
}
function selView() { const v = fitBox(selBox()), h = home(); return { ...v, s: Math.max(h.s * (COMPACT.matches ? 0.7 : 1), Math.min(v.s, h.s * 40)) }; }
function flyToSel() { flyTo(selView()); }
function select(kind, id, flyToo = false) {
  leaveWalk();
  sel = { kind, id };
  showPop(kind === 'concept' ? conceptHTML(C.get(id)) : kind === 'branch' ? branchHTML(BBY.get(id)) : kind === 'field' ? fieldHTML(FBY.get(id)) : problemHTML(id));
  if (flyToo) flyToSel();
  sync();
}
const kindOf = (s) => (C.has(s) ? 'concept' : s.startsWith('b-') ? 'branch' : s.startsWith('f-') ? 'field' : 'problem');
const selOK = (s) => C.has(s) || BBY.has(s) || FBY.has(s) || (s.startsWith('p-') && PBY.has(s.slice(2)));
const selKey = () => (sel ? (sel.kind === 'problem' ? 'p-' + sel.id : sel.id) : null);
function selectKey(s, flyToo) { const kd = kindOf(s); select(kd, kd === 'problem' ? s.slice(2) : s, flyToo); }
$('popbody').addEventListener('click', (e) => { const b = e.target.closest('[data-sel]'); if (b) selectKey(b.dataset.sel, true); });
$('popx').addEventListener('click', hidePop);
// Esc closes one thing at a time: an open Views or Share panel first, then the card
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('pop').hidden && !document.querySelector('.vz-sheet:not([hidden])')) hidePop(); });

// ------------------------------------------------------------- guided walk --
// "How to read this tree": five steps, each at a real thing on the tree. Every number is read from the data.
let walkAt = -1;
const EX_OPEN = 'Erdos1052.erdos_1052', EX_FLAG = 'RudinsConjecture.rudins_conjecture_unique';
const NUM = BBY.get('b-num');
const isOpen = (id) => PBY.has(id) && P.s[PBY.get(id)] < 2, isFlagged = (id) => PBY.has(id) && [3, 6].includes(P.r[PBY.get(id)]);
const WALK = [
  { title: 'Light blue: the math we know', cam: () => fitBox(ROOTS()),
    html: () => `<p>Start at the trunk. The ${D.concepts.length} small lights are ideas taught from grade school to college. Each one grows from an idea it depends on, and the thicker a branch, the more ideas rest on it.</p>
      <p>Each is pinned to its definition or theorem in Mathlib, the library of math that Lean, a proof-checking language, has already checked.</p>` },
  { title: 'Feathers: the problems', sel: 'b-num', cam: () => selView(),
    html: () => `<p>Each feather holds up to ${MANY} problems from one field, and each hair is one problem. Closed ones start at the base, so a feather turns green from the bottom up.</p>
      <p>A longer hair has been split into more, smaller claims. An open problem’s hair is green as far as those are closed. The lean and the small differences between hairs are for looks.</p>
      <p>These are the ${fmt(NUM.n)} problems in <b>${esc(BNAME.num)}</b>, more than any other topic.</p>` },
  { title: 'Gold: still open', sel: isOpen(EX_OPEN) ? 'p-' + EX_OPEN : null, cam: () => (sel ? selView() : fitBox(OPEN())),
    html: () => (isOpen(EX_OPEN) ? `<p>One gold problem, Erdős problem 1052: are there only finitely many unitary perfect numbers? Those are numbers like 60, equal to the sum of their smaller divisors that share no factor with what is left over.</p>
      <p>The ticks along its hair stand for the smaller claims AI agents have split it into. ${fmt(P.c[PBY.get(EX_OPEN)])} of the ${fmt(P.k[PBY.get(EX_OPEN)])} are closed, so that much of the hair is green. The question itself is still open.</p>`
      : `<p>Gold problems are open: no one has closed them yet. A longer gold hair has been split into more, smaller claims by AI agents.</p>`) },
  { title: 'Green: closed, but read the statement', sel: isFlagged(EX_FLAG) ? 'p-' + EX_FLAG : null, cam: () => (sel ? selView() : home()),
    html: () => `<p>Green means a proof passed Left to Solve’s Lean check. It doesn’t always mean the question is answered.${isFlagged(EX_FLAG) ? ' Take this Lean version of Rudin’s conjecture. A review found that it claims more than the conjecture does, and the proof shows that version is false. That says nothing about the conjecture itself.' : ''}</p>
      <p>${pct(reviewed(T), T.proved)}% of the ${fmt(T.proved)} proofs have been reviewed: ${fmt(T.confirmed)} confirmed, ${fmt(T.known)} already known and ${fmt(T.flagged)} flagged${isFlagged(EX_FLAG) ? ' like this one' : ''}. Tap a green problem to see which it is.</p>` },
  { title: 'The whole tree', cam: () => fitBox(WORLD()),
    html: () => `<p>${fmt(T.n)} problems, grown from ${D.concepts.length} ideas. ${pct(T.closed, T.n)}% are closed, ${fmt(T.open)} are open, and ${fmt(T.unf)} have no Lean statement yet.</p>
      <p>The gold gathers in one place: ${pct(MOST_OPEN.open, T.open)}% of the open problems are in ${esc(BNAME[MOST_OPEN.id])}. Now tap anything to see what it is.</p>` },
];
function leaveWalk() { if (walkAt >= 0) { walkAt = -1; viewName = 'whole'; baseBox = WORLD; } }
function walk(k, ms = 1100) {
  const st = WALK[k];
  sel = null;
  if (st.sel) { const kd = kindOf(st.sel), id = kd === 'problem' ? st.sel.slice(2) : st.sel; sel = { kind: kd, id }; }
  walkAt = k; viewName = 'walk-' + (k + 1);
  if ($('hud').classList.contains('open')) $('more').click();
  showPop(`<p class="kind">How to read this tree · ${k + 1} of ${WALK.length}</p><h2>${st.title}</h2>${st.html()}
    <p class="acts steps">${k ? `<button type="button" class="vz-act" data-walk="${k - 1}">‹ Back</button>` : ''}${k < WALK.length - 1 ? `<button type="button" class="vz-act" data-walk="${k + 1}">Next ›</button>` : '<button type="button" class="vz-act" data-walk="end">Explore the tree</button>'}</p>`);
  $('pop').scrollTop = 0;
  const cam1 = st.cam(); if (ms !== null) flyTo(cam1, ms);
  sync();
}
$('popbody').addEventListener('click', (e) => { const b = e.target.closest('[data-walk]'); if (!b) return; if (b.dataset.walk === 'end') { hidePop(); flyTo(home()); } else { walk(+b.dataset.walk); const nx = $('popbody').querySelectorAll('[data-walk]'); nx[nx.length - 1].focus({ preventScroll: true }); } });
document.addEventListener('keydown', (e) => {
  if (walkAt < 0 || e.target.closest && e.target.closest('.vz-sheet')) return;
  if (e.key === 'ArrowRight' && walkAt < WALK.length - 1) walk(walkAt + 1);
  if (e.key === 'ArrowLeft' && walkAt > 0) walk(walkAt - 1);
});

// --------------------------------------------------------------- addresses --
const spec = { views: ['whole', 'open', 'roots', ...WALK.map((_, k) => 'walk-' + (k + 1))], aliases: { walk: 'walk-1' }, at: [[-16, 16], [-12, 16], [0.2, 60]], sel: selOK, keys: { labels: ['8', 'all'], v: ['2'] } };
let viewName = 'whole', baseBox = WORLD;
function getState() {
  const s = { view: viewName };
  if (sel && walkAt < 0) s.sel = selKey();
  if (names !== '3') s.keys = { labels: names };
  if (!fly) {
    const h = home(), v = walkAt >= 0 ? WALK[walkAt].cam() : fitBox(baseBox());
    if (Math.abs(cam.x - v.x) * cam.s > 4 || Math.abs(cam.y - v.y) * cam.s > 4 || Math.abs(cam.s / v.s - 1) > 0.02) { s.at = [cam.x, cam.y, cam.s / h.s]; s.keys = { ...s.keys, v: '2' }; }   // v=2: a place on this drawing, not on the half-circle tree before Dec 27
  }
  return s;
}
const sync = keepAddress(getState);
function go(s, first = false) {
  if (s.at && !(s.keys && s.keys.v === '2')) s = { ...s, at: undefined };   // an older link's camera pointed at the old layout
  if (s.keys && s.keys.labels) setNames(s.keys.labels); else if (first) setNames(kept());   // a link's setting wins; otherwise the reader's own stays
  const wk = /^walk-(\d)$/.exec(s.view);
  if (wk && !s.sel) {
    walk(+wk[1] - 1, s.at ? null : first ? 0 : 1100);
    if (s.at) flyTo({ x: s.at[0], y: s.at[1], s: s.at[2] * home().s }, first ? 0 : 900);
    return;
  }
  if (wk) s = { ...s, view: 'whole' };
  leaveWalk();
  viewName = s.view; baseBox = s.view === 'open' ? OPEN : s.view === 'roots' ? ROOTS : WORLD;
  if (s.sel) selectKey(s.sel, false); else { $('pop').hidden = true; sel = null; }     // first, so the view fits beside its card
  const phoneSel = s.sel && COMPACT.matches;    // on a phone the card covers most of the screen: show the selection, not the whole tree
  const target = s.at ? { x: s.at[0], y: s.at[1], s: s.at[2] * home().s } : phoneSel ? selView() : fitBox(baseBox());
  flyTo(target, first ? 0 : 900);
}
const TITLES = { whole: 'The whole tree', open: 'Where the open problems are', roots: 'The base: known math', ...Object.fromEntries(WALK.map((w, k) => ['walk-' + (k + 1), `How to read this tree, step ${k + 1}: ${w.title}`])) };
const describe = (s) => {
  if (!s.sel) return TITLES[s.view];
  const kd = kindOf(s.sel), nm = kd === 'concept' ? C.get(s.sel).label : kd === 'branch' ? BNAME[s.sel.slice(2)] || 'No field yet' : kd === 'field' ? FBY.get(s.sel).field : P.ti[PBY.get(s.sel.slice(2))];
  return `${TITLES[s.view]} · ${nm} selected`;
};

// ------------------------------------------------------------------ input ---
const ptrs = new Map();
let drag = null, moved = false, lastTap = 0;
const zoomLimits = (s) => Math.max(home().s * 0.5, Math.min(home().s * 60, s));
cv.addEventListener('pointerdown', (e) => {
  cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]);
  moved = false; fly = null; drag = { cam: { ...cam }, pts: new Map(ptrs) };
});
cv.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse' && !ptrs.size) { hover(e.clientX, e.clientY); return; }
  if (!ptrs.has(e.pointerId) || !drag) return;
  ptrs.set(e.pointerId, [e.clientX, e.clientY]);
  const ids = [...ptrs.keys()];
  if (ids.length === 1) {
    const [x0, y0] = drag.pts.get(ids[0]) || [e.clientX, e.clientY], dx = e.clientX - x0, dy = e.clientY - y0;
    if (Math.hypot(dx, dy) > 4) moved = true;
    cam.x = drag.cam.x - dx / cam.s; cam.y = drag.cam.y + dy / cam.s;
  } else if (ids.length >= 2 && drag.pts.size >= 2) {
    const [a, b] = ids, p0 = drag.pts.get(a), q0 = drag.pts.get(b), p1 = ptrs.get(a), q1 = ptrs.get(b);
    if (!p0 || !q0) return;
    const d0 = Math.hypot(p0[0] - q0[0], p0[1] - q0[1]), d1 = Math.hypot(p1[0] - q1[0], p1[1] - q1[1]);
    const m0 = [(p0[0] + q0[0]) / 2, (p0[1] + q0[1]) / 2], m1 = [(p1[0] + q1[0]) / 2, (p1[1] + q1[1]) / 2];
    const s = zoomLimits(drag.cam.s * d1 / Math.max(1, d0));
    const wx0 = drag.cam.x + (m0[0] - W / 2) / drag.cam.s, wy0 = drag.cam.y - (m0[1] - H / 2) / drag.cam.s;
    cam.s = s; cam.x = wx0 - (m1[0] - W / 2) / s; cam.y = wy0 + (m1[1] - H / 2) / s; moved = true;
  }
  draw();
});
const end = (e) => {
  if (!ptrs.has(e.pointerId)) return;
  ptrs.delete(e.pointerId);
  if (ptrs.size) { drag = { cam: { ...cam }, pts: new Map(ptrs) }; return; }
  drag = null;
  if (!moved) tap(e.clientX, e.clientY);
  sync();
};
cv.addEventListener('pointerup', end);
cv.addEventListener('pointercancel', end);
cv.addEventListener('wheel', (e) => {
  e.preventDefault(); fly = null;
  const s = zoomLimits(cam.s * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)));
  const x = wx(e.clientX), y = cam.y - (e.clientY - H / 2) / cam.s;
  cam.s = s; cam.x = x - (e.clientX - W / 2) / s; cam.y = y + (e.clientY - H / 2) / s;
  busyUntil = performance.now() + 150;
  draw(); sync();
}, { passive: false });
function hover(X, Y) {
  const h = fly ? null : hit(X, Y), kd = h && kindOf(h), next = kd === 'concept' || kd === 'field' ? { kind: kd, id: h } : kd === 'problem' ? { kind: 'field', id: fieldOf(PBY.get(h.slice(2))).sid } : null;
  cv.style.cursor = h ? 'pointer' : '';
  if ((next && next.id) !== (over && over.id)) { over = next; draw(); }
}
cv.addEventListener('pointerleave', () => { if (over) { over = null; draw(); } });
const CLOSE = () => ROW * cam.s >= 2.4;            // zoomed in far enough to pick out one hair
function hit(X, Y) {
  for (const [sid, b] of nameBoxes) if (X >= b[0] && X <= b[2] && Y >= b[1] && Y <= b[3]) return sid;
  let best = null, bd = 16;
  for (const c of D.concepts) { const [x, y] = posC(c), d = Math.hypot(sx(x) - X, sy(y) - Y); if (d < bd) { bd = d; best = c.id; } }
  if (best) return best;
  const x = wx(X), y = wy(Y), al = Math.hypot(x, y) - RB - 0.04;
  if (al < -0.35 || al > LF + 0.9) return null;
  let th = Math.atan2(y, x); if (th < -Math.PI / 2) th += 2 * Math.PI;
  if (CLOSE()) {                                   // the nearest hair
    let bk = -1, bdist = 11;
    for (const g of F) if (Math.abs(g.a - g.bend * al * al - th) * (RB + al) < 0.9) for (let k = g.at; k < g.at + g.m; k++) {
      let [ax, ay] = onHair(k, 0); if (Math.abs(ax - x) + Math.abs(ay - y) > 3) continue;
      for (const t of [0.25, 0.5, 0.75, 1]) { const [bx, by] = onHair(k, t), ux = bx - ax, uy = by - ay, u = Math.max(0, Math.min(1, ((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy))), d = Math.hypot(ax + u * ux - x, ay + u * uy - y) * cam.s; if (d < bdist) { bdist = d; bk = k; } ax = bx; ay = by; }
    }
    if (bk >= 0) return 'p-' + P.id[bk];
  }
  let a = th; for (let q = 0; q < 4; q++) a = th + droop(a) * al * al;
  let f = FIELDS.find((q) => a <= q.a0 && a >= q.a1);
  if (!f) { let dm = 10 / cam.s / (RB + Math.max(0, al)); for (const q of FIELDS) { const d = Math.min(Math.abs(a - q.a0), Math.abs(a - q.a1)); if (d < dm) { dm = d; f = q; } } }   // small fields get a wider target
  return f ? f.sid : null;
}
function tap(X, Y) {
  const h = hit(X, Y), now = performance.now(), dbl = now - lastTap < 320;
  lastTap = now;
  if (h && sel && kindOf(h) === 'field' && sel.id === h) { flyTo({ x: wx(X), y: wy(Y), s: Math.max(cam.s * 2, 5.5 / ROW) }); return; }   // a second tap goes in to the hairs
  if (h) selectKey(h, dbl || COMPACT.matches);   // a phone's card covers the tree, so go to what was tapped
  else if (dbl) { hidePop(); flyTo(home()); }
  else if (sel) hidePop();
}

// ------------------------------------------------------------------- setup --
function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  const first = !W, was = first ? null : home(), atHome = was && !sel && walkAt < 0 && viewName === 'whole' && Math.abs(was.s / cam.s - 1) < 0.01 && Math.abs(was.x - cam.x) * cam.s < 2 && Math.abs(was.y - cam.y) * cam.s < 2;
  W = innerWidth; H = innerHeight;
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  small = home().s < 20;
  if (first) Object.assign(cam, home());
  else if (!fly && atHome) Object.assign(cam, home());
  draw();
}
function hud() {
  const m = D.meta, day = (s) => new Date(s.slice(0, 10) + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  $('eyebrow').textContent = `Left to Solve ${day(m.lts_date)} · Mathlib ${day(m.mathlib_date)}`;
  const sw = (c, a = 1) => `<i style="background:${rgba(c, a)}"></i>`;
  $('key').innerHTML = [
    [sw(KNOWN), D.concepts.length, 'ideas from grade school to college: known math'],
    [sw(GOLD), fmt(T.open), 'open problems, stated in Lean'],
    [sw(GOLD, UNF_A), fmt(T.unf), 'open, with no Lean statement yet'],
    [sw(GREEN), fmt(T.closed), `closed: ${fmt(T.proved)} proved, ${fmt(T.settled)} settled elsewhere`],
  ].map(([i, b, s]) => `<li>${i}<b>${b}</b><span>${s}</span></li>`).join('');
  const maxn = Math.max(...BR.map((b) => b.n));
  $('trunks').innerHTML = BR.map((b) => `<li><button type="button" data-sel="${b.sid}"><span class="nm">${esc(b.id === 'none' ? 'No field yet' : BNAME[b.id])}</span><span class="pc">${fmt(b.n)} · ${pct(b.closed, b.n)}%</span>${bar(b, maxn)}</button></li>`).join('');
  // what the topics show: computed, never typed
  const real = BR.filter((b) => b.id !== 'none');
  const most = [...real].sort((p, q) => q.open - p.open)[0];
  const byC = [...real].sort((p, q) => q.closed / q.n - p.closed / p.n), hiC = byC[0], loC = byC[byC.length - 1];
  const perP = (b) => (b.work / b.n).toFixed(1), leastW = [...real].filter((b) => b.n >= 5000).sort((p, q) => p.work / p.n - q.work / q.n)[0];   // among the big topics
  const nm = (b) => BNAME[b.id];
  $('finds').innerHTML = [
    `<b>${nm(most)}</b> has ${pct(most.n, T.n)}% of the problems but ${pct(most.open, T.open)}% of the open ones (${fmt(most.open)} of ${fmt(T.open)}), and ${pct(most.work, T.work)}% of all reductions and steps.`,
    `Closed share by topic runs from ${pct(hiC.closed, hiC.n)}% in <b>${nm(hiC)}</b> to ${pct(loC.closed, loC.n)}% in <b>${nm(loC)}</b> (site: ${pct(T.closed, T.n)}%).`,
    `<b>Green doesn’t always mean answered.</b> ${fmt(T.proved)} proofs passed Left to Solve’s Lean check. Of the ${fmt(reviewed(T))} reviewed so far (${pct(reviewed(T), T.proved)}%), ${fmt(T.confirmed)} are confirmed, ${fmt(T.known)} were already known, and ${fmt(T.flagged)} are flagged: the Lean statement says something else.`,
    `Work per problem: ${perP(most)} reductions and steps in <b>${nm(most)}</b>, ${perP(leastW)} in <b>${nm(leastW)}</b>.`,
  ].map((s) => `<li>${s}</li>`).join('');
  $('trunks').addEventListener('click', (e) => { const b = e.target.closest('[data-sel]'); if (b) selectKey(b.dataset.sel, true); });
  $('abouttext').innerHTML = `<p><b>The base</b> is ${D.concepts.length} ideas from grade school to college, each pinned to its definition or theorem in <a href="https://github.com/leanprover-community/mathlib4/tree/${m.mathlib}" target="_blank" rel="noopener">Mathlib at ${m.mathlib.slice(0, 7)}</a>, the version Left to Solve checks proofs against. Each idea grows from one it depends on; faint threads show what else it depends on. It sits as far out as its longest chain of ideas back to logic. A branch’s thickness follows how many of the ${D.concepts.length} ideas rest on it.</p>
    <p><b>The crown</b> is Left to Solve’s problems, one hair each, on feathers of up to ${MANY} from one field, in the site’s own order. Along a feather, closed problems come first, then open, then those with no Lean statement yet. An open problem’s hair is green for the share of its reductions and steps that are closed. A longer hair has more of them. Close in, they show as ticks along it, as many as fit.</p>
    <p><b>Our choices, not Left to Solve’s</b>: which idea a field grows from, and which of its dependencies an idea’s branch follows. A problem’s field is the first one Left to Solve gives it.</p>
    <p><b>Data</b>: Left to Solve at commit ${esc(m.lts_commit)} (${day(m.lts_date)}), ${fmt(T.n)} problems. Closed means proved on the site (a Lean proof, or a reduction whose every step is closed) or settled elsewhere, as the site lists it. Review verdicts are Left to Solve’s own, from the same commit: its maintainers’ and ${fmt(T.vote)} from community votes, counted together as the site does. An independent visualization, not made or endorsed by Left to Solve.</p>`;
}
hud();
resize();
addEventListener('resize', () => { resize(); });
$('more').addEventListener('click', () => { const o = $('hud').classList.toggle('open'); $('more').setAttribute('aria-expanded', String(o)); $('more').setAttribute('aria-label', (o ? 'Less' : 'More') + ' about this tree'); $('more').textContent = o ? 'Less ‹' : 'More ›'; resize(); });
$('newto').addEventListener('click', () => walk(0));
const NAMES = { 3: ['3', 'three names at a time'], 8: ['8', 'the eight topics'], all: ['all', 'every name that fits'] };
const kept = () => { try { const k = localStorage.getItem('lts-tree-labels'); return k in NAMES ? k : '3'; } catch { return '3'; } };
function setNames(to) {
  names = to; $('labels').textContent = `Labels: ${NAMES[to][0]}`;
  $('labels').setAttribute('aria-label', `Labels: ${NAMES[to][0]}, ${NAMES[to][1]}. Press to change.`);
}
$('labels').addEventListener('click', () => { setNames({ 3: '8', 8: 'all', all: '3' }[names]); try { localStorage.setItem('lts-tree-labels', names); } catch { /* private windows */ } draw(); sync(); });
$('reset').addEventListener('click', () => { hidePop(); viewName = 'whole'; baseBox = WORLD; flyTo(home()); });
viewsMenu($('views'), {
  getState,
  groups: [{ label: 'How to read this tree', views: WALK.map((w, k) => ({ name: 'walk-' + (k + 1), title: `${k + 1}. ${w.title}` })) }, { label: 'Views', views: [
    { name: 'whole', title: 'The whole tree', line: 'Known math below, Left to Solve’s problems in the crown' },
    { name: 'open', title: 'Where the open problems are', line: `${BNAME[MOST_OPEN.id]}: ${pct(MOST_OPEN.open, T.open)}% of the open problems` },
    { name: 'roots', title: 'The base', line: 'Known math, branching by what depends on what' } ] }],
});
sharePanel($('share'), { piece: 'lefttosolve-math', title: 'Left to Solve on the tree of math', text: 'Every Left to Solve problem, grown from the math it rests on.', getState, describe });
followAddress(spec, (s) => go(s));
$('loading').hidden = true;
go(readView(location.hash, spec), true);
sync();
if (!reduceMotion && !location.hash.includes('sel=') && !location.hash.includes('walk')) { grow = 0.001; growT0 = performance.now(); frame(); }   // the tree comes up from its root, once
window.__topical = { getState, cam, select: selectKey, draw, hit, sx, sy, P, PBY, F, FIELDS, BR, C, D, posC, onHair, crownAt, home, hubOf: (f) => crownAt((f.a0 + f.a1) / 2, LF * 0.4), wheel: () => { busyUntil = performance.now() + 1e4; }, still: () => !fly && grow >= 1 && !!cache, RB, RX };
