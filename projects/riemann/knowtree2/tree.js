// Knowledge tree 2 · statements: the knowledge tree one level below files. Every statement
// (declaration) of the proof hangs under the last result that every chain of uses from the
// theorem to it passes through (the dominator tree), drawn as an icicle: the theorem on top,
// each bar as wide as the Lean it carries. Data: data/tree.json (the latest community commit,
// with its comparison to the Nov 25 edition), built by video/riemann/data-tools/lemmatree.py
// in dendroslabs.github.io.
import { LANDMARKS } from './landmarks.js?v=20261230a';
const V = '20261214a';
const DATA = '/projects/riemann/knowtree2/data/';
const $ = (id) => document.getElementById(id);
const fmt = (n) => Math.round(n).toLocaleString('en-US');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const pctOf = (a, b) => Math.round((100 * a) / b);
const plural = (n, one, many = one + 's') => `${fmt(n)} ${n === 1 ? one : many}`;
const DPR = Math.min(2, window.devicePixelRatio || 1);
const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
const MONO = 'ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace';

const KNOW = { gold: ['#ffcc47', 'The result'], orange: ['#ff6b1f', 'New argument'], green: ['#4df27a', 'Known, new file'], blue: ['#4d8cff', 'Known theory'], grey: ['#8d929c', 'No note'] };
const KINDS = { r: ['The theorem', '#ffcc47'], t: ['Theorem', '#27f2ff'], d: ['Definition', '#b9a8ff'], y: ['Type', '#4df27a'], i: ['Instance', '#8d929c'] };
const KIND_SAY = {
  t: 'a claim together with its proof.',
  d: 'gives a name to a new object, number or function.',
  y: 'a kind of object, such as a structure or a class, with the fields every such object has.',
  i: 'a fact Lean finds by itself whenever it needs it, such as “this set of numbers can be added”.',
};
const FLOORS = [['School', '#5fd4ff'], ['College', '#7f9cff'], ['PhD', '#b98cff'], ['Research', '#f07ad9'], ['Frontier', '#ff5f64'], ['The theorem', '#ffffff'], ['Not rated', '#8d929c']];
const floorGroup = (name) => ({ College: 1, PhD: 2, Research: 3, Frontier: 4, 'The theorem': 5 }[name] ?? 0);
// a file's floor: -1 is the ground (not mathematics, drawn with School), -2 not rated
const floorIdx = (f) => (T.ffloor[f] === -2 ? 6 : floorGroup(T.floors[T.ffloor[f]]));
const floorName = (f) => (T.ffloor[f] === -2 ? 'Not rated' : T.ffloor[f] === -1 ? 'Ground (not mathematics)' : T.floors[T.ffloor[f]]);
const catOf = (f) => T.cats[T.fcat[f]] || { key: 'grey', label: 'No note on the literature' };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const day = (iso) => { const [y, m, d] = iso.split('-').map(Number); return `${MONTHS[m - 1]} ${d}, ${y}`; };
const dayShort = (iso) => { const [, m, d] = iso.split('-').map(Number); return `${MONTHS[m - 1]} ${d}`; };

let T = null, N = 0, docs = null, docsP = null;
let depth, size, wsum, md, X0, X1, kids, SHORT, trunkSet, branch, argRoot, fileNodes, onTrunk, isLit, hasLit;
let PAL = [], CI = null, mode = 'know';
// lit: what is lit up: null, { file: f }, { set: 'args' } (every self-contained argument) or { set: 'tools' } (the shared tools on the trunk)
// LM: the landmark lemmas, from the top of the tree down, each { i, who, year, idea, also, … }; lmAt: statement → its place in LM;
// marks: what the last draw put on screen, [{ x, y, ks }], where ks holds one place in LM, or several that touch
let LM = [], lmAt = new Map(), marks = [];
let lmSort = 'top';                      // the list's order: 'top' (from the theorem down) or 'year'
let sel = -1, hov = -1, focus = 0, lit = null, walkAt = -1, steps = [];
const cv = $('map'), ctx = cv.getContext('2d');
let W = 0, H = 0, CW = 6.6;
const box = { l: 0, r: 0, t: 0, b: 0 };
let view = { a: 0, b: 1, d0: 0, rh: 18 }, anim = null, dirty = true;

// ------------------------------------------------------------------ data ----
async function getJSON(url, onprog) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  if (!onprog || !r.body) return r.json();
  const rd = r.body.getReader(), parts = [];
  let got = 0;
  for (;;) {
    const { done, value } = await rd.read();
    if (done) break;
    parts.push(value); got += value.length; onprog(got);
  }
  const buf = new Uint8Array(got);
  let o = 0;
  for (const p of parts) { buf.set(p, o); o += p.length; }
  return JSON.parse(new TextDecoder().decode(buf));
}

function prep() {
  N = T.n.length;
  const p = T.p, s = T.s;
  depth = new Int16Array(N); size = new Int32Array(N).fill(1); wsum = new Float64Array(N); md = new Int16Array(N);
  for (let i = 1; i < N; i++) depth[i] = depth[p[i]] + 1;
  for (let i = N - 1; i >= 0; i--) {
    wsum[i] += s[i]; md[i] = Math.max(md[i], depth[i]);
    if (i) { size[p[i]] += size[i]; wsum[p[i]] += wsum[i]; md[p[i]] = Math.max(md[p[i]], md[i]); }
  }
  kids = Array.from({ length: N }, () => []);
  for (let i = 1; i < N; i++) kids[p[i]].push(i);
  X0 = new Float64Array(N); X1 = new Float64Array(N); X1[0] = 1;
  for (let i = 0; i < N; i++) {          // preorder: a parent is placed before its children
    let x = X0[i];
    const span = X1[i] - X0[i], w = wsum[i] || 1;
    for (const k of kids[i]) { X0[k] = x; x += span * wsum[k] / w; X1[k] = x; }
  }
  SHORT = T.n.map((n, i) => (i === 0 ? n : n.slice(n.lastIndexOf('.') + 1)));
  trunkSet = new Set(T.trunk);
  branch = new Int32Array(N).fill(-1);
  for (let i = 1; i < N; i++) branch[i] = trunkSet.has(i) ? -1 : trunkSet.has(p[i]) ? i : branch[p[i]];
  const isArg = new Set(T.args);
  argRoot = new Int32Array(N).fill(-1);
  for (let i = 1; i < N; i++) argRoot[i] = isArg.has(i) ? i : argRoot[p[i]];
  fileNodes = new Map();
  for (let i = 1; i < N; i++) {
    if (!fileNodes.has(T.f[i])) fileNodes.set(T.f[i], []);
    fileNodes.get(T.f[i]).push(i);
  }
  onTrunk = [];                          // shared tools: single statements hanging right under a trunk result
  for (const t of T.trunk) for (const k of kids[t]) if (size[k] === 1) onTrunk.push(k);
  isLit = new Uint8Array(N); hasLit = new Uint8Array(N);
  LM = LANDMARKS.map((l, o) => ({ ...l, o, i: T.n.indexOf(l.id), all: [l, ...(l.also || [])].flatMap((x) => names(x.who)) })).filter((l) => l.i > 0 || console.warn(`landmark not in the tree: ${l.id}`));
  LM.sort((a, b) => depth[a.i] - depth[b.i] || a.o - b.o);
  lmAt = new Map(LM.map((l, k) => [l.i, k]));
}
const litFile = () => (lit && lit.file !== undefined ? lit.file : -2);

const piecesOf = (f) => (fileNodes.get(f) || []).filter((i) => T.p[i] <= 0 || T.f[T.p[i]] !== f).length;
function filesUnder(i) {
  const s = new Set();
  for (let j = i; j < i + size[i]; j++) s.add(T.f[j]);
  return s.size;
}
const filePath = (f) => T.files[f];
const fileName = (f) => T.files[f].split('/').pop() + '.lean';
const gh = (i) => `${T.repo}/blob/${T.commit}/${T.path}/${filePath(T.f[i])}.lean#L${T.l[i]}`;

function loadDocs() {
  if (!docsP) docsP = getJSON(`${DATA}tree-docs.json?v=${V}`).then((d) => {
    docs = d;
    if (sel >= 0 && walkAt < 0 && !$('pop').hidden) $('popdoc') && ($('popdoc').innerHTML = docHTML(sel));
  }).catch(() => { docsP = null; });
  return docsP;
}
const docHTML = (i) => (docs ? (docs[i] ? esc(docs[i]).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>') : '<span class="muted">No docstring.</span>') : '<span class="muted">Loading its docstring…</span>');

// ---------------------------------------------------------------- colour ----
function rgb(hex) { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
function colours() {
  let cols;
  CI = new Uint8Array(N);
  if (mode === 'know') {
    cols = T.cats.map((c) => (KNOW[c.key] || KNOW.grey)[0]).concat(KNOW.gold[0]);
    const grey = T.cats.findIndex((c) => c.key === 'grey');
    for (let i = 0; i < N; i++) CI[i] = T.f[i] < 0 ? cols.length - 1 : T.fcat[T.f[i]] >= 0 ? T.fcat[T.f[i]] : grey;
  } else if (mode === 'floor') {
    cols = FLOORS.map((x) => x[1]);
    for (let i = 0; i < N; i++) CI[i] = T.f[i] < 0 ? 5 : floorIdx(T.f[i]);
  } else {
    const ks = 'rtdyi';
    cols = [...ks].map((k) => KINDS[k][1]);
    for (let i = 0; i < N; i++) CI[i] = ks.indexOf(T.k[i]);
  }
  PAL = cols.map((hex) => {
    const [r, g, b] = rgb(hex);
    return { hex, fill: `rgba(${r},${g},${b},0.34)`, edge: `rgba(${r},${g},${b},0.95)`, solid: `rgba(${r},${g},${b},0.8)`, dim: `rgba(${r},${g},${b},0.08)` };
  });
  const items = mode === 'know' ? T.cats.map((c) => KNOW[c.key] || KNOW.grey)
    : mode === 'floor' ? FLOORS.filter((_, k) => k < 5 || (k === 6 && T.f.some((f) => f >= 0 && T.ffloor[f] === -2))).map(([l, h]) => [h, l])
      : 'tdyi'.split('').map((k) => [KINDS[k][1], KINDS[k][0]]);
  $('legend').innerHTML = items.map(([h, l]) => `<li><span class="sw" style="background:${h}"></span>${esc(l)}</li>`).join('')
    + (mode === 'floor' ? '<li>Claude’s estimate, per file</li>' : '');
  dirty = true;
}

// ---------------------------------------------------------------- layout ----
function layout() {
  W = innerWidth; H = innerHeight;
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  const narrow = matchMedia('(max-width: 760px), (orientation: portrait)').matches;
  const hud = $('hud').getBoundingClientRect(), ctl = document.querySelector('.controls').getBoundingClientRect();
  const side = document.querySelector('.sidebtns').getBoundingClientRect();
  if (narrow) { box.l = 10; box.r = W - 10; box.t = hud.bottom + 6 + 28; }
  else { box.l = hud.right + 18; box.r = W - 18; box.t = Math.max(side.bottom, 14) + 8 + 28; }
  box.b = Math.max(box.t + 120, ctl.top + 4);
  const tr = $('trail');
  Object.assign(tr.style, { left: `${box.l}px`, top: `${box.t - 28}px`, width: `${box.r - box.l}px` });
  ctx.font = `600 11px ${MONO}`;
  CW = ctx.measureText('0000000000').width / 10;
  if (T) { view.rh = target(focus).rh; renderTrail(); }
  dirty = true;
}

function target(i) {
  const d0 = Math.max(0, depth[i] - 1);
  return { a: X0[i], b: X1[i], d0, rh: clamp((box.b - box.t) / (md[i] - d0 + 1), 14, 44) };
}
function around(i, k = 40) {                 // a window around a thin bar, inside its parent
  const p = T.p[i] >= 0 ? T.p[i] : 0, w = Math.max((X1[i] - X0[i]) * k, (X1[p] - X0[p]) * 0.02), c = (X0[i] + X1[i]) / 2;
  const a = clamp(c - w / 2, X0[p], Math.max(X0[p], X1[p] - w));
  const t = target(p);
  return { a, b: Math.min(a + w, 1), d0: t.d0, rh: t.rh };
}
function setView(a, b, d0) {
  const w = clamp(b - a, 1e-9, 1);
  a = clamp(a, 0, 1 - w);
  view = { a, b: a + w, d0: clamp(d0, 0, Math.max(0, md[0] - 1)), rh: view.rh };
  dirty = true;
}
function go(v, ms = 560) {
  if (REDUCE || ms === 0) { view = { ...v }; anim = null; dirty = true; return; }
  anim = { from: { ...view }, to: v, t0: performance.now(), ms };
}
function focusOn(i) { focus = i; go(target(i)); renderTrail(); }

function renderTrail() {
  const path = [];                         // down to the open statement, or to the one we are zoomed into
  for (let j = sel > 0 ? sel : focus; j >= 0; j = T.p[j]) path.unshift(j);
  const max = W < 760 ? 3 : 6;
  const show = path.length > max ? [path[0], -1, ...path.slice(-(max - 1))] : path;
  $('trail').innerHTML = show.map((j) => (j < 0 ? '<i>…</i>'
    : `<button type="button" data-go="${j}" title="${esc(T.n[j])}">${esc(j === 0 ? 'The theorem' : SHORT[j])}</button>`)).join('<i>›</i>');
  $('up').disabled = focus === 0;
}

// ------------------------------------------------------------------ draw ----
function frame(now) {
  if (anim) {
    const u = Math.min(1, (now - anim.t0) / anim.ms), e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
    const f = anim.from, t = anim.to;
    const lw = Math.log(f.b - f.a) + (Math.log(t.b - t.a) - Math.log(f.b - f.a)) * e, w = Math.exp(lw);
    const c = (f.a + f.b) / 2 + ((t.a + t.b) / 2 - (f.a + f.b) / 2) * e;
    view = { a: c - w / 2, b: c + w / 2, d0: f.d0 + (t.d0 - f.d0) * e, rh: f.rh + (t.rh - f.rh) * e };
    if (u >= 1) { view = { ...t }; anim = null; }
    dirty = true;
  }
  if (dirty) { dirty = false; draw(); }
  requestAnimationFrame(frame);
}

function rectOf(i) {
  const { a, b, d0, rh } = view, sc = (box.r - box.l) / (b - a);
  return { x0: box.l + (X0[i] - a) * sc, x1: box.l + (X1[i] - a) * sc, y: box.t + (depth[i] - d0) * rh };
}

function draw() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#000103';
  ctx.fillRect(0, 0, W, H);
  if (!T) return;
  const { a, b, d0, rh } = view, L = box.l, R = box.r, top = box.t, bot = box.b, sc = (R - L) / (b - a);
  ctx.save();
  ctx.beginPath(); ctx.rect(L - 3, top - 1, R - L + 6, bot - top + 1); ctx.clip();
  const lab = [], litOn = !!lit, h = rh - 1.5;
  const whole = litOn && lit.set === 'args', keepTrunk = litOn && lit.set === 'tools';
  const dimmed = (k) => litOn && !isLit[k] && !(keepTrunk && trunkSet.has(k));
  let i = 0;
  while (i < N) {
    const y = top + (depth[i] - d0) * rh;
    const x0 = L + (X0[i] - a) * sc, x1 = L + (X1[i] - a) * sc;
    if (y > bot || x1 < L - 2 || x0 > R + 2 || (x1 - x0 < 0.15 && !(litOn && !whole && hasLit[i]))) { i += size[i]; continue; }
    if (y + rh > top) {
      const cx0 = Math.max(x0, L - 2), cx1 = Math.min(x1, R + 2), w = cx1 - cx0, P = PAL[CI[i]];
      if (whole && isLit[i]) {                // whole arguments: amber bars at their true width
        if (w >= 3) {
          ctx.fillStyle = 'rgba(255,181,71,0.5)'; ctx.fillRect(cx0 + 0.5, y + 0.5, w - 1, h);
          ctx.fillStyle = '#ffb547'; ctx.fillRect(cx0 + 0.5, y + 0.5, w - 1, 1.25);
        } else { ctx.fillStyle = 'rgba(255,181,71,0.9)'; ctx.fillRect(cx0, y + 0.5, Math.max(w, 0.5), h); }
      } else if (litOn && isLit[i]) {         // a file, or the shared tools: marks at least 3 px wide
        const ww = Math.max(w, 3), xx = cx0 - (ww - w) / 2;
        ctx.fillStyle = '#ffb547'; ctx.fillRect(xx, y + 0.5, ww, h);
        if (w > 6) { ctx.fillStyle = P.solid; ctx.fillRect(xx + 2, y + 3, ww - 4, h - 5); }
      } else if (litOn && dimmed(i)) {
        ctx.fillStyle = P.dim; ctx.fillRect(cx0, y + 0.5, Math.max(w, 0.5), h);
      } else if (w >= 3) {
        ctx.fillStyle = P.fill; ctx.fillRect(cx0 + 0.5, y + 0.5, w - 1, h);
        const tr = trunkSet.has(i);
        ctx.fillStyle = tr ? '#ffb547' : P.edge; ctx.fillRect(cx0 + 0.5, y + 0.5, w - 1, tr ? 2.5 : 1.25);
      } else {
        ctx.fillStyle = P.solid; ctx.fillRect(cx0, y + 0.5, Math.max(w, 0.5), h);
      }
      if (w > 30 && rh >= 13) lab.push(i, cx0, cx1, y);
    }
    i++;
  }
  ctx.font = `600 11px ${MONO}`;
  ctx.textBaseline = 'middle';
  const written = [];                      // where the bars' own names are, so a landmark's name doesn't cover one
  for (let j = 0; j < lab.length; j += 4) {
    const k = lab[j], x = Math.max(lab[j + 1], L) + 4, room = Math.min(lab[j + 2], R) - x - 3, n = Math.floor(room / CW);
    if (n < 3) continue;
    let s = SHORT[k];
    if (s.length > n) s = s.slice(0, n - 1) + '…';
    ctx.fillStyle = dimmed(k) ? 'rgba(238,240,255,0.28)' : trunkSet.has(k) ? '#ffe2b0' : '#eef0ff';
    ctx.fillText(s, x, lab[j + 3] + rh / 2 + 0.5);
    written.push([x, lab[j + 3] + 2, x + s.length * CW, lab[j + 3] + rh - 2]);
  }
  for (const [j, col, lw] of [[hov, 'rgba(255,255,255,0.75)', 1], [sel, '#ffb547', 2]]) {
    if (j < 0) continue;
    let { x0, x1, y } = rectOf(j);
    if (x1 < L - 3 || x0 > R + 3 || y > bot || y + rh < top) continue;
    x0 = Math.max(x0, L - 2); x1 = Math.min(x1, R + 2);
    if (x1 - x0 < 4) { const c = (x0 + x1) / 2; x0 = c - 2; x1 = c + 2; }
    ctx.strokeStyle = col; ctx.lineWidth = lw;
    ctx.strokeRect(x0, y + lw / 2, x1 - x0, rh - lw);
    if (j === sel && x1 - x0 < 8) {          // a thin selection: a marker above it
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.moveTo((x0 + x1) / 2, y - 1); ctx.lineTo((x0 + x1) / 2 - 5, y - 9); ctx.lineTo((x0 + x1) / 2 + 5, y - 9); ctx.fill();
    }
  }
  drawMarks(written);
  ctx.restore();
}

// Landmarks: a ring at the statement's true place, with the name of the person where there is room.
// Rings that would touch share one, with a count; tapping it zooms in until they part.
const R0 = 8;
function drawMarks(written) {
  marks = [];
  if (walkAt >= 0) return;
  const { rh } = view;
  for (let k = 0; k < LM.length; k++) {
    const { x0, x1, y } = rectOf(LM[k].i);
    if (x1 < box.l || x0 > box.r || y + rh < box.t || y + rh / 2 > box.b) continue;
    const a = Math.max(x0, box.l), b = Math.min(x1, box.r);
    const x = clamp(b - a > 60 ? b - R0 - 6 : (a + b) / 2, box.l + R0 - 1, box.r - R0 + 1), my = Math.max(y + rh / 2, box.t + R0);
    const near = marks.find((m) => Math.hypot(m.x - x, m.y - my) < 2 * R0 + 1);
    if (near) near.ks.push(k); else marks.push({ x, y: my, ks: [k] });
  }
  const taken = marks.map((m) => [m.x - R0 - 2, m.y - R0 - 1, m.x + R0 + 2, m.y + R0 + 1]).concat(written);
  const clash = (q, own) => q[0] < box.l || q[2] > box.r || q[3] > box.b || taken.some((t, j) => j !== own && q[0] < t[2] && q[2] > t[0] && q[1] < t[3] && q[3] > t[1]);
  ctx.textBaseline = 'middle';
  marks.forEach((m, j) => {
    const one = m.ks.length === 1, l = LM[m.ks[0]], on = m.ks.some((k) => LM[k].i === sel), quiet = lit && !on;
    ctx.globalAlpha = quiet ? 0.45 : 1;
    ctx.beginPath(); ctx.arc(m.x, m.y, R0, 0, 7); ctx.fillStyle = '#05070f'; ctx.fill();
    ctx.lineWidth = on ? 3 : 2; ctx.strokeStyle = on ? '#ffb547' : '#fff'; ctx.stroke();
    if (one) { ctx.beginPath(); ctx.arc(m.x, m.y, 3.2, 0, 7); ctx.fillStyle = PAL[CI[l.i]].hex; ctx.fill(); }
    else { ctx.font = `700 10px ${MONO}`; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.fillText(String(m.ks.length), m.x, m.y + 0.5); ctx.textAlign = 'left'; }
    if (one && !quiet) {
      ctx.font = '600 12px system-ui, sans-serif';
      const more = l.all.length - 1, text = l.all[0] + (more ? ` +${more}` : ''), w = ctx.measureText(text).width + 10;
      for (const x of [m.x + R0 + 4, m.x - R0 - 4 - w]) {
        const q = [x, m.y - 9, x + w, m.y + 9];
        if (clash(q, j)) continue;
        taken.push(q);
        ctx.fillStyle = 'rgba(5,7,15,0.88)'; ctx.fillRect(q[0], q[1], w, 18);
        ctx.fillStyle = on ? '#ffd79a' : '#fff'; ctx.fillText(text, x + 5, m.y + 0.5);
        break;
      }
    }
    ctx.globalAlpha = 1;
  });
}
function markAt(px, py, reach) {
  let best = null, bd = reach;
  for (const m of marks) { const d = Math.hypot(m.x - px, m.y - py); if (d <= bd) { bd = d; best = m; } }
  return best;
}
function openMark(m) {
  if (m.ks.length === 1) { select(LM[m.ks[0]].i); return; }
  // several: the smallest view that shows them all, if it parts them; otherwise their names, to choose from
  const is = m.ks.map((k) => LM[k].i), mid = (i) => (X0[i] + X1[i]) / 2;
  const a = Math.min(...is.map(mid)), b = Math.max(...is.map(mid)), w = (b - a) * 1.5;
  if (w > 0 && w < (view.b - view.a) * 0.7) {
    const c = clamp((a + b) / 2 - w / 2, 0, 1 - w);
    go({ a: c, b: c + w, d0: Math.max(0, Math.min(...is.map((i) => depth[i])) - 2), rh: view.rh });
  } else openList(m.ks);
}

// ------------------------------------------------------------------ pick ----
function pick(px, py) {
  if (!T || px < box.l - 4 || px > box.r + 4 || py < box.t || py > box.b) return -1;
  const { a, b, d0, rh } = view, sc = (box.r - box.l) / (b - a);
  const D = Math.floor((py - box.t) / rh + d0);
  const fx = a + (px - box.l) / sc, tol = 7 / sc;
  if (D < 0 || fx < X0[0] - tol || fx > X1[0] + tol) return -1;
  let i = 0;
  while (depth[i] < D) {
    let best = -1, bd = Infinity;
    for (const k of kids[i]) {
      if (X1[k] < fx - tol) continue;
      if (X0[k] > fx + tol) break;
      const d = fx < X0[k] ? X0[k] - fx : fx > X1[k] ? fx - X1[k] : 0;
      if (d < bd) { bd = d; best = k; if (d === 0) break; }
    }
    if (best < 0) return -1;
    i = best;
  }
  return i;
}

// ----------------------------------------------------------------- popup ----
function openPop(html) {
  $('about').hidden = true;
  $('popbody').innerHTML = html;
  $('pop').hidden = false; $('pop').scrollTop = 0;
  document.body.classList.add('popopen');
  placePop();
  dirty = true;
}
// On a phone the card lies over the top panel and stops above the bar you tapped; its text scrolls. So the card never covers
// that bar, and the picture never moves (at Joel's request, Dec 31).
function placePop() {
  const pop = $('pop'), phone = matchMedia('(max-width: 760px), (orientation: portrait)').matches; pop.style.maxHeight = '';
  if (!phone) return;
  const v = anim ? anim.to : view, y = sel >= 0 ? box.t + (depth[sel] - v.d0) * v.rh : walkAt >= 0 ? box.t : Infinity;
  pop.style.maxHeight = `${Math.round(clamp(y - 22, 190, H * 0.52))}px`;
}
function closePop() {
  $('pop').hidden = true;
  document.body.classList.remove('popopen');
  sel = -1; walkAt = -1; dirty = true;
  if (T) renderTrail();
  syncHash();
}
const goLink = (j) => (j === 0 ? '<a class="go" data-go="0">the theorem</a>' : `<a class="go" data-go="${j}"><code>${esc(SHORT[j])}</code></a>`);

function nodeHTML(i) {
  const st = T.stats;
  if (i === 0) {
    return `<p class="kind">The theorem · Main.lean</p><p class="ttl">The Riemann Hypothesis, and its generalisation to Dirichlet L-functions</p>
      <p>The statements in <code>Main.lean</code>, among them <code>riemannHypothesis</code>. Everything under this bar, ${plural(N - 1, 'statement')} and ${fmt(wsum[0])} lines of Lean, is what they need.</p>
      <p class="muted">${st.trunk.length} results under it form a trunk (amber edges) that nearly everything hangs under.</p>
      <div class="acts"><button type="button" class="act" data-act="walk">How to read this tree</button></div>`;
  }
  const k = T.k[i], own = T.s[i], par = T.p[i], f = T.f[i], name = T.n[i], dot = name.lastIndexOf('.');
  let h = lmHTML(i) + `<p class="kind">${KINDS[k][0]} · ${plural(own, 'line')} of Lean</p>`;
  h += `<p class="nm">${dot > 0 ? `<span class="dir">${esc(name.slice(0, dot + 1))}</span>` : ''}<b>${esc(name.slice(dot + 1))}</b></p>`;
  h += `<p class="doc" id="popdoc">${docHTML(i)}</p>`;
  if (size[i] > 1) h += `<p>Everything under it, ${plural(size[i] - 1, 'statement')} and ${fmt(wsum[i] - own)} more lines, exists only to prove it.</p>`;
  if (trunkSet.has(i)) h += '<p class="muted">Part of the trunk: the results that nearly everything hangs under.</p>';
  const u = T.u[i];
  if (par === 0 && u === 0) h += '<p class="muted">One of the statements in <code>Main.lean</code>.</p>';
  else if (u === 1) h += `<p class="muted">Used only by ${goLink(par)}, so it hangs under it.</p>`;
  else h += `<p class="muted">Used by ${plural(u, 'statement')}. Every chain of uses from the theorem down to it passes through ${goLink(par)}, so it hangs there.</p>`;
  if (T.x[i]) h += `<p class="muted">No statement in the proof names it: it is reached only through an inferred ${k === 'i' ? 'instance' : 'simp'} use, so its place is a guess.</p>`;
  const ar = argRoot[i];
  if (ar === i) h += `<p>A self-contained argument: nothing outside this bar uses anything inside it. ${plural(size[i], 'statement')}, ${fmt(wsum[i])} lines, from ${plural(filesUnder(i), 'file')}.</p>`;
  else if (ar >= 0) h += `<p class="muted">Inside the self-contained argument for ${goLink(ar)} (${plural(size[ar], 'statement')}, ${fmt(wsum[ar])} lines, from ${plural(filesUnder(ar), 'file')}).</p>`;
  const cat = catOf(f), kn = KNOW[cat.key] || KNOW.grey;
  h += `<p class="cat"><span class="sw" style="background:${kn[0]}"></span>${esc(cat.label)}</p>`;
  const nf = (fileNodes.get(f) || []).length, sp = piecesOf(f);
  const rated = T.fsrc[f] === 1 ? `rated ${dayShort(T.date)} for this version` : T.fsrc[f] === 0 && T.compare ? `rated for the ${dayShort(T.compare.old.date)} edition` : '';
  h += `<p class="muted"><span class="lk">File</span><code>${esc(filePath(f))}.lean</code>, line ${T.l[i]}<br><span class="lk">Floor</span>${esc(floorName(f))}${T.ffloor[f] === -2 ? '' : ` (Claude’s estimate for the whole file${rated ? `, ${rated}` : ''})`}<br>
    Its file has ${plural(nf, 'statement')} in the proof, in ${sp === 1 ? 'one piece' : `${fmt(sp)} separate pieces`} of this tree.</p>`;
  h += `<a class="gh" href="${esc(gh(i))}" rel="noopener" target="_blank">See it on GitHub ›</a>`;
  h += '<div class="acts">';
  if (size[i] > 1 && focus !== i) h += '<button type="button" class="act" data-act="zoom">Zoom in</button>';
  h += `<button type="button" class="act" data-act="lite">${litFile() === f ? 'Stop lighting its file' : 'Light up its file'}</button>`;
  h += '<button type="button" class="act" data-act="copylink">Copy link to this view</button></div>';
  h += `<details><summary>What do these words mean?</summary>
    <p><b>${KINDS[k][0]}</b>: ${KIND_SAY[k]}</p>
    <p><b>Statement</b>: one named piece of Lean, which Lean calls a declaration: a theorem, definition, type or instance. Lean checks the proof one statement at a time.</p>
    <p><b>Hangs under</b>: the last result that every chain of uses from the theorem down to this statement passes through. Drop that result and this one is no longer needed.</p>
    <p><b>Piece</b>: a run of one file’s statements that hang under one another. A file that were one unit of the argument would be one piece.</p>
    <p><b>Self-contained argument</b>: a bar of at most ${fmt(st.argCap)} lines whose insides nothing else uses.</p>
    <p>A file holds many statements; where a statement hangs comes from how it is used, not from its file.</p></details>`;
  return h;
}

// The people in a credit: "A, B, with Claude" → [A, B].
function names(who) { return who.split(', ').filter((n) => n !== 'with Claude'); }
const lastName = (n) => n.split(' ').pop();
const credit = (l, i) => `<a href="${esc(l.src || gh(i).replace(/#L\d+$/, ''))}" rel="noopener" target="_blank">${esc(l.srcName || 'the file’s own note')}</a>`;

// A landmark lemma's popup opens with the person, the year and the idea, then everyone else behind it, then the lemma itself.
function lmHTML(i) {
  const k = lmAt.get(i);
  if (k === undefined) return '';
  const l = LM[k], step = (d, t) => { const o = LM[k + d]; return o ? `<button type="button" class="act" data-lm="${k + d}" aria-label="${t}: ${esc(o.who)}, ${o.year}">${d < 0 ? '‹ ' : ''}${esc(lastName(o.all[0]))}${d > 0 ? ' ›' : ''}</button>` : ''; };
  const older = ['gold', 'orange'].includes(catOf(T.f[i]).key) && l.year !== '2026' && !isTop(l) ? 'The lemma itself is part of the new argument; the idea is older. ' : '';
  const also = (l.also || []).map((x) => `<li><b>${esc(x.who)}</b>${x.year ? ` (${esc(x.year)})` : ''} ${esc(x.what)}. <span class="muted">Source: ${credit(x, i)}.</span></li>`).join('');
  return `<div class="lm"><p class="kind">${isTop(l) ? 'The theorem itself' : `Landmark lemma ${LM.slice(0, k + 1).filter((x) => !isTop(x)).length} of ${lemmas()}`} · ${l.year}</p><p class="ttl">${esc(l.who)}</p>
    <p class="idea">${esc(l.idea)}</p><p class="muted">${older}${l.more ? `${esc(l.more)} ` : ''}Source: ${credit(l, i)}.${isTop(l) ? '' : ` ${plural(depth[i], 'step')} below the theorem.`}</p>
    ${also ? `<p class="alsoh">Also behind this idea</p><ul class="also">${also}</ul>` : ''}
    <div class="acts">${step(-1, 'The landmark lemma above')}<button type="button" class="act" data-act="landmarks">All landmark lemmas</button>${step(1, 'The next landmark lemma down')}</div></div>`;
}
// The list of landmark lemmas, from the theorem down or by year; ks narrows it to a few.
function openList(ks) {
  walkAt = -1; sel = -1;
  const some = ks && ks.length < LM.length, show = (some ? ks : LM.map((_, k) => k)).slice(), top = lmSort === 'top';
  if (!top) show.sort((a, b) => LM[a].year.localeCompare(LM[b].year) || a - b);
  const row = (k) => {
    const l = LM[k], rest = l.all.slice(names(l.who).length);
    return `<li><button type="button" data-lm="${k}"><span class="yr">${top ? (isTop(l) ? 'top' : `↓${depth[l.i]}`) : l.year}</span><span class="nm2"><i style="background:${KNOW[catOf(T.f[l.i]).key][0]}"></i><b>${esc(l.who)}${top ? ` <small>${l.year}</small>` : ''}</b> ${esc(l.idea)}${rest.length ? ` <span class="with">Also: ${esc(rest.join(', '))}.</span>` : ''}</span></button></li>`;
  };
  const sort = (v, t) => `<button type="button" class="act" data-lmsort="${v}" aria-pressed="${lmSort === v}">${t}</button>`;
  openPop(`<p class="kind">${some ? `${show.length} landmark lemmas here` : `The theorem, ${lemmas()} landmark lemmas, ${fmt(people())} people`}</p>
    <p class="muted">${some ? 'They sit close together. Pick a lemma.' : `Each ring in the tree is one of these. Pick a lemma to fly to it, and to see who had the idea. ${top ? 'The number is how many steps below the theorem it hangs.' : ''}`}</p>
    ${some ? '' : `<div class="acts">${sort('top', 'From the top down')}${sort('year', 'By year')}</div>`}
    <ul class="lms">${show.map(row).join('')}</ul>
    ${some ? '<div class="acts"><button type="button" class="act" data-act="landmarks">All landmark lemmas</button></div>' : ''}`);
  renderTrail();
  syncHash();
}
const people = () => new Set(LM.flatMap((l) => l.all)).size;
const isTop = (l) => l.id === 'riemannHypothesis';
const lemmas = () => LM.filter((l) => !isTop(l)).length;
function flyTo(i, ms) {
  focus = T.p[i];
  go(size[i] > 1 && X1[i] - X0[i] > (X1[focus] - X0[focus]) * 0.02 ? target(focus) : around(i), ms);
  select(i);
}

function select(i) {
  walkAt = -1; sel = i;
  if (!docs) loadDocs();
  openPop(nodeHTML(i));
  renderTrail();
  syncHash();
}

// Light up a file (f >= 0), a whole set ('args' or 'tools'), or nothing (-1 or null).
function setLit(f) {
  lit = typeof f === 'string' ? { set: f } : f >= 0 ? { file: f } : null;
  isLit.fill(0); hasLit.fill(0);
  let text = '';
  if (lit && lit.set === 'args') {
    for (let i = 1; i < N; i++) if (argRoot[i] >= 0) isLit[i] = 1;
    text = `${plural(T.args.length, 'self-contained argument')}: ${Math.round(T.stats.argShare * 100)}% of the proof’s lines`;
  } else if (lit && lit.set === 'tools') {
    for (const i of onTrunk) isLit[i] = 1;
    text = `${fmt(onTrunk.length)} shared tools: single statements right on the trunk`;
  } else if (lit) {
    for (const i of fileNodes.get(f) || []) isLit[i] = 1;
    const n = (fileNodes.get(f) || []).length, pc = piecesOf(f);
    text = `${fileName(f)}: ${plural(n, 'statement')}, ${pc === 1 ? 'one piece' : `${fmt(pc)} pieces`}`;
  }
  hasLit.set(isLit);
  for (let i = N - 1; i > 0; i--) if (hasLit[i]) hasLit[T.p[i]] = 1;
  $('littext').textContent = text;
  $('litchip').hidden = !lit;
  for (const b of document.querySelectorAll('[data-light]')) b.setAttribute('aria-pressed', String(!!lit && lit.set === b.dataset.light));
  dirty = true;
  if (sel > 0 && walkAt < 0 && !$('pop').hidden) openPop(nodeHTML(sel));
  syncHash();
}
function setLitQuiet() { if (lit) setLit(-1); }
function toggleSet(set) {
  if (lit && lit.set === set) { setLit(-1); return; }
  setLit(set);
  focus = 0; go(target(0)); renderTrail();
}

// ------------------------------------------------------------------- url ----
// The view can be linked: #sel=<statement> opens its popup, #lit=args or #lit=tools lights a set,
// #file=<path or name> lights a file, #walk starts the walk, #landmarks opens the list of landmark lemmas. Parts join with &.
function viewHash() {                    // the hash that reopens what is shown now, walk or not
  const parts = [];
  if (sel > 0) parts.push(`sel=${encodeURIComponent(T.n[sel])}`);
  if (lit && lit.set) parts.push(`lit=${lit.set}`);
  else if (lit) parts.push(`file=${encodeURIComponent(T.files[lit.file])}`);
  return parts.length ? `#${parts.join('&')}` : '';
}
// The link "Copy link to this view" hands on: this view, without the tags the
// reader arrived with (?source=, utm_*), tagged ?source=copy as the share row
// does (web style 20261213a), so a link passed on isn't counted as the first
// reader's channel (Saga #59). The address bar keeps its tags: analytics reads
// them when the page loads.
function shareURL() {
  const q = new URLSearchParams(location.search);
  for (const k of [...q.keys()]) if (k === 'source' || k.startsWith('utm_')) q.delete(k);
  q.set('source', 'copy');
  return `${location.origin}${location.pathname}?${q}${viewHash()}`;
}
// GA4's "share" event, if Tag Manager is on the page, named as the viz kit's
// count() names it: item_id is <piece>#<view>, the view as viz 20261213a names it.
function countCopy() {
  if (!Array.isArray(window.dataLayer)) return;
  const view = walkAt >= 0 ? `walk-${walkAt + 1}` : 'whole';
  window.dataLayer.push({ event: 'share', method: 'copy', content_type: 'viz_view', item_id: `riemann-knowtree2#${view}` });
}
function syncHash() {                    // during the walk the address keeps #walk
  if (!T || walkAt >= 0) return;
  const h = viewHash();
  if (h !== location.hash) history.replaceState(null, '', h || location.pathname + location.search);
}
function findFile(q) {
  q = q.replace(/\.lean$/, '');
  let f = T.files.indexOf(q);
  if (f < 0) { const m = T.files.map((p, k) => [p, k]).filter(([p]) => p.split('/').pop() === q); if (m.length === 1) f = m[0][1]; }
  return f >= 0 && fileNodes.has(f) ? f : -1;
}
function findStatement(q) {
  let i = T.n.indexOf(q);
  if (i < 0) { const m = []; for (let k = 1; k < N && m.length < 2; k++) if (SHORT[k] === q) m.push(k); if (m.length === 1) i = m[0]; }
  return i;
}
function readHash() {
  const h = location.hash.slice(1);
  if (!h) return;
  if (h === 'walk') { showStep(0); return; }
  if (h === 'landmarks') { openList(); return; }
  const q = new URLSearchParams(h.replace(/\+/g, '%2B'));
  const set = q.get('lit'), file = q.get('file'), name = q.get('sel');
  if (set === 'args' || set === 'tools') { setLit(set); focus = 0; go(target(0), 0); renderTrail(); }
  else if (file) { const f = findFile(file); if (f >= 0) setLit(f); }
  if (name) {
    const i = findStatement(name);
    if (i > 0) { focus = T.p[i]; go(size[i] > 1 || X1[i] - X0[i] > (X1[focus] - X0[focus]) * 0.02 ? target(focus) : around(i), 0); renderTrail(); select(i); }
  }
}

// ------------------------------------------------------------------ walk ----
function makeSteps() {
  const st = T.stats, tr = T.trunk;
  const star = tr.find((i) => T.n[i].endsWith('.star_inequality')) ?? tr[Math.min(5, tr.length - 1)];
  const big = T.args.reduce((m, i) => (wsum[i] > wsum[m] ? i : m), T.args[0]);
  let tool = -1;
  for (const t of tr) for (const k of kids[t]) if (size[k] === 1 && T.k[k] === 't' && (tool < 0 || T.u[k] > T.u[tool])) tool = k;
  // a file of the new argument, mostly theorems, whose statements reach the most big branches
  const orange = T.cats.findIndex((c) => c.key === 'orange');
  const bigBranches = (f) => new Set(fileNodes.get(f).map((i) => branch[i]).filter((b) => b >= 0 && size[b] >= 100)).size;
  let file = -1, fr = -1;
  for (const [f, list] of fileNodes) {
    if (f < 0 || T.fcat[f] !== orange || list.length < 20 || list.length > 60) continue;
    if (list.filter((i) => T.k[i] === 't').length < 0.7 * list.length) continue;
    const r = bigBranches(f);
    if (r > fr) { fr = r; file = f; }
  }
  const fb = piecesOf(file);
  const argPct = Math.round(st.argShare * 100), oneIn = Math.round(1 / st.importShareMedian);
  return [
    { title: 'The theorem at the top', act() { setLit(-1); focus = 0; go(target(0)); renderTrail(); sel = 0; },
      text: `The bar at the top is the theorem: the statements in <code>Main.lean</code>. Every bar under it is one statement of the proof, ${fmt(st.cone)} in all: a theorem, a definition, a type or an instance. A bar is as wide as the Lean it carries, its own lines plus everything under it.` },
    { title: 'The trunk', act() { setLit(-1); focus = 0; go(target(0)); renderTrail(); sel = star; },
      text: `A bar hangs under the last result that every chain of uses from the theorem down to it passes through. ${st.trunk.length} results form a trunk, with amber edges. Under <code>${esc(SHORT[star])}</code> alone hang ${fmt(size[star] - 1)} statements, ${fmt(wsum[star])} lines of Lean: all of it exists only to prove that one inequality.` },
    { title: 'An argument you can read on its own', light: 'args', act() { setLit(-1); focusOn(big); sel = big; },
      text: `Everything under <code>${esc(SHORT[big])}</code> exists only for it: ${fmt(size[big])} statements, ${fmt(wsum[big])} lines of Lean, from ${plural(filesUnder(big), 'file')}. Nothing outside this bar uses anything inside it, so it can be read on its own. The tree has ${fmt(st.args)} such self-contained arguments of at most ${fmt(st.argCap)} lines.` },
    { title: 'Shared tools hang high', light: 'tools', act() { setLit(-1); focus = T.p[tool]; go(around(tool)); renderTrail(); sel = tool; },
      text: `<code>${esc(SHORT[tool])}</code> is used by ${fmt(T.u[tool])} statements all over the proof, so it hangs where their chains meet: right on the trunk, under <code>${esc(SHORT[T.p[tool]])}</code>.${T.x[tool] ? ' None of them names it: Lean applies it by itself through simp, so these uses are inferred from the text.' : ''} The thin bars around it are shared tools too: ${fmt(onTrunk.length)} single statements hang right on the trunk. Self-contained arguments carry ${argPct}% of the proof’s lines; the trunk and the shared tools carry the rest.` },
    { title: 'One file, many pieces', act() { setLit(file); focus = 0; go(target(0)); renderTrail(); sel = -1; },
      text: `The file <code>${esc(fileName(file))}</code>, part of the new argument, holds ${fmt(fileNodes.get(file).length)} statements of the proof, lit up in amber. They fall into ${fmt(fb)} separate pieces, in ${fmt(fr)} different large branches of the tree. The median file falls into ${st.piecesMedian}; only ${fmt(st.onePiece)} of ${fmt(st.pieceFiles)} files hang together as one piece. A file is a shelf of related lemmas, not one argument: when a file imports another, it uses a median 1 in ${oneIn} of that file’s statements by name.` },
    { title: 'Is the file the right atom?', act() { setLit(-1); focus = 0; go(target(0)); renderTrail(); sel = -1; },
      text: `${fmt(st.cone)} statements, ${fmt(st.linesCone)} lines of Lean, from ${fmt(st.coneFiles)} files. Lean checks the proof one statement at a time, so for Lean the statement is the atom. For reading, files cut across the argument: only ${fmt(st.onePiece)} of ${fmt(st.pieceFiles)} files hang together as one piece. The tree suggests a unit to read instead: the self-contained argument. ${fmt(st.args)} of them, a median ${fmt(st.argLinesMedian)} lines drawn from ${st.argFilesMedian} files, carry ${argPct}% of the proof. Tap any bar to see what it is and where it hangs.` },
  ];
}
function showStep(k) {
  walkAt = k;
  const s = steps[k];
  s.act();
  renderTrail();
  const n = steps.length;
  const light = s.light ? `<button type="button" class="act" data-act="light" data-set="${s.light}">Light up all ${fmt(s.light === 'args' ? T.args.length : onTrunk.length)}</button>` : '';
  openPop(`<p class="kind">How to read this tree · ${k + 1} / ${n}</p><p class="ttl">${s.title}</p><p>${s.text}</p>
    <div class="acts">${light}${k > 0 ? '<button type="button" class="act" data-act="back">‹ Back</button>' : ''}${k < n - 1 ? '<button type="button" class="act" data-act="next">Next ›</button>' : '<button type="button" class="act" data-act="done">Done</button>'}</div>`);
  walkAt = k;
}

// -------------------------------------------------------------- gestures ----
const ptrs = new Map();
let g = null, lastTap = { t: 0, x: 0, y: 0 };
function snap() {
  const ps = [...ptrs.values()];
  g = { v: { ...view }, ps: ps.map((p) => ({ x: p.x, y: p.y })), moved: g ? g.moved : false };
}
cv.addEventListener('pointerdown', (e) => {
  cv.setPointerCapture(e.pointerId);
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() });
  anim = null;
  if (ptrs.size === 1) g = null;
  snap();
});
cv.addEventListener('pointermove', (e) => {
  if (!ptrs.has(e.pointerId)) {
    if (e.pointerType === 'mouse' && T) {
      const m = markAt(e.clientX, e.clientY, 12), h = m ? (m.ks.length === 1 ? LM[m.ks[0]].i : -1) : pick(e.clientX, e.clientY);
      cv.style.cursor = m || h >= 0 ? 'pointer' : 'crosshair';
      if (h !== hov) { hov = h; dirty = true; }
    }
    return;
  }
  const p = ptrs.get(e.pointerId);
  p.x = e.clientX; p.y = e.clientY;
  if (Math.hypot(p.x - p.sx, p.y - p.sy) > 8) g.moved = true;
  if (!g.moved || !T) return;
  const v = g.v, ps = [...ptrs.values()], sc = (box.r - box.l) / (v.b - v.a);
  if (ps.length === 1 && g.ps.length === 1) {
    const dx = ps[0].x - g.ps[0].x, dy = ps[0].y - g.ps[0].y;
    setView(v.a - dx / sc, v.b - dx / sc, v.d0 - dy / v.rh);
  } else if (ps.length >= 2 && g.ps.length >= 2) {
    const m0 = { x: (g.ps[0].x + g.ps[1].x) / 2, y: (g.ps[0].y + g.ps[1].y) / 2 }, m = { x: (ps[0].x + ps[1].x) / 2, y: (ps[0].y + ps[1].y) / 2 };
    const d0 = Math.max(20, Math.abs(g.ps[0].x - g.ps[1].x)), d = Math.max(20, Math.abs(ps[0].x - ps[1].x));
    const fx = v.a + (m0.x - box.l) / sc, w = (v.b - v.a) * d0 / d, a = fx - (m.x - box.l) * w / (box.r - box.l);
    setView(a, a + w, v.d0 - (m.y - m0.y) / v.rh);
  }
});
function up(e) {
  const p = ptrs.get(e.pointerId);
  if (!p) return;
  ptrs.delete(e.pointerId);
  const tap = g && !g.moved && ptrs.size === 0 && performance.now() - p.t < 500;
  if (ptrs.size) snap();
  if (!tap || !T) return;
  const now = performance.now(), dbl = now - lastTap.t < 320 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 24;
  lastTap = dbl ? { t: 0, x: 0, y: 0 } : { t: now, x: e.clientX, y: e.clientY };
  const m = !dbl && markAt(e.clientX, e.clientY, e.pointerType === 'mouse' ? 12 : 22);
  if (m) { openMark(m); return; }
  const i = pick(e.clientX, e.clientY);
  if (dbl) { if (i >= 0) focusOn(i); else { closePop(); focusOn(0); } return; }
  if (i >= 0) select(i); else closePop();
}
cv.addEventListener('pointerup', up);
cv.addEventListener('pointercancel', (e) => { ptrs.delete(e.pointerId); g = null; });
cv.addEventListener('pointerleave', () => { if (hov >= 0) { hov = -1; dirty = true; } });
cv.addEventListener('wheel', (e) => {
  e.preventDefault();
  if (!T) return;
  anim = null;
  const { a, b } = view, sc = (box.r - box.l) / (b - a);
  if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
    const d = (e.shiftKey ? e.deltaY : e.deltaX) / sc;
    setView(a + d, b + d, view.d0);
    return;
  }
  const k = Math.exp(e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0018)), fx = a + (e.clientX - box.l) / sc;
  setView(fx - (fx - a) * k, fx + (b - fx) * k, view.d0);
}, { passive: false });

document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-go],[data-act],[data-lm],[data-lmsort]');
  if (!t || !T) return;
  if (t.dataset.lm !== undefined) { setLitQuiet(); flyTo(LM[+t.dataset.lm].i); return; }
  if (t.dataset.lmsort) { lmSort = t.dataset.lmsort; openList(); return; }
  if (t.dataset.go !== undefined) {
    const j = +t.dataset.go;
    if (t.closest('#trail')) { if (sel >= 0 && j !== sel) closePop(); focusOn(j); return; }
    focusOn(j === 0 ? 0 : T.p[j]);
    select(j);
    return;
  }
  const act = t.dataset.act;
  if (act === 'zoom' && sel >= 0) { focusOn(sel); openPop(nodeHTML(sel)); }
  else if (act === 'lite' && sel > 0) setLit(litFile() === T.f[sel] ? -1 : T.f[sel]);
  else if (act === 'copylink') {
    const was = t.textContent, small = t.classList.contains('link');
    const done = (ok) => { t.textContent = ok ? (small ? 'Copied' : 'Link copied') : (small ? 'Use the address bar' : 'Copy the address bar'); setTimeout(() => { t.textContent = was; }, 1800); };
    const url = shareURL();
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => { done(true); countCopy(); }, () => done(false)); else done(false);
  }
  else if (act === 'light') { setLit(t.dataset.set); focus = 0; go(target(0)); renderTrail(); }
  else if (act === 'next') showStep(Math.min(walkAt + 1, steps.length - 1));
  else if (act === 'back') showStep(Math.max(walkAt - 1, 0));
  else if (act === 'done') closePop();
  else if (act === 'walk') showStep(0);
  else if (act === 'landmarks') { about(false); openList(); }
});
document.addEventListener('keydown', (e) => {
  if (!T || e.target.closest('input, textarea')) return;
  if (e.key === 'Escape') { closePop(); about(false); }
  else if (walkAt >= 0 && e.key === 'ArrowRight') showStep(Math.min(walkAt + 1, steps.length - 1));
  else if (walkAt >= 0 && e.key === 'ArrowLeft') showStep(Math.max(walkAt - 1, 0));
  else if ((e.key === 'Backspace' || e.key === 'u') && focus > 0) { e.preventDefault(); focusOn(T.p[focus]); }
});
$('popclose').addEventListener('click', closePop);
$('up').addEventListener('click', () => { if (focus > 0) focusOn(T.p[focus]); });
$('reset').addEventListener('click', () => { closePop(); setLit(-1); focusOn(0); });
$('litclear').addEventListener('click', () => setLit(-1));
for (const b of document.querySelectorAll('[data-light]')) b.addEventListener('click', () => { if (T) toggleSet(b.dataset.light); });
addEventListener('hashchange', () => { if (T) readHash(); });
$('walkbtn').addEventListener('click', () => { if (T) { about(false); showStep(0); } });
function about(show) { $('about').hidden = !show; if (show) { closePop(); $('about').scrollTop = 0; } }
for (const id of ['aboutbtn', 'aboutbtn2']) $(id).addEventListener('click', () => about($('about').hidden));
$('aboutclose').addEventListener('click', () => about(false));
$('walklink').addEventListener('click', () => { if (T) { about(false); showStep(0); } });
for (const b of document.querySelectorAll('.seg button')) {
  b.addEventListener('click', () => {
    mode = b.dataset.mode;
    for (const o of document.querySelectorAll('.seg button')) o.setAttribute('aria-pressed', String(o === b));
    if (T) colours();
  });
}
addEventListener('resize', layout);
new ResizeObserver(() => layout()).observe($('hud'));

// ------------------------------------------------------------------ start ----
function fillText() {
  const st = T.stats, pct = Math.round(st.importShareMedian * 100), argPct = Math.round(st.argShare * 100);
  $('n-decl').firstChild.textContent = fmt(st.cone);
  $('n-trunk').firstChild.textContent = fmt(st.trunk.length);
  $('n-args').firstChild.textContent = fmt(st.args);
  $('l-args').textContent = fmt(T.args.length);
  $('l-tools').textContent = fmt(onTrunk.length);
  $('l-lm').textContent = fmt(lemmas()); $('l-ppl').textContent = fmt(people());
  $('answer').innerHTML = `<b>Is the file the right atom?</b> Not for reading the argument. A file uses a median 1 in ${Math.round(1 / st.importShareMedian)} of the statements in each file it imports, and the median file falls into ${st.piecesMedian} separate pieces of this tree. Self-contained arguments fit better.`;
  $('ab-atom').textContent = `Files bundle lemmas that serve different parts of the proof. A file holds a median ${st.perFileMedian} statements, and:`;
  $('ab-atom-list').innerHTML = [
    `When a file imports another, it uses a median ${pct}% of that file’s statements by name. ${fmt(st.importsOne)} of the ${fmt(st.imports)} imports use just one, and ${fmt(st.importsNone)} use none by name.`,
    `${pctOf(st.usedOutside, st.decls)}% of all statements (${fmt(st.usedOutside)}) are used outside their own file.`,
    `Only ${pctOf(st.parentSameFile, st.cone)}% of statements hang under a statement of their own file.`,
    `Of the ${fmt(st.pieceFiles)} files with at least three statements in the proof, ${fmt(st.onePiece)} hang together as one piece of the tree. The median file falls into ${st.piecesMedian} pieces (one in ten into ${st.piecesP90} or more), and its largest piece holds a median ${Math.round(st.largestPieceMedian * 100)}% of its statements.`,
  ].map((t) => `<li>${t}</li>`).join('');
  $('ab-unit').innerHTML = `The tree suggests a better unit for reading: the <b>self-contained argument</b>, a bar of at most ${fmt(st.argCap)} lines that nothing outside uses. There are ${fmt(st.args)} of them, a median ${fmt(st.argLinesMedian)} lines drawn from ${st.argFilesMedian} files, and they carry ${argPct}% of the proof’s lines. The rest is the trunk and the shared tools, which hang high because many results use them.`;
  $('ab-method').textContent = T.method;
  const repoName = T.repo.replace('https://github.com/', ''), short = T.commit.slice(0, 7);
  const commitLink = `<a href="${esc(T.repo)}/commit/${esc(T.commit)}" rel="noopener">${esc(short)}</a>`;
  $('src').innerHTML = `<span class="full">${esc(repoName)} · main at </span><span class="short">Latest version: </span>${commitLink} · ${day(T.date)}`;
  $('ab-src').innerHTML = `The latest version of the proof: <a href="${esc(T.repo)}" rel="noopener">${esc(repoName)}</a>, main at commit ${commitLink} (${day(T.date)}), the Lean community’s copy of the readable edition, still being cleaned up. Its ${fmt(st.files)} Lean files hold ${fmt(st.decls)} statements.`;
  const rt = st.rated || {}, rNew = rt['1'] || 0, rOld = rt['0'] || 0, rNone = rt['-1'] || 0;
  $('ab-floors').textContent = T.compare ? `${fmt(rOld)} files keep the rating made for the ${dayShort(T.compare.old.date)} edition, matched by file name; the ${fmt(rNew)} files new since then were rated the same way for this version (${dayShort(T.date)})${rNone ? `; ${fmt(rNone)} are not rated` : ''}.` : '';
  if (T.compare) {
    const C = T.compare, cs = C.stats, was = (k, f = fmt) => (cs[k][0] === cs[k][1] ? `still ${f(cs[k][1])}` : `${f(cs[k][1])} (was ${f(cs[k][0])})`);
    const od = dayShort(C.old.date);
    $('ab-since-h').textContent = `Since the ${od} edition.`;
    $('ab-since-p').hidden = false;
    $('since').innerHTML = `<b>Since ${od}</b>, the edition the earlier views show: ${fmt(cs.cone[1])} statements reached (was ${fmt(cs.cone[0])}), a trunk of ${was('trunk')}, ${fmt(cs.args[1])} self-contained arguments (was ${fmt(cs.args[0])}); the median file ${cs.piecesMedian[0] === cs.piecesMedian[1] ? `still falls into ${cs.piecesMedian[1]} pieces` : `falls into ${cs.piecesMedian[1]} pieces (was ${cs.piecesMedian[0]})`}.`;
    const added = C.trunkAdded.map((n) => `<code>${esc(n.split('.').pop())}</code>`), dropped = C.trunkDropped.map((n) => `<code>${esc(n.split('.').pop())}</code>`);
    $('ab-since-intro').innerHTML = `Mirza’s Jellyfish and knowledge tree 1 show the readable edition of ${day(C.old.date)} (<a href="${esc(C.old.repo)}/tree/${esc(C.old.commit)}/${esc(C.old.path)}" rel="noopener">${esc(C.old.commit.slice(0, 7))}</a>). Both versions are measured with the same code.`;
    $('ab-since').innerHTML = [
      `Files: ${fmt(cs.files[0])} → ${fmt(cs.files[1])} (${fmt(C.filesNew)} new, ${fmt(C.filesGone)} gone).`,
      `Statements: ${fmt(cs.decls[0])} → ${fmt(cs.decls[1])}. Matched by name, ${fmt(C.declsNew)} are new or renamed and ${fmt(C.declsGone)} are gone or renamed. ${fmt(cs.decls[0] - C.declsKept - C.declsGone)} of the old and ${fmt(cs.decls[1] - C.declsKept - C.declsNew)} of the new can’t be matched (mostly unnamed instances that share a name), so ${fmt(C.declsKept)} have the same name in both.`,
      `Reached from the theorem: ${fmt(cs.cone[0])} → ${fmt(cs.cone[1])}, the numbers the video’s table uses. ${fmt(C.coneKept)} have the same name in both, ${fmt(C.coneNew)} are new or renamed, ${fmt(C.coneGone)} are gone or renamed, and ${fmt(cs.cone[0] - C.coneKept - C.coneGone)} of the old and ${fmt(cs.cone[1] - C.coneKept - C.coneNew)} of the new can’t be matched.`,
      `Imports between files: ${fmt(cs.imports[0])} → ${fmt(cs.imports[1])}. The files now use Lean’s module system, where an import is passed on to other files only when marked public, so each file lists more of the files it uses.`,
      `The trunk: ${fmt(cs.trunk[0])} → ${fmt(cs.trunk[1])} results${added.length ? `. New in it: ${added.join(', ')}` : ''}${dropped.length ? `. No longer in it: ${dropped.join(', ')}` : ''}.`,
      `Self-contained arguments: ${fmt(cs.args[0])} → ${fmt(cs.args[1])}, carrying ${Math.round(cs.argShare[0] * 100)}% → ${Math.round(cs.argShare[1] * 100)}% of the lines. Pieces per file (median): ${cs.piecesMedian[0]} → ${cs.piecesMedian[1]}. Files in one piece: ${fmt(cs.onePiece[0])} → ${fmt(cs.onePiece[1])}.`,
    ].map((t) => `<li>${t}</li>`).join('');
  }
  $('ab-limits').innerHTML = `Of the proof’s ${fmt(st.decls)} statements, ${fmt(st.decls - st.cone)} aren’t reached from the theorem: they’re unused, or used in ways the text doesn’t show.${st.files > st.coneFiles ? ` ${fmt(st.files - st.coneFiles)} of its ${fmt(st.files)} files have none in the tree${st.unimported ? `, ${fmt(st.unimported)} of them because no chain of imports from <code>Main.lean</code> reaches them yet` : ''}.` : ''} ${fmt(st.cone - st.named)} statements are reached only through inferred instance or simp uses. Lean records exactly what each proof uses. Checking these counts against that record needs a full build of the proof, which is still to do.`;
  cv.setAttribute('aria-label', `Icicle chart of the proof's ${fmt(st.cone)} statements: each bar hangs under the result it exists to prove, as wide as the Lean it carries`);
}

(async () => {
  const bytes = +$('loading').dataset.bytes || 1;
  try {
    T = await getJSON(`${DATA}tree.json?v=${V}`, (got) => { $('loadbar').style.width = `${Math.min(100, (100 * got) / bytes)}%`; });
  } catch (err) {
    $('loading').textContent = `Could not load the statements (${err.message}).`;
    return;
  }
  prep();
  fillText();
  colours();
  steps = makeSteps();
  layout();
  focus = 0; view = target(0); renderTrail();
  $('loading').hidden = true;
  readHash();
  requestAnimationFrame(frame);
})();
layout();
