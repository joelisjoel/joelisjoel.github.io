/* Left to Solve on the tree of math (joelisjoel.org/projects/lefttosolve/math/). Exported from the studio's
   research/topical-tree by to_site.py: change it there, not here.
   Base: the foundations tree (research/foundations-tree): 60 ideas from grade school to college in seven
   branches, each pinned to Mathlib. Crown: every Left to Solve problem by its primary field, each field
   grown from the idea it rests on, with the problem's reductions and steps beyond it.
   Colour code (Joel, Dec 24): grey = known foundations, gold = open, green = closed.
   Style: viz/20261226a (viz-kit.css and viewlink.js, pinned copies next to this file). Data: data.js, from ../build.py.
   Addresses: #view=<whole|open|roots>[&sel=<idea id|b-<branch>|f-<field>|p-<problem id>>][&at=x,y,zoom] */
import { readView, keepAddress, followAddress, viewsMenu, sharePanel, linkButton } from './viewlink.js?v=20261227d';

const D = window.TOPICAL;
const $ = (id) => document.getElementById(id);
const fmt = (n) => Number(n).toLocaleString('en-US');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pct = (a, b) => (b && a ? (100 * a / b).toFixed(a / b < 0.1 ? 1 : 0) : '0');
const slug = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const clip = (t, m) => (t.length <= m ? t : t.slice(0, m - 1).replace(/\s+\S*$/, '').replace(/[\s,;:(—–-]+$/, '') + '…');   // cut at a word
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const css = getComputedStyle(document.documentElement);
const GREY = css.getPropertyValue('--grey').trim(), GOLD = css.getPropertyValue('--gold').trim(), GREEN = css.getPropertyValue('--green').trim();
const rgba = (hex, a) => { const v = parseInt(hex.slice(1), 16); return `rgba(${v >> 16},${(v >> 8) & 255},${v & 255},${a})`; };
const UNF_A = 0.6;   // dim gold, for no Lean statement yet: 3.2:1 on the background (WCAG 1.4.11 asks 3:1)
const FG = '#eef0ff', MUTED = '#a3a9c6', DIM = 'rgba(238,240,255,0.5)', SELC = '#ffffff';
const SANS = css.getPropertyValue('--vz-sans').trim() || 'system-ui, sans-serif';

// ---------------------------------------------------------------- data ------
const ORDER = ['logic', 'disc', 'num', 'alg', 'geo', 'ana', 'prob'];
const BNAME = Object.fromEntries(D.branches_found.map((b) => [b.id, b.name])); BNAME.none = 'No field yet';
const LNAME = Object.fromEntries(D.levels.map((l) => [l.id, l.name]));
const SHORT_B = { logic: 'Logic', disc: 'Combinatorics', num: 'Number theory', alg: 'Algebra', geo: 'Geometry', ana: 'Analysis', prob: 'Probability', none: 'No field yet' };
const C = new Map(D.concepts.map((c) => [c.id, c]));
const kids = new Map(D.concepts.map((c) => [c.id, []]));
for (const c of D.concepts) for (const p of c.parents) kids.get(p).push(c.id);
const T = D.total;
const BR = D.branches.map((b) => ({ ...b, sid: 'b-' + b.id }));
const BBY = new Map(BR.map((b) => [b.sid, b]));
const FIELDS = D.fields.map((f) => ({ ...f, sid: 'f-' + slug(f.field) }));
const FBY = new Map(FIELDS.map((f) => [f.sid, f]));
const N = D.nodes, n = N.p.length;
const P = D.problems, PBY = new Map(P.id.map((id, k) => [id, k]));
const MAXD = D.meta.max_depth;

// ---------------------------------------------------------------- layout ----
const LEVEL_R = { roots: 1.0, k5: 2.5, g68: 3.6, hs: 4.7, calc: 5.7, college: 6.9 };
const SHORT_L = { k5: 'Grade school', g68: 'Middle school', hs: 'High school', calc: 'Calculus', college: 'College' };
const RF = 8.1, RP = 9.0, RS = 3.3;          // field hubs, problems, how far reductions and steps reach beyond
const rad = (d) => (d <= 3 ? RP : RP + RS * (1 - Math.exp(-(d - 3) / 9)));
const RX = RP + RS;                           // outer edge of the crown
const NONE_FOOT = [LEVEL_R.college + 0.6, 0];  // "no field yet" grows from the ground at the right
let SY = 1.3;
const deg = Math.PI / 180;
const XU = new Float32Array(n), YU = new Float32Array(n);     // unstretched world positions
const jit = (j) => { let h = (j + 1) * 2654435761 >>> 0; h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; return (h % 1000) / 1000 - 0.5; };
for (let i = 0; i < n; i++) {
  const a = N.a[i] * deg, d = N.d[i];
  let r = d === 1 ? RF - 0.4 : d === 2 ? RF : rad(d);
  if (d >= 4) r += jit(i) * 0.9 * (rad(d + 1) - rad(d));
  XU[i] = r * Math.cos(a); YU[i] = r * Math.sin(a);
}
const ROOTS_S = new Uint8Array(n);            // each node's problem's status (nodes come after their parents)
for (let i = 0; i < n; i++) ROOTS_S[i] = N.d[i] === 3 ? N.s[i] : N.d[i] > 3 ? ROOTS_S[N.p[i]] : 2;
const STEP_Z = 6;                             // from this zoom, reductions and steps show their own status
const KID0 = new Int32Array(n + 1), KIDS = new Int32Array(n);   // children of each node, packed
for (let i = 0; i < n; i++) if (N.p[i] >= 0) KID0[N.p[i] + 1]++;
for (let i = 0; i < n; i++) KID0[i + 1] += KID0[i];
{ const at = KID0.slice(0, n); for (let i = 0; i < n; i++) if (N.p[i] >= 0) KIDS[at[N.p[i]]++] = i; }
function subtree(j) { const out = [], st = [j]; while (st.length) { const u = st.pop(); for (let q = KID0[u]; q < KID0[u + 1]; q++) { out.push(KIDS[q]); st.push(KIDS[q]); } } return out; }
const posC = (c) => [c.r * Math.cos(c.ang), c.r * Math.sin(c.ang)];
const hubOf = (f) => [RF * Math.cos((f.a0 + f.a1) / 2 * deg), RF * Math.sin((f.a0 + f.a1) / 2 * deg)];
const footOf = (f) => (f.grows_from ? posC(C.get(f.grows_from)) : NONE_FOOT);

// world-space paths, rebuilt when the vertical stretch changes
let PATHS = null;
const STEP_A = (D.fields[0].a0 - D.fields[0].a1) / D.fields[0].n;   // one problem's slice of the arc, in degrees
function buildPaths() {
  const fan = [new Path2D(), new Path2D(), new Path2D(), new Path2D()], runs = new Map(), sub = [new Path2D(), new Path2D(), new Path2D(), new Path2D()], own = [null, new Path2D(), new Path2D()];
  const tick = [new Path2D(), new Path2D(), new Path2D(), new Path2D()];
  for (let j = 0; j < n; j++) {
    const d = N.d[j]; if (d < 3) continue;
    const i = N.p[j], s = N.s[j];
    if (d === 3) {
      const rk = i * 4 + s, run = runs.get(rk);          // each field's problems of one status sit side by side on the arc
      if (run) { run.a1 = N.a[j]; run.m++; } else runs.set(rk, { i, s, a0: N.a[j], a1: N.a[j], m: 1 });
      const a = N.a[j] * deg, c = Math.cos(a), sn = Math.sin(a);
      tick[s].moveTo((RP - 0.06) * c, SY * (RP - 0.06) * sn); tick[s].lineTo((RP + 0.06) * c, SY * (RP + 0.06) * sn);
    } else {
      const rs = ROOTS_S[j];
      sub[rs].moveTo(XU[i], SY * YU[i]); sub[rs].lineTo(XU[j], SY * YU[j]);
      own[s].moveTo(XU[i], SY * YU[i]); own[s].lineTo(XU[j], SY * YU[j]);
    }
  }
  for (const { i, s, a0, a1, m } of runs.values()) {   // from the field's dot to its stretch of the arc
    const half = m > 1 ? (a0 - a1) / (m - 1) / 2 : STEP_A / 2, u0 = (a0 + half) * deg, u1 = (a1 - half) * deg, q = Math.max(1, Math.ceil((a0 - a1) / 1.5));
    fan[s].moveTo(XU[i], SY * YU[i]);
    for (let k = 0; k <= q; k++) { const a = u0 + (u1 - u0) * k / q; fan[s].lineTo(RP * Math.cos(a), SY * RP * Math.sin(a)); }
    fan[s].closePath();
  }
  const stems = FIELDS.map((f) => {
    const p = new Path2D(), [x0, y0] = footOf(f), [x1, y1] = hubOf(f), am = (f.a0 + f.a1) / 2 * deg, r0 = Math.hypot(x0, y0);
    const cx = Math.max(r0, 0.6) * Math.cos(am), cy = Math.max(r0, 0.6) * Math.sin(am);
    p.moveTo(x0, SY * y0); p.quadraticCurveTo(cx, SY * cy, x1, SY * y1);
    return p;
  });
  const ribbons = BR.filter((b) => b.id !== 'none').map((b) => {     // a trunk: from its ideas' wedge at college to its crown
    const p = new Path2D(), [s0, s1] = D.sectors[b.id], r0 = LEVEL_R.college + 0.2;
    p.moveTo(r0 * Math.cos(s0), SY * r0 * Math.sin(s0));
    for (let k = 1; k <= 12; k++) { const a = s0 + (s1 - s0) * k / 12; p.lineTo(r0 * Math.cos(a), SY * r0 * Math.sin(a)); }
    for (let k = 0; k <= 24; k++) { const a = (b.a1 + (b.a0 - b.a1) * k / 24) * deg; p.lineTo(RF * Math.cos(a), SY * RF * Math.sin(a)); }
    p.closePath();
    return p;
  });
  PATHS = { fan, sub, own, tick, stems, ribbons };
}

// ---------------------------------------------------------------- camera ----
const cv = $('cv'), mainCtx = cv.getContext('2d');
let ctx = mainCtx;                               // drawing helpers use ctx; the crown cache swaps it
const crownCv = document.createElement('canvas'), crownCtx = crownCv.getContext('2d');
let cache = null, busyUntil = 0, idleT = 0;       // the crown as a bitmap, for smooth pans and zooms
let W = 0, H = 0, DPR = 1;
const cam = { x: 0, y: 6, s: 40 };
const sx = (x) => W / 2 + (x - cam.x) * cam.s, sy = (y) => H / 2 - (SY * y - cam.y) * cam.s;    // y unstretched
const wx = (X) => cam.x + (X - W / 2) / cam.s, wyU = (Y) => (cam.y - (Y - H / 2) / cam.s) / SY;
const MX = () => (W >= 760 ? 3.0 : 0.4);      // room beside the crown for the trunk names (none on phones: the panel lists them)
const WORLD = () => [-RX - MX(), -1.5, RX + MX(), SY * RX + 1.2];
const ROOTS = () => [-LEVEL_R.college - 0.8, -1.4, LEVEL_R.college + 0.8, SY * LEVEL_R.college + 0.6];
function freeRect(withPop = true) {
  const bar = $('controls').querySelector('.vz-row').getBoundingClientRect().top - 10;
  const h = $('hud').getBoundingClientRect(), pop = !$('pop').hidden && withPop ? $('pop').getBoundingClientRect() : null;
  if (W >= 900) return [h.right + 12, 12, (pop ? pop.left : W) - 12, Math.max(120, bar)];
  return [8, h.bottom + 8, W - 8, Math.max(h.bottom + 120, (pop ? pop.top : bar + 10) - 10)];
}
function fitSY() {               // stretch the crown to the shape of the free part of the screen
  const [l, tp, r, bt] = freeRect(false);
  const want = Math.max(1.0, Math.min(2.4, ((bt - tp) / (r - l)) * (2 * RX + 2 * MX()) / (RX + 1.6)));
  if (!PATHS || Math.abs(want - SY) > 0.01) { SY = want; buildPaths(); }
}
function fitBox(b, rect = freeRect()) {
  const [l, tp, r, bt] = rect;
  const s = Math.min((r - l) / (b[2] - b[0]), (bt - tp) / (b[3] - b[1]));
  const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
  return { x: cx - ((l + r) / 2 - W / 2) / s, y: cy + ((tp + bt) / 2 - H / 2) / s, s };
}
const home = () => fitBox(WORLD(), freeRect(false));
let fly = null, raf = 0;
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
  draw();
  if (fly) frame(); else sync();
}

// ------------------------------------------------------------- selection ----
let sel = null, SELSUB = [];    // { kind: 'concept'|'branch'|'field'|'problem', id }; a selected problem's reductions and steps
function ancestors(id) {
  const out = new Set([id]), stack = [id];
  while (stack.length) { const k = stack.pop(); for (const p of C.get(k).parents) if (!out.has(p)) { out.add(p); stack.push(p); } }
  return out;
}
function selFields() {          // the fields a selection lights
  if (!sel) return null;
  if (sel.kind === 'field') return new Set([sel.id]);
  if (sel.kind === 'branch') return new Set(FIELDS.filter((f) => 'b-' + f.branch === sel.id).map((f) => f.sid));
  if (sel.kind === 'problem') { const k = PBY.get(sel.id), fi = N.p[P.i[k]]; return new Set(FIELDS.filter((f) => f.i === fi).map((f) => f.sid)); }
  if (sel.kind === 'concept') return new Set(FIELDS.filter((f) => f.grows_from && ancestors(f.grows_from).has(sel.id)).map((f) => f.sid));
  return null;
}
function litIdeas() {
  if (!sel) return null;
  if (sel.kind === 'concept') return ancestors(sel.id);
  const fs = selFields(), out = new Set();
  for (const sid of fs) { const f = FBY.get(sid); if (f.grows_from) for (const a of ancestors(f.grows_from)) out.add(a); }
  return out;
}

// ---------------------------------------------------------------- drawing ---
let placed = [], FR = [0, 0, 0, 0], branchBoxes = [];
const fits = (a) => !placed.some((b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]);
function label(text, cands, { size = 12, weight = 500, color = FG, tries = 1, force = false, slack = 0.5 } = {}) {
  ctx.font = `${weight} ${size}px ${SANS}`;
  const w = ctx.measureText(text).width, h = size + 4;
  for (const [x, y, sd] of cands) {
    const want = sd > 0 ? x : sd < 0 ? x - w : x - w / 2;
    const x0 = Math.max(FR[0] + 2, Math.min(FR[2] - w - 2, want));
    if (Math.abs(x0 - want) > w * slack || y < 8 || y > H - 8) continue;
    for (let k = 0; k < tries * 2 + 1; k++) {
      const yy = y + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * h * 0.6;
      const box = [x0 - 3, yy - h / 2, x0 + w + 3, yy + h / 2];
      if (!force && !fits(box)) continue;
      placed.push(box);
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(0,1,3,0.9)'; ctx.strokeText(text, x0, yy);
      ctx.fillStyle = color; ctx.fillText(text, x0, yy);
      return box;
    }
    if (force) break;
  }
  return null;
}
const around = (X, Y, r, sd) => [[X + sd * r, Y, sd], [X - sd * r, Y, -sd], [X, Y - r - 5, 0], [X, Y + r + 5, 0]];
function ring(r) { ctx.beginPath(); ctx.ellipse(sx(0), sy(0), r * cam.s, SY * r * cam.s, 0, -Math.PI, 0); }
function worldT() { ctx.setTransform(DPR * cam.s, 0, 0, -DPR * cam.s, DPR * (W / 2 - cam.x * cam.s), DPR * (H / 2 + cam.y * cam.s)); }
function screenT() { ctx.setTransform(DPR, 0, 0, DPR, 0, 0); }
function wedge(f, r0, r1) {      // a field's wedge, in world space
  const p = new Path2D(), a0 = f.a0 * deg, a1 = f.a1 * deg;
  const m = Math.max(2, Math.ceil((f.a0 - f.a1) / 1.5));
  for (let k = 0; k <= m; k++) { const a = a0 + (a1 - a0) * k / m; (k ? p.lineTo.bind(p) : p.moveTo.bind(p))(r1 * Math.cos(a), SY * r1 * Math.sin(a)); }
  for (let k = m; k >= 0; k--) { const a = a0 + (a1 - a0) * k / m; p.lineTo(r0 * Math.cos(a), SY * r0 * Math.sin(a)); }
  p.closePath(); return p;
}
function drawCrown(k, z) {       // world transform set
  const thin = W < 760 ? 2 : 1;     // small screens: thicker, stronger lines, or the gold reads brown
  const lw = (w) => Math.max(w * thin, 0.5) * k * Math.min(2, Math.sqrt(z)), col = (st) => (st >= 2 ? GREEN : GOLD);
  const hd = DPR >= 1.5 ? 2.5 : 1;   // sharp screens draw thin lines with true coverage (1x rounds them up), so they need more alpha
  const fz = Math.max(0.22, Math.min(1, 2 / z));   // the fans, from a field's dot to its problems, fade as you zoom in
  for (const st of [0, 1, 2, 3]) { ctx.fillStyle = rgba(col(st), (st ? 0.78 : 0.45) * fz); ctx.fill(PATHS.fan[st]); }
  if (z >= STEP_Z) {               // close in: each reduction and step in its own status
    ctx.strokeStyle = rgba(GREEN, 0.85); ctx.lineWidth = lw(0.45); ctx.stroke(PATHS.own[2]);
    ctx.strokeStyle = rgba(GOLD, 0.9); ctx.lineWidth = lw(0.45); ctx.stroke(PATHS.own[1]);
  } else {                         // far out: a problem's tree takes the problem's colour
    const subA = [0.2, 0.32, 0.28, 0.28].map((a) => Math.min(0.85, a * thin * hd));
    for (const st of [2, 3, 1, 0]) { ctx.strokeStyle = rgba(col(st), subA[st]); ctx.lineWidth = lw(0.6); ctx.stroke(PATHS.sub[st]); }
  }
  const tickA = [UNF_A, 0.95, 0.9, 0.9];
  for (const st of [0, 1, 2, 3]) { ctx.strokeStyle = rgba(col(st), tickA[st]); ctx.lineWidth = lw(1.3); ctx.stroke(PATHS.tick[st]); }
}
function draw() {
  if (!PATHS) return;
  screenT();
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#000103'; ctx.fillRect(0, 0, W, H);
  placed = []; branchBoxes = [];
  FR = W >= 900 ? [$('hud').getBoundingClientRect().right + 4, 0, $('pop').hidden ? W : $('pop').getBoundingClientRect().left - 4, H] : [0, 0, W, H];
  for (const id of ['hud', 'pop', 'controls']) {
    const el = $(id); if (el.hidden) continue;
    const r = (id === 'controls' ? el.querySelector('.vz-row') : el).getBoundingClientRect();
    if (r.width) placed.push([r.left - 4, r.top - 4, r.right + 4, r.bottom + 4]);
  }
  const FS = selFields(), LI = litIdeas(), small = W < 760, k = 1 / cam.s, z = Math.max(1, cam.s / home().s), dz = Math.max(0.45, Math.min(1, cam.s / home().s));

  // the trunks: each branch's ideas widening into its crown (grey: known math)
  worldT();
  for (const [bi, p] of PATHS.ribbons.entries()) {
    const b = BR.filter((q) => q.id !== 'none')[bi], on = sel && sel.kind === 'branch' && sel.id === b.sid;
    ctx.fillStyle = rgba(GREY, on ? 0.16 : 0.065); ctx.fill(p);
  }
  // the crown: gold open, green closed. 223,000 lines are slow to draw, so they go to a bitmap once per
  // resting view, and moving views show that bitmap scaled until the camera settles
  const key = [cam.x, cam.y, cam.s, SY, W, H, DPR, selKey()].join();
  const busy = !!fly || !!drag || performance.now() < busyUntil;
  if (!cache || (!busy && cache.key !== key)) {
    ctx = crownCtx; crownCv.width = cv.width; crownCv.height = cv.height;
    worldT(); drawCrown(k, z);
    if (FS) {
      screenT(); ctx.fillStyle = 'rgba(0,1,3,0.66)'; ctx.fillRect(0, 0, W, H);
      worldT(); ctx.save();
      const clip = new Path2D();
      for (const sid of FS) clip.addPath(wedge(FBY.get(sid), RF - 0.05, RX + 0.6));
      ctx.clip(clip); drawCrown(k, z); ctx.restore();
      ctx.strokeStyle = rgba(SELC, 0.7); ctx.lineWidth = 1.2 * k;
      for (const sid of FS) ctx.stroke(wedge(FBY.get(sid), RP - 0.25, RX + 0.1));
    }
    ctx = mainCtx;
    cache = { key, cam: { ...cam }, W, H };
  }
  if (cache.key !== key) { clearTimeout(idleT); idleT = setTimeout(() => { if (!fly && !drag) draw(); }, 180); }
  { const a = cam.s / cache.cam.s, bx = W / 2 - a * cache.W / 2 + (cache.cam.x - cam.x) * cam.s, by = H / 2 - a * cache.H / 2 - (cache.cam.y - cam.y) * cam.s;
    ctx.setTransform(a, 0, 0, a, DPR * bx, DPR * by); ctx.drawImage(crownCv, 0, 0); }
  // school levels as rings, and the ground
  screenT(); ctx.lineWidth = 1; ctx.strokeStyle = rgba(GREY, 0.16);
  for (const lv of Object.keys(SHORT_L)) { ring(LEVEL_R[lv]); ctx.stroke(); }
  ctx.strokeStyle = rgba(GREY, 0.3); ctx.beginPath(); ctx.moveTo(sx(-LEVEL_R.college - 0.5), sy(0)); ctx.lineTo(sx(NONE_FOOT[0] + 0.2), sy(0)); ctx.stroke();
  // links between ideas
  for (const c of D.concepts) {
    const [x1, y1] = posC(c);
    for (const pid of c.parents) {
      const p = C.get(pid), [x0, y0] = posC(p), on = LI && LI.has(c.id) && LI.has(pid), same = p.branch === c.branch || pid === 'logic';
      ctx.strokeStyle = on ? SELC : GREY; ctx.globalAlpha = on ? 0.9 : LI ? 0.1 : same ? 0.55 : 0.15; ctx.lineWidth = on ? 2 : same ? 1.4 : 1;
      const mr = Math.hypot(x0, y0), mx = mr * Math.cos(c.ang), my = mr * Math.sin(c.ang);
      ctx.beginPath(); ctx.moveTo(sx(x0), sy(y0)); ctx.quadraticCurveTo(sx(mx), sy(my), sx(x1), sy(y1)); ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  // stems: from the idea each field grows from up to the field
  worldT();
  for (const [fi, f] of FIELDS.entries()) {
    const on = FS && FS.has(f.sid);
    ctx.strokeStyle = on ? SELC : GREY; ctx.globalAlpha = on ? 0.85 : FS ? 0.12 : 0.42;
    ctx.lineWidth = (0.8 + 0.9 * Math.log10(f.n + 1)) * k; ctx.lineCap = 'round'; ctx.stroke(PATHS.stems[fi]);
  }
  ctx.globalAlpha = 1;
  screenT();
  // a selected problem: its place, ringed
  if (sel && sel.kind === 'problem') {
    const j = P.i[PBY.get(sel.id)], X = sx(XU[j]), Y = sy(YU[j]), hb = N.p[j];
    ctx.strokeStyle = SELC; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(sx(XU[hb]), sy(YU[hb])); ctx.lineTo(X, Y); ctx.stroke();
    ctx.beginPath(); ctx.arc(X, Y, 7, 0, 2 * Math.PI); ctx.stroke();
    for (const pass of [0, 1]) for (const u of SELSUB) {   // its own reductions and steps, each in its own status, on a dark halo
      const pu = N.p[u];
      ctx.strokeStyle = pass ? (N.s[u] >= 2 ? GREEN : GOLD) : 'rgba(0,1,3,0.9)'; ctx.lineWidth = pass ? 2 : 6;
      ctx.beginPath(); ctx.moveTo(sx(XU[pu]), sy(YU[pu])); ctx.lineTo(sx(XU[u]), sy(YU[u])); ctx.stroke();
    }
    for (const u of SELSUB) { ctx.fillStyle = N.s[u] >= 2 ? GREEN : GOLD; ctx.strokeStyle = SELC; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(sx(XU[u]), sy(YU[u]), 4, 0, 2 * Math.PI); ctx.fill(); ctx.stroke(); }
  }
  // field hubs and ideas
  for (const f of FIELDS) {
    const [x, y] = hubOf(f), X = sx(x), Y = sy(y), on = FS && FS.has(f.sid), r = (2 + Math.min(4, Math.log10(f.n + 1))) * dz;
    ctx.beginPath(); ctx.arc(X, Y, r, 0, 2 * Math.PI); ctx.fillStyle = on ? SELC : GREY; ctx.fill();
    placed.push([X - r, Y - r, X + r, Y + r]);
  }
  for (const c of D.concepts) {
    const [x, y] = posC(c), X = sx(x), Y = sy(y), on = LI && LI.has(c.id), top = sel && sel.kind === 'concept' && sel.id === c.id, r = (top || c.id === 'logic' ? 7 : 5) * dz;
    ctx.beginPath(); ctx.arc(X, Y, r, 0, 2 * Math.PI);
    ctx.fillStyle = GREY; ctx.globalAlpha = LI && !on ? 0.35 : 1; ctx.fill(); ctx.globalAlpha = 1;
    ctx.lineWidth = top ? 2.5 : 2; ctx.strokeStyle = top ? SELC : on ? FG : '#000103'; ctx.stroke();
    placed.push([X - r - 1, Y - r - 1, X + r + 1, Y + r + 1]);
  }
  // labels: the selection, trunk names, the ring axis, ideas, then the bigger fields
  if (small && $('hud').classList.contains('open')) return;   // the open panel covers a phone's tree
  const out = (a) => (Math.cos(a) < -0.25 ? -1 : 1);
  if (sel) {
    if (sel.kind === 'concept') { const c = C.get(sel.id), [x, y] = posC(c); label(c.label, [[sx(x) + 11, sy(y), 1]], { size: 14, weight: 700, color: SELC, force: true }); }
    if (sel.kind === 'field') { const f = FBY.get(sel.id), [x, y] = hubOf(f); label(`${f.field} · ${fmt(f.n)}`, [[sx(x), sy(y) + 16, 0]], { size: 14, weight: 700, color: SELC, force: true }); }
    if (sel.kind === 'problem') { const j = P.i[PBY.get(sel.id)]; label(clip(P.ti[PBY.get(sel.id)], small ? 34 : 56), [[sx(XU[j]) + 10, sy(YU[j]), 1], [sx(XU[j]) - 10, sy(YU[j]), -1]], { size: 13, weight: 700, color: SELC, force: true, slack: small ? 1 : 0.5 }); }
  }
  for (const b of BR) {          // trunk names outside the crown, with their closed share
    const am = (b.a0 + b.a1) / 2 * deg, r = RX + 0.35, X = sx(r * Math.cos(am)), Y = sy(r * Math.sin(am));
    const on = sel && sel.kind === 'branch' && sel.id === b.sid, sd = Math.cos(am) < -0.35 ? -1 : Math.cos(am) > 0.35 ? 1 : 0;
    const o = { size: small ? 11 : 13, weight: 650, color: on ? SELC : FG, tries: 2, force: small, slack: small ? 1 : 0.5 };   // phones: every name, pushed inward if it must be
    const name = SHORT_B[b.id], low = Math.sin(am) < 0.2;
    const cands = [[X, Y - 8, sd], [X, Y - 22, sd], [X + (sd || 1) * 8, Y - 8, sd || 1]];
    if (low) cands.push([sx(RX * Math.cos(am)) - sd * 30, sy(0) + 16, 0], [sx(RX * Math.cos(am)) - sd * 30, sy(0) + 52, 0]);
    const box = label(name, cands, o);
    if (box) {        // phones show the name only; the panel has the counts
      const b2 = small ? null : label(`${fmt(b.n)} · ${pct(b.closed, b.n)}% closed`, [[sd > 0 ? box[0] + 3 : sd < 0 ? box[2] - 3 : (box[0] + box[2]) / 2, box[3] + 8, sd]], { size: small ? 10.5 : 11.5, color: MUTED, tries: 0 });
      branchBoxes.push([b.sid, [box[0], box[1], Math.max(box[2], b2 ? b2[2] : 0), b2 ? b2[3] : box[3]]]);
    }
  }
  const ticks = [];
  Object.keys(SHORT_L).forEach((lv, i) => {
    const X = sx(-LEVEL_R[lv]), Y = sy(0), box = label(SHORT_L[lv], [[X, Y + 12 + (i % 2) * 16, 0]], { size: 11, color: MUTED, tries: 0 });
    ticks.push({ X, Y, box });
  });
  for (const t of ticks) {
    const end = t.box ? t.box[1] + 1 : t.Y + 4;
    ctx.strokeStyle = MUTED; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(t.X, t.Y); ctx.lineTo(t.X, end); ctx.stroke();
  }
  const lvI = (c) => D.levels.findIndex((l) => l.id === c.level);
  const want = [...D.concepts].sort((p, q) => (LI ? LI.has(q.id) - LI.has(p.id) : 0) || lvI(p) - lvI(q));
  for (const c of want) {
    if (sel && sel.kind === 'concept' && sel.id === c.id) continue;
    const [x, y] = posC(c);
    label(c.label, around(sx(x), sy(y), (c.id === 'logic' ? 7 : 5) + 4, out(c.ang)), { size: small ? 11 : 12, color: LI && !LI.has(c.id) ? DIM : FG, tries: 1 });
  }
  for (const f of [...FIELDS].sort((p, q) => q.n - p.n)) {
    if (sel && sel.kind === 'field' && sel.id === f.sid) continue;
    if (f.n < 300 && z < 2.5) continue;
    const [x, y] = hubOf(f), X = sx(x), Y = sy(y);
    label(f.field, [[X, Y + 14, 0], [X + 8, Y, 1], [X - 8, Y, -1]], { size: small ? 10.5 : 11.5, color: FS && !FS.has(f.sid) ? DIM : MUTED, tries: 1 });
  }
}

// ---------------------------------------------------------------- popovers --
const GLOSS = {
  colours: '<b>Colours</b>: grey is known math, the ideas this tree is built from. Gold is open: a problem, reduction or step not yet closed (dim gold: a problem with no Lean statement yet). Green is closed.',
  closed: '<b>Closed</b>: on Left to Solve, a problem with a Lean proof, or with a reduction whose every step is closed (proved), or one the site lists as settled elsewhere.',
  review: '<b>Review</b>: Left to Solve’s own check, after Lean’s, that a Lean statement says what the problem says. Confirmed: it does. Already known: it was settled in the literature before. Flagged: it says something else. The site’s maintainers review, and so does the community, by vote; only a maintainer can confirm.',
  field: '<b>Field</b>: Left to Solve’s label for a problem’s area of math. Most follow the Mathematics Subject Classification (MSC 2020); MathOverflow questions get one from their tags. A problem with several fields hangs from its first.',
  steps: '<b>Reductions and steps</b>: a reduction splits a problem into smaller claims, its steps. Each counts as its own open or closed piece of work.',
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
    ${facts([['Layers under it', fmt(c.depth)], ['Builds on', fmt(c.parents.length)], ['Problems above it', fmt(probs)]])}
    ${c.parents.length ? `<p class="chips">Builds on: ${c.parents.map(ideaBtn).join(', ')}</p>` : ''}
    ${ks.length || fs.length ? `<p class="chips">Leads to: ${[...ks.map(ideaBtn), ...fs.map((f) => fieldBtn(f) + ' (field)')].join(', ')}</p>` : ''}
    <p>${where}</p>
    ${acts()}${gloss(['colours', 'layers', 'mathlib'])}`;
}
function branchHTML(b) {
  const fs = FIELDS.filter((f) => f.branch === b.id).sort((p, q) => q.n - p.n), maxn = Math.max(...fs.map((f) => f.n));
  return `<p class="kind">A trunk · ${b.id === 'none' ? 'problems with no field' : 'a topic'}</p><h2>${esc(b.id === 'none' ? 'No field yet' : BNAME[b.id])}</h2>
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
    <p class="chips">Trunk: <button type="button" class="linkish" data-sel="b-${esc(f.branch)}">${esc(f.branch === 'none' ? 'No field yet' : BNAME[f.branch])}</button></p>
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
  const k = PBY.get(id), j = P.i[k], s = N.s[j], f = FIELDS.find((q) => q.i === N.p[j]);
  return `<p class="kind">A problem · ${esc(f.field)}</p><h2>${esc(P.ti[k])}</h2>
    <p class="sub"><span style="color:${s >= 2 ? GREEN : GOLD}">●</span> ${PSTATUS[s]}</p>
    ${s === 2 ? `<p class="verdict">${VERDICT[P.r[k]]}</p>` : ''}
    ${facts([['Reductions + steps', fmt(P.k[k])]])}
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
function sectorBox(a) {            // a field's or trunk's part of the crown
  const pts = [];
  for (const dg of [a.a0, (a.a0 + a.a1) / 2, a.a1]) for (const r of [RF - 0.3, RX + 0.6]) pts.push([r * Math.cos(dg * deg), SY * r * Math.sin(dg * deg)]);
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), pad = 0.4;
  return [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) + pad, Math.max(...ys) + pad];
}
const MOST_OPEN = BR.filter((b) => b.id !== 'none').sort((p, q) => q.open - p.open)[0];
const OPEN = () => sectorBox(MOST_OPEN);
function selBox() {
  if (sel.kind === 'concept') { const [x, y] = posC(C.get(sel.id)); const r = 1.6; return [x - r * 1.6, SY * y - r, x + r * 1.6, SY * y + r]; }
  if (sel.kind === 'problem') { const j = P.i[PBY.get(sel.id)], x = XU[j], y = SY * YU[j]; return [x - 1.2, y - 0.9, x + 1.2, y + 0.9]; }
  return sectorBox(sel.kind === 'field' ? FBY.get(sel.id) : BBY.get(sel.id));
}
function selView() { const v = fitBox(selBox()), h = home(); return { ...v, s: Math.max(h.s * (W < 760 ? 0.7 : 1), Math.min(v.s, h.s * 25)) }; }
function flyToSel() { flyTo(selView()); }
function select(kind, id, flyToo = false) {
  leaveWalk();
  sel = { kind, id };
  SELSUB = kind === 'problem' ? subtree(P.i[PBY.get(id)]) : [];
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
const NUM = BBY.get('b-num'), NUMF = FIELDS.filter((f) => f.branch === 'num').sort((p, q) => q.n - p.n)[0];
const isOpen = (id) => PBY.has(id) && N.s[P.i[PBY.get(id)]] < 2, isFlagged = (id) => PBY.has(id) && [3, 6].includes(P.r[PBY.get(id)]);
const WALK = [
  { title: 'Grey: the math we know', cam: () => fitBox(ROOTS()),
    html: () => `<p>Start at the ground. These ${D.concepts.length} grey dots are ideas taught from grade school to college, from counting near the middle to calculus and beyond at the edge.</p>
      <p>Each is pinned to its definition or theorem in Mathlib, the library of math that Lean, a proof-checking language, has already checked.</p>` },
  { title: 'Trunks: one topic each', sel: 'b-num', cam: () => selView(),
    html: () => `<p>Ideas on one topic make a trunk, and a trunk’s crown is its Left to Solve problems. This is <b>${esc(BNAME.num)}</b>, with ${fmt(NUM.n)} problems, the most of any trunk.</p>
      <p>Each field grows from the idea it rests on. The biggest one here, ${esc(NUMF.field)}, grows from “${esc(C.get(NUMF.grows_from).label)}”, then fans out into its problems, closed ones first.</p>` },
  { title: 'Gold: still open', sel: isOpen(EX_OPEN) ? 'p-' + EX_OPEN : null, cam: () => (sel ? selView() : fitBox(OPEN())),
    html: () => (isOpen(EX_OPEN) ? `<p>One gold problem, Erdős problem 1052: are there only finitely many unitary perfect numbers? Those are numbers like 60, equal to the sum of their smaller divisors that share no factor with what is left over.</p>
      <p>The lines beyond it are the smaller claims AI agents have split it into: ${fmt(P.k[PBY.get(EX_OPEN)])} reductions and steps so far. The question is still open.</p>`
      : `<p>Gold problems are open: no one has closed them yet. The lines beyond them are the smaller claims AI agents have split them into.</p>`) },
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
  sel = null; SELSUB = [];
  if (st.sel) { const kd = kindOf(st.sel), id = kd === 'problem' ? st.sel.slice(2) : st.sel; sel = { kind: kd, id }; if (kd === 'problem') SELSUB = subtree(P.i[PBY.get(id)]); }
  walkAt = k; viewName = 'walk-' + (k + 1);
  if ($('hud').classList.contains('open')) $('more').click();
  showPop(`<p class="kind">How to read this tree · ${k + 1} of ${WALK.length}</p><h2>${st.title}</h2>${st.html()}
    <p class="acts steps">${k ? `<button type="button" class="vz-act" data-walk="${k - 1}">‹ Back</button>` : ''}${k < WALK.length - 1 ? `<button type="button" class="vz-act" data-walk="${k + 1}">Next ›</button>` : '<button type="button" class="vz-act" data-walk="end">Explore the tree</button>'}</p>`);
  $('pop').scrollTop = 0;
  const cam1 = st.cam(); if (ms !== null) flyTo(cam1, ms);
  sync();
}
$('popbody').addEventListener('click', (e) => { const b = e.target.closest('[data-walk]'); if (!b) return; if (b.dataset.walk === 'end') hidePop(); else { walk(+b.dataset.walk); const nx = $('popbody').querySelectorAll('[data-walk]'); nx[nx.length - 1].focus({ preventScroll: true }); } });
document.addEventListener('keydown', (e) => {
  if (walkAt < 0 || e.target.closest && e.target.closest('.vz-sheet')) return;
  if (e.key === 'ArrowRight' && walkAt < WALK.length - 1) walk(walkAt + 1);
  if (e.key === 'ArrowLeft' && walkAt > 0) walk(walkAt - 1);
});

// --------------------------------------------------------------- addresses --
const spec = { views: ['whole', 'open', 'roots', ...WALK.map((_, k) => 'walk-' + (k + 1))], aliases: { walk: 'walk-1' }, at: [[-16, 16], [-4, 34], [0.2, 60]], sel: selOK };
let viewName = 'whole', baseBox = WORLD;
function getState() {
  const s = { view: viewName };
  if (sel && walkAt < 0) s.sel = selKey();
  if (!fly) {
    const h = home(), v = walkAt >= 0 ? WALK[walkAt].cam() : fitBox(baseBox());
    if (Math.abs(cam.x - v.x) * cam.s > 4 || Math.abs(cam.y - v.y) * cam.s > 4 || Math.abs(cam.s / v.s - 1) > 0.02) s.at = [cam.x, cam.y / SY, cam.s / h.s];
  }
  return s;
}
const sync = keepAddress(getState);
function go(s, first = false) {
  const wk = /^walk-(\d)$/.exec(s.view);
  if (wk && !s.sel) {
    walk(+wk[1] - 1, s.at ? null : first ? 0 : 1100);
    if (s.at) flyTo({ x: s.at[0], y: s.at[1] * SY, s: s.at[2] * home().s }, first ? 0 : 900);
    return;
  }
  if (wk) s = { ...s, view: 'whole' };
  leaveWalk();
  viewName = s.view; baseBox = s.view === 'open' ? OPEN : s.view === 'roots' ? ROOTS : WORLD;
  if (s.sel) selectKey(s.sel, false); else { $('pop').hidden = true; sel = null; }     // first, so the view fits beside its card
  const phoneSel = s.sel && W < 760;    // on a phone the card covers most of the screen: show the selection, not the whole tree
  const target = s.at ? { x: s.at[0], y: s.at[1] * SY, s: s.at[2] * home().s } : phoneSel ? selView() : fitBox(baseBox());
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
function hit(X, Y) {
  for (const [sid, b] of branchBoxes) if (X >= b[0] && X <= b[2] && Y >= b[1] && Y <= b[3]) return sid;
  let best = null, bd = 16;
  for (const c of D.concepts) { const [x, y] = posC(c), d = Math.hypot(sx(x) - X, sy(y) - Y); if (d < bd) { bd = d; best = c.id; } }
  if (best) return best;
  for (const f of FIELDS) { const [x, y] = hubOf(f); if (Math.hypot(sx(x) - X, sy(y) - Y) < 10) return f.sid; }
  const x = wx(X), y = wyU(Y), r = Math.hypot(x, y), a = Math.atan2(y, x) / deg;
  if (y < 0 || r < RP - 0.45 || r > RX + 0.3) return null;
  const f = FIELDS.find((q) => a <= q.a0 + 0.09 && a >= q.a1 - 0.09);
  if (!f) return null;
  if (Math.abs(r - RP) * cam.s < 14) {           // on the problems' arc: the nearest problem in angle
    let lo = 0, hi = P.i.length - 1;                // problem nodes run from 180° down to 0°
    while (lo < hi) { const m = (lo + hi) >> 1; if (N.a[P.i[m]] > a) lo = m + 1; else hi = m; }
    let bestk = lo, bestd = Infinity;
    for (const k2 of [lo - 1, lo, lo + 1]) if (k2 >= 0 && k2 < P.i.length) { const d = Math.abs(N.a[P.i[k2]] - a); if (d < bestd) { bestd = d; bestk = k2; } }
    if (bestd * deg * RP * cam.s < 12) return 'p-' + P.id[bestk];
  }
  return f.sid;
}
function tap(X, Y) {
  const h = hit(X, Y), now = performance.now(), dbl = now - lastTap < 320;
  lastTap = now;
  if (h) selectKey(h, dbl || W < 760);   // a phone's card covers the tree, so go to what was tapped
  else if (dbl) { hidePop(); flyTo(home()); }
  else if (sel) hidePop();
}

// ------------------------------------------------------------------- setup --
function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  const first = !W;
  W = innerWidth; H = innerHeight;
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  fitSY();
  if (first) Object.assign(cam, home());
  draw();
}
function hud() {
  const m = D.meta, day = (s) => new Date(s.slice(0, 10) + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  $('eyebrow').textContent = `Left to Solve ${day(m.lts_date)} · Mathlib ${day(m.mathlib_date)}`;
  const sw = (c, a = 1) => `<i style="background:${rgba(c, a)}"></i>`;
  $('key').innerHTML = [
    [sw(GREY), D.concepts.length, 'ideas, grade school to college: known math, each pinned to Mathlib'],
    [sw(GOLD), fmt(T.open), 'open problems, stated in Lean'],
    [sw(GOLD, UNF_A), fmt(T.unf), 'open, with no Lean statement yet'],
    [sw(GREEN), fmt(T.closed), `closed: ${fmt(T.proved)} proved, ${fmt(T.settled)} settled elsewhere`],
  ].map(([i, b, s]) => `<li>${i}<b>${b}</b><span>${s}</span></li>`).join('');
  const maxn = Math.max(...BR.map((b) => b.n));
  $('trunks').innerHTML = BR.map((b) => `<li><button type="button" data-sel="${b.sid}"><span class="nm">${esc(b.id === 'none' ? 'No field yet' : BNAME[b.id])}</span><span class="pc">${fmt(b.n)} · ${pct(b.closed, b.n)}%</span>${bar(b, maxn)}</button></li>`).join('');
  // what the trunks show: computed, never typed
  const real = BR.filter((b) => b.id !== 'none');
  const most = [...real].sort((p, q) => q.open - p.open)[0];
  const byC = [...real].sort((p, q) => q.closed / q.n - p.closed / p.n), hiC = byC[0], loC = byC[byC.length - 1];
  const perP = (b) => (b.work / b.n).toFixed(1), leastW = [...real].filter((b) => b.n >= 5000).sort((p, q) => p.work / p.n - q.work / q.n)[0];   // among the big trunks
  const nm = (b) => BNAME[b.id];
  $('finds').innerHTML = [
    `<b>${nm(most)}</b> has ${pct(most.n, T.n)}% of the problems but ${pct(most.open, T.open)}% of the open ones (${fmt(most.open)} of ${fmt(T.open)}), and ${pct(most.work, T.work)}% of all reductions and steps.`,
    `Closed share by trunk runs from ${pct(hiC.closed, hiC.n)}% in <b>${nm(hiC)}</b> to ${pct(loC.closed, loC.n)}% in <b>${nm(loC)}</b> (site: ${pct(T.closed, T.n)}%).`,
    `<b>Green doesn’t always mean answered.</b> ${fmt(T.proved)} proofs passed Left to Solve’s Lean check. Of the ${fmt(reviewed(T))} reviewed so far (${pct(reviewed(T), T.proved)}%), ${fmt(T.confirmed)} are confirmed, ${fmt(T.known)} were already known, and ${fmt(T.flagged)} are flagged: the Lean statement says something else.`,
    `Work per problem: ${perP(most)} reductions and steps in <b>${nm(most)}</b>, ${perP(leastW)} in <b>${nm(leastW)}</b>.`,
  ].map((s) => `<li>${s}</li>`).join('');
  $('trunks').addEventListener('click', (e) => { const b = e.target.closest('[data-sel]'); if (b) selectKey(b.dataset.sel, true); });
  $('abouttext').innerHTML = `<p><b>How to read it.</b> The base is the foundations tree: ${D.concepts.length} ideas from grade school (inner ring) to college (outer ring), in seven topical trunks, each pinned to its definition or theorem in <a href="https://github.com/leanprover-community/mathlib4/tree/${m.mathlib}" target="_blank" rel="noopener">Mathlib at ${m.mathlib.slice(0, 7)}</a>, the version Left to Solve checks proofs against. Each grey stem runs from an idea to a Left to Solve field that grows from it; the field fans out into its problems on the arc, closed ones first, then open, then those with no Lean statement yet. Beyond the arc are the problems’ reductions and steps.</p>
    <p><b>Colours</b>: grey is known math, gold is open, green is closed. A problem’s field is the first one Left to Solve gives it. Which idea a field grows from is our choice, not Left to Solve’s.</p>
    <p><b>Data</b>: Left to Solve at commit ${esc(m.lts_commit)} (${day(m.lts_date)}), ${fmt(T.n)} problems. Closed means proved on the site (a Lean proof, or a reduction whose every step is closed) or settled elsewhere, as the site lists it. Review verdicts are Left to Solve’s own, from the same commit: its maintainers’ and ${fmt(T.vote)} from community votes, counted together as the site does. An independent visualization, not made or endorsed by Left to Solve.</p>`;
}
hud();
resize();
addEventListener('resize', () => { resize(); });
$('more').addEventListener('click', () => { const o = $('hud').classList.toggle('open'); $('more').setAttribute('aria-expanded', String(o)); $('more').textContent = o ? 'Less ‹' : 'More ›'; resize(); });
$('newto').addEventListener('click', () => walk(0));
$('reset').addEventListener('click', () => { hidePop(); viewName = 'whole'; baseBox = WORLD; flyTo(home()); });
viewsMenu($('views'), {
  getState,
  groups: [{ label: 'How to read this tree', views: WALK.map((w, k) => ({ name: 'walk-' + (k + 1), title: `${k + 1}. ${w.title}` })) }, { label: 'Views', views: [
    { name: 'whole', title: 'The whole tree', line: 'Known math at the base, Left to Solve’s problems in the crown' },
    { name: 'open', title: 'Where the open problems are', line: `${BNAME[MOST_OPEN.id]}: ${pct(MOST_OPEN.open, T.open)}% of the open problems` },
    { name: 'roots', title: 'The base', line: 'The ideas, grade school to college' } ] }],
});
sharePanel($('share'), { piece: 'lefttosolve-math', title: 'Left to Solve on the tree of math', text: 'Every Left to Solve problem, grown from the math it rests on.', getState, describe });
followAddress(spec, (s) => go(s));
$('loading').hidden = true;
go(readView(location.hash, spec), true);
sync();
window.__topical = { getState, cam, select: selectKey, draw, hit, sx, sy, XU, YU, P, posC, C, hubOf, wheel: () => { busyUntil = performance.now() + 1e4; }, FIELDS, BR };
