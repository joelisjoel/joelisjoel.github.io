// The knowledge stack (joelisjoel.org/projects/riemann/knowtree1/): the readable edition of the
// Lean proof with every file lifted onto the floor of mathematics it takes to read,
// from school grades at the bottom to frontier research at the top. Within a floor a
// file sits above the files of that floor it imports. Under the proof's own files are
// the school and college topics its code uses, from Mathlib.
//
// Data: /riemann/data/stack-readable.json (video/riemann/data-tools/stack.py in
// dendroslabs.github.io; difficulty is Claude's rating of each file against
// STACK-RUBRIC.md there) and the map's own readable-edition data and colours.
// The renderer is the map's (../jellyfish/viz.js): viz.alt moves files from the import tree
// to the stack, viz.extra draws the Mathlib topics, viz.rings the floors.

import { Viz, loadStage, addLayer, declsOf, clamp, ease, lerp, smooth, fmt } from '../jellyfish/viz.js?v=20261212a';

const $ = id => document.getElementById(id);
const canvas = $('map');
const view = { yaw: 0.55, pitch: 0.16, auto: true, cam: null, idle: 0, dirty: true, fly: null, t: 0, anim: null };
let D, viz, S, ST, WL, LIT, dpr = 1, ST_I;

// --------------------------------------------------------------- floors ----
const SCHOOL = 13; // K and grades 1-12 are floors 0-12
const FLOOR = {
  College: 'Undergraduate courses: calculus and analysis, linear algebra, groups, rings and fields, elementary number theory.',
  PhD: 'Standard graduate textbooks: algebraic number theory, class field theory, Galois cohomology, modular forms, L-functions.',
  Research: 'Research in one area, as in its monographs and papers: automorphic representations, theta correspondence, Selmer groups, trace formulas.',
  Frontier: 'Hard even for experts: p-adic Hodge theory, attaching Galois representations to automorphic forms, several research areas at once.',
  'The theorem': 'The final theorem: the Riemann Hypothesis, and the same for Dirichlet L-functions.',
  ground: 'Not mathematics: compiler settings and notation.',
};
const floorName = f => f < 0 ? 'Ground' : ST.floors[f];
const floorDesc = f => f < 0 ? FLOOR.ground : f < SCHOOL ? (f === 0 ? 'School mathematics: kindergarten.' : `School mathematics: US grade ${f}.`) : FLOOR[ST.floors[f]];
const isSchool = f => f >= 0 && f < SCHOOL;
const KCAT = [
  { css: 'var(--k-gold)', label: 'The result, top down', short: 'The result' },
  { css: 'var(--k-green)', label: 'New file, known result', short: 'Known, new file' },
  { css: 'var(--k-orange)', label: 'The new argument', short: 'New argument' },
  { css: 'var(--k-blue)', label: 'Known theory (Lib)', short: 'Known theory' },
  { css: 'var(--k-grey)', label: 'No note on the literature', short: 'No note' },
];
const MATHLIB = [0.86, 0.90, 1.0];

// Layout. y = 0 is the theorem (as on the map); floors go down to the ground.
// A floor's height grows with the number of import layers inside it.
const L = { base: [], top: [], ground: 0, H: 0, r: 0, cpos: null };
function layout() {
  const F = ST.floors.length, gap = 0.9;
  const band = f => isSchool(f) ? 1.15 : f === F - 1 ? 0 : 2.2 + 0.62 * ST.layers[f];
  let y = 0; L.base[F - 1] = L.top[F - 1] = 0; y = -3.5;
  for (let f = F - 2; f >= 0; f--) { L.top[f] = y; L.base[f] = y - band(f); y = L.base[f] - (isSchool(f) ? 0 : gap); }
  L.ground = y - 1.2; L.H = -L.ground;
  L.r = S.rmax * 1.08;
  const pos = new Float32Array(S.N * 3);
  ST.file.forEach((d, i) => {
    pos[i * 3] = S.pos[i * 3]; pos[i * 3 + 2] = S.pos[i * 3 + 2];
    pos[i * 3 + 1] = d.f < 0 ? L.ground + 0.25 : d.f === F - 1 ? 0 : L.base[d.f] + 0.35 + d.h * (L.top[d.f] - L.base[d.f] - 0.7);
    if (isSchool(d.f)) pos[i * 3 + 1] = L.base[d.f] + 0.5;
  });
  viz.alt = { stage: ST_I, pos, t: 0 };
  // Mathlib topics: on their floor, around a ring, turned a little per floor so they do not line up
  const C = ST.concepts, n = C.length;
  L.cpos = new Float32Array(n * 3);
  const byFloor = {};
  C.forEach((c, k) => (byFloor[c.floor] ||= []).push(k));
  for (const [f, ks] of Object.entries(byFloor)) {
    const school = isSchool(+f), rad = school ? S.rmax * 0.62 : S.rmax * 1.02;
    ks.forEach((k, j) => {
      const a = 2.39996 * +f + 2 * Math.PI * j / ks.length;
      L.cpos[k * 3] = rad * Math.cos(a); L.cpos[k * 3 + 2] = rad * Math.sin(a);
      L.cpos[k * 3 + 1] = school ? L.base[f] + 0.5 : L.base[f] + 0.35;
    });
  }
}

// --------------------------------------------------------------- banyan ----
// The map draws one thread per file: to the file above it on its longest chain.
// The proof has more imports than that. "Every import" adds the others, the way a
// banyan's aerial roots drop from its branches and grow into new trunks.
const BAN = { on: false, list: null, users: null, shared: 0 };
function banyanData() {
  const list = [], users = Array.from({ length: S.N }, () => []);
  ST.imports.forEach((js, i) => { for (const j of js) { users[j].push(i); if (S.par[j] !== i) list.push(i, j); } });
  Object.assign(BAN, { list, users, shared: users.filter(u => u.length > 1).length, total: ST.imports.reduce((a, x) => a + x.length, 0) });
  $('bn-total').textContent = fmt(BAN.total); $('bn-tree').textContent = fmt(S.N - 1);
  $('bn-extra').textContent = fmt(BAN.list.length / 2); $('bn-shared').textContent = fmt(BAN.shared);
}
function setBanyan(on) {
  BAN.on = on; $('banyan').setAttribute('aria-pressed', String(on)); $('banyannote').hidden = !on;
  document.body.classList.toggle('banyan', on); view.dirty = true;
}

// ------------------------------------------------------------- overlays ----
const conceptOn = { k: -1 };
function overlays() {
  const t = view.t, F = ST.floors.length;
  const rings = [];
  for (let f = 0; f < F - 1; f++) {
    const sc = isSchool(f);
    rings.push({ y: L.base[f], r: sc ? L.r * 0.8 : L.r, color: sc ? [0.55, 0.85, 1.0] : [0.72, 0.66, 1.0], alpha: (sc ? 0.16 : 0.3) * t * t, f });
  }
  rings.push({ y: L.ground, r: L.r * 1.1, color: [0.5, 0.52, 0.6], alpha: 0.25 * t * t, f: -1 });
  viz.rings = rings.filter(R => R.alpha > 0.003);
  const C = ST.concepts, n = C.length, col = new Float32Array(n * 3), rad = new Float32Array(n), a = new Float32Array(n);
  for (let k = 0; k < n; k++) {
    const on = conceptOn.k === k;
    col.set(on ? [1, 0.78, 0.3] : MATHLIB, k * 3);
    rad[k] = -(2.2 + 2.6 * Math.sqrt(C[k].files.length / S.N) + (on ? 2 : 0)) * dpr;
    a[k] = smooth(0.35, 0.9, t) * (on ? 1 : 0.85);
  }
  viz.extra = { pos: L.cpos, col, rad, a, key: `${t.toFixed(3)}:${conceptOn.k}:${dpr}` };
  viz.pairs = BAN.on ? { stage: ST_I, list: BAN.list, color: [1.0, 0.88, 0.62], alpha: narrow() ? 0.11 : 0.15, width: 0.8 } : null;
}

// Floor labels at each ring's right-hand edge; lower-priority floors give way when they would overlap.
// Floors that hold proof files come first, then every fourth grade.
const PRIORITY = ['The theorem', 'Frontier', 'Research', 'PhD', 'College', 'Grade 12', 'Grade 8', 'Grade 4', 'K', 'Grade 10', 'Grade 6', 'Grade 2', 'Grade 11', 'Grade 9', 'Grade 7', 'Grade 5', 'Grade 3', 'Grade 1'];
function placeLabels() {
  const box = $('labels'); box.innerHTML = '';
  if (view.t < 0.92) return;
  const pop = $('pop').hidden ? null : $('pop').getBoundingClientRect(), hud = document.querySelector('.hud').getBoundingClientRect();
  const maxX = (pop && !narrow() ? pop.left : innerWidth) - (narrow() ? 96 : 170);
  const taken = [], count = {};
  ST.file.forEach(d => { count[d.f] = (count[d.f] || 0) + 1; });
  const fl = PRIORITY.map(n => ST.floors.indexOf(n)).filter(f => f >= 0), rows = [...fl.filter(f => count[f]), ...fl.filter(f => !count[f])];
  for (const f of rows) {
    const y0 = f === ST.floors.length - 1 ? 0 : (L.base[f] + (isSchool(f) ? L.base[f] + 1.15 : L.top[f])) / 2;
    const r = f === ST.floors.length - 1 ? 1.5 : isSchool(f) ? L.r * 0.8 : L.r;
    let best = null;
    for (let k = 0; k < 36; k++) {
      const a = 2 * Math.PI * k / 36, q = viz.project(r * Math.cos(a), y0, r * Math.sin(a));
      if (q && (!best || q[0] > best[0])) best = q;
    }
    if (!best) continue;
    const x = Math.min(best[0] / dpr, maxX), y = best[1] / dpr;
    if (x < 0 || y < 8 || y > innerHeight - 96 || (y < hud.bottom + 10 && x < hud.right + 8)) continue;
    if (pop && narrow() && y > pop.top - 12) continue;
    const hgt = narrow() ? 15 : 26;
    if (taken.some(t => Math.abs(t - y) < hgt)) continue;
    if (narrow() && (y < region()[0] * innerHeight || y > region()[1] * innerHeight)) continue;
    taken.push(y);
    const n = count[f] || 0, el = document.createElement('div');
    el.className = 'lbl' + (isSchool(f) ? ' school' : '');
    el.style.left = `${x}px`; el.style.top = `${y}px`;
    const topics = ST.concepts.filter(c => c.floor === f).map(c => c.name.toLowerCase());
    const tp = topics.length > 2 ? `${topics.slice(0, 2).join(', ')} +${topics.length - 2}` : topics.join(', ');
    const sub = f === ST.floors.length - 1 ? 'the top of the stack' : `${n ? `${fmt(n)} file${n === 1 ? '' : 's'}` : 'no proof files'}${isSchool(f) && tp ? ` · ${tp}` : ''}`;
    el.innerHTML = `${ST.floors[f]}<span>${sub}</span>`;
    box.appendChild(el);
    const lim = (pop && !narrow() ? pop.left : innerWidth) - 8, wd = el.offsetWidth + 10;
    if (x + wd > lim) el.style.left = `${Math.max(4, lim - wd)}px`;
  }
}

// -------------------------------------------------------------- camera ----
function size() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  let w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
  const cap = 2.8e6; if (w * h > cap) { const s = Math.sqrt(cap / (w * h)); w = Math.round(w * s); h = Math.round(h * s); dpr *= s; }
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; view.dirty = true; }
  viz.dpr = dpr;
  return [w, h];
}
const narrow = () => canvas.clientWidth < 760 || canvas.clientWidth < canvas.clientHeight;
// The free band of the screen (CSS px, top and bottom): below the panel on a phone, above the controls or the popup.
function region() {
  const H = innerHeight, pop = $('pop').hidden ? null : $('pop').getBoundingClientRect();
  const top = narrow() ? document.querySelector('.hud').getBoundingClientRect().bottom + 6 : 10;
  const bottom = narrow() && pop ? pop.top - 6 : document.querySelector('.controls').getBoundingClientRect().top + 14;
  return [top / H, Math.max(top + 120, bottom) / H];
}
function shifts() {
  const [a, b] = region();
  return { shiftX: narrow() ? 0 : $('pop').hidden ? 0.2 : -0.1, shiftY: 1 - (a + b) };
}
function framing(w, h) {
  const tanH = Math.tan(15 * Math.PI / 180), t = ease(view.t), height = lerp(S.depthMax, L.H, t), [a, b] = region();
  const dist = Math.max(height * 1.08 / (b - a) / (2 * tanH), 2 * L.r * 1.25 / (2 * tanH * (w / h)));
  return { tx: 0, ty: -height / 2, tz: 0, dist };
}
function camera(w, h) {
  const f = framing(w, h);
  return { ...(view.auto ? f : view.cam), yaw: view.yaw, pitch: view.pitch, ...shifts(), fit: f.dist };
}
function manual() { if (view.auto) { const c = camera(canvas.width, canvas.height); view.cam = { tx: c.tx, ty: c.ty, tz: c.tz, dist: c.dist }; view.auto = false; } }
const basis = () => viz.camMatrix(camera(canvas.width, canvas.height), canvas.width, canvas.height);
const wpp = () => 2 * camera(canvas.width, canvas.height).dist * Math.tan(15 * Math.PI / 180) / canvas.height;
function pan(dx, dy) {
  manual(); const { right, up } = basis(), s = wpp();
  for (let k = 0; k < 3; k++) view.cam[['tx', 'ty', 'tz'][k]] -= (right[k] * dx - up[k] * dy) * s;
  view.dirty = true;
}
function zoomAt(f, sx, sy) {
  manual(); const c = camera(canvas.width, canvas.height), { right, up } = basis(), s = wpp();
  const cx = canvas.width * (0.5 + (c.shiftX || 0) / 2), cy = canvas.height * (0.5 - (c.shiftY || 0) / 2);
  const ox = (sx - cx) * s, oy = (sy - cy) * s, k = 1 - 1 / f;
  for (let j = 0; j < 3; j++) view.cam[['tx', 'ty', 'tz'][j]] += (right[j] * ox - up[j] * oy) * k;
  view.cam.dist = clamp(view.cam.dist / f, 1.5, 3000); view.dirty = true;
}
function flyTo(p, dist, dur = 1.2) { manual(); view.fly = { from: { ...view.cam }, to: { tx: p[0], ty: p[1], tz: p[2], dist }, t: 0, dur }; }

// ------------------------------------------------- tree <-> stack toggle ----
const WHO = {
  stack: 'Each file of the readable edition sits on the floor of mathematics it takes to read: school at the bottom, frontier research at the top. A file stands on the files it imports.',
  tree: 'The map’s layout: each file at the depth of its longest chain of imports below the theorem. That shows how the proof is built, not how hard it is. Switch to the stack.',
};
function setMode(stack, dur = 2.4) {
  view.anim = { from: view.t, to: stack ? 1 : 0, t: 0, dur: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.01 : dur };
  for (const b of document.querySelectorAll('[data-mode]')) b.setAttribute('aria-pressed', String((b.dataset.mode === 'stack') === stack));
  document.body.classList.toggle('tree', !stack);
  $('who').textContent = stack ? WHO.stack : WHO.tree;
  view.auto = true; view.fly = null; view.dirty = true;
}

// ----------------------------------------------------------- the chart ----
function chart() {
  const rows = [];
  const tally = fs => { const c = [0, 0, 0, 0, 0]; ST.file.forEach((d, i) => { if (fs(d.f)) c[WL.cat[i]]++; }); return c; };
  rows.push({ name: 'Frontier', c: tally(f => f === ST.floors.indexOf('Frontier')) });
  rows.push({ name: 'Research', c: tally(f => f === ST.floors.indexOf('Research')) });
  rows.push({ name: 'PhD', c: tally(f => f === ST.floors.indexOf('PhD')) });
  rows.push({ name: 'College', c: tally(f => f === ST.floors.indexOf('College')) });
  rows.push({ name: 'School', c: tally(f => isSchool(f)) });
  const max = Math.max(...rows.map(r => r.c.reduce((a, b) => a + b, 0)));
  const order = [0, 1, 2, 3, 4];
  $('chart').innerHTML = rows.map(r => {
    const n = r.c.reduce((a, b) => a + b, 0), newShare = n ? Math.round(100 * r.c[2] / n) : 0;
    const segs = order.filter(k => r.c[k]).map(k => `<span style="width:${(100 * r.c[k] / max).toFixed(2)}%;background:${KCAT[k].css}" title="${KCAT[k].label}: ${r.c[k]}"></span>`).join('');
    return `<li><span class="fl">${r.name}</span><span class="bars">${segs}</span><span class="n">${fmt(n)}${n ? `<small>${newShare}% new</small>` : ''}</span></li>`;
  }).join('');
}

// -------------------------------------------------------------- popup ----
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const safeURL = u => /^https:\/\//.test(u) ? u : '#';
const pathOf = i => (LIT[i].gh.match(/\/grh\/src\/(.+?)\.lean/) || [, '?'])[1];
const modOf = i => pathOf(i).replace(/\//g, '.');
function nameHTML(n) { const k = n.lastIndexOf('.'); return k < 0 ? `<b>${esc(n)}</b>` : `<span class="dir">${esc(n.slice(0, k + 1))}</span><b>${esc(n.slice(k + 1))}</b>`; }
const CONF = { high: 'fairly sure', medium: 'somewhat sure', low: 'unsure' };
let popToken = 0;
function showFile(i) {
  const tok = ++popToken, d = ST.file[i], c = WL.cat[i], F = ST.floors.length;
  conceptOn.k = -1;
  viz.sel = { stage: ST_I, node: i }; viz.hls = []; view.dirty = true;
  const imps = ST.imports[i], by = {};
  for (const j of imps) { const f = ST.file[j].f; (by[f] ||= []).push(j); }
  const below = Object.keys(by).map(Number).filter(f => f <= d.f).sort((a, b) => b - a);
  const above = Object.keys(by).map(Number).filter(f => f > d.f).sort((a, b) => b - a);
  const list = fs => fs.map(f => `${by[f].length} on ${f < 0 ? 'the ground' : f === d.f ? 'its own floor' : ST.floors[f]}`).join(', ');
  const topics = d.uses.map(id => ST.concepts.find(c2 => c2.id === id)).filter(Boolean);
  const users = BAN.users[i];
  viz.hls = [{ stage: ST_I, nodes: [i, ...imps, ...users], dim: 0.62, strength: 0 }];
  const fl = d.f === F - 1 ? 'The theorem' : floorName(d.f);
  $('popbody').innerHTML = `<p class="kind">File · ${esc(fl)}</p>
    <p class="nm">${nameHTML(modOf(i))}</p>
    <p class="floor"><span class="lk">Floor:</span> ${esc(fl)}${d.f === F - 1 ? '' : `<small>${esc(floorDesc(d.f))}</small>`}</p>
    <p class="why"><span class="lk">Why:</span> ${esc(d.why)} <span class="conf">Claude, ${CONF[d.conf] || d.conf}</span></p>
    <p class="cat" style="color:${KCAT[c].css}"><span class="sw" style="background:${KCAT[c].css}"></span>${KCAT[c].label}</p>
    ${imps.length ? `<p class="stands"><span class="lk">Stands on:</span> ${list(below) || 'no file on its own floor or lower'}${above.length ? `.<br><span class="lk">Takes as given:</span> ${list(above)} <span class="note">(harder files it imports; a reader can use their results without reading them)</span>` : ''}</p>` : '<p class="stands">Imports no other file of the proof.</p>'}
    ${topics.length ? `<p class="topics"><span class="lk">School and college maths in its code:</span> ${topics.filter(t => t.floor < F - 1).map(t => `<button type="button" class="topic" data-c="${ST.concepts.indexOf(t)}">${esc(t.name)}</button>`).join(' ')}</p>` : ''}
    <p class="stands"><span class="lk">Imported by:</span> ${users.length ? `${users.length} file${users.length === 1 ? '' : 's'}${users.length > 1 ? ' <span class="note">(a tree would allow one; turn on “Every import” to see them all)</span>' : ''}` : 'no file: this is the top'}</p>
    <div id="decls"></div>
    <a class="gh" href="${esc(safeURL(LIT[i].gh))}" target="_blank" rel="noopener">Read the file on GitHub ↗</a>`;
  openPop(i);
  declsOf(D, ST_I, i).then(xs => {
    if (!xs || tok !== popToken || !$('decls')) return;
    const th = xs.filter(x => x[0] === 'thm').map(x => x[1]), n = S.thms[i];
    if (th.length) $('decls').innerHTML = `<p class="lem"><span class="lk">Theorems:</span> ${th.slice(0, 5).map(x => `<code>${esc(x)}</code>`).join(' ')}${n > 5 ? ` <span class="more">and ${fmt(n - 5)} more</span>` : ''}</p>`;
  });
}
function showConcept(k) {
  ++popToken; const C = ST.concepts[k];
  conceptOn.k = k; viz.sel = null;
  viz.hls = [{ stage: ST_I, nodes: C.files, dim: 0.8, strength: 0.75 }];
  const byF = {}; for (const i of C.files) { const f = ST.file[i].f; byF[f] = (byF[f] || 0) + 1; }
  const where = Object.keys(byF).map(Number).sort((a, b) => b - a).map(f => `${byF[f]} on ${floorName(f)}`).join(', ');
  $('popbody').innerHTML = `<p class="kind">Mathlib · ${esc(floorName(C.floor))}</p>
    <p class="ttl">${esc(C.name)}</p>
    <p class="story">Where people usually first meet it: <b>${esc(floorName(C.floor))}</b>. The proof does not prove this again: it uses Mathlib, the library of mathematics that people wrote and reviewed.</p>
    <p class="story"><b>${fmt(C.files.length)} of ${fmt(S.N)} files</b> use it (lit up): ${where}.</p>
    <p class="note">Found by text: the files’ code contains ${C.names.map(n => `<code>${esc(n)}</code>`).join(', ')}. A rough match, not Lean’s own check.</p>`;
  openPop(-1);
}
function openPop(i) {
  const pop = $('pop'); pop.hidden = false; pop.scrollTop = 0; pop.dataset.node = i; document.body.classList.add('popopen');
  pop.querySelector('.popacts').hidden = i < 0; view.dirty = true;
}
function hidePop() { popToken++; $('pop').hidden = true; document.body.classList.remove('popopen'); viz.sel = null; viz.hls = []; conceptOn.k = -1; view.dirty = true; }

function pickConcept(sx, sy, radius) {
  if (view.t < 0.5) return -1;
  let best = -1, bd = radius * radius;
  for (let k = 0; k < ST.concepts.length; k++) {
    const q = viz.project(L.cpos[k * 3], L.cpos[k * 3 + 1], L.cpos[k * 3 + 2]); if (!q) continue;
    const d = (q[0] - sx) ** 2 + (q[1] - sy) ** 2; if (d < bd) { bd = d; best = k; }
  }
  return best;
}

// ----------------------------------------------------------------- loop ----
function frame(now) {
  const dt = Math.min(0.1, (now - (frame.last || now)) / 1000); frame.last = now;
  if (view.anim) { const A = view.anim; A.t += dt; view.t = lerp(A.from, A.to, ease(clamp(A.t / A.dur))); if (A.t >= A.dur) view.anim = null; view.dirty = true; }
  if (view.fly) { const F = view.fly; F.t += dt; const e = ease(clamp(F.t / F.dur));
    view.cam = { tx: lerp(F.from.tx, F.to.tx, e), ty: lerp(F.from.ty, F.to.ty, e), tz: lerp(F.from.tz, F.to.tz, e), dist: Math.exp(lerp(Math.log(F.from.dist), Math.log(F.to.dist), e)) };
    if (F.t >= F.dur) view.fly = null; view.dirty = true; }
  view.idle += dt;
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches && view.idle > 3 && !drag.pts.size && $('pop').hidden) { view.yaw += dt * 0.08; view.dirty = true; }
  const [w, h] = size();
  if (view.dirty) {
    viz.alt.t = view.t; viz.threadA = lerp(1, BAN.on ? 0.75 : 0.4, smooth(0.3, 1, view.t));
    overlays();
    const c = camera(w, h);
    viz.render(c, w, h, c.fit);
    placeLabels();
    view.dirty = false;
  }
  requestAnimationFrame(frame);
}

// ------------------------------------------------------------- controls ----
const drag = { pts: new Map(), moved: 0, lastDist: 0, lastMid: null, t0: 0, lastTap: 0 };
function bind() {
  for (const b of document.querySelectorAll('[data-mode]')) b.addEventListener('click', () => setMode(b.dataset.mode === 'stack'));
  $('reset').addEventListener('click', () => { Object.assign(view, { yaw: 0.55, pitch: 0.16, auto: true, fly: null, dirty: true }); hidePop(); });
  $('popclose').addEventListener('click', hidePop);
  $('banyan').addEventListener('click', () => setBanyan(!BAN.on));
  $('aboutbtn').addEventListener('click', () => { $('about').open = !$('about').open; if ($('about').open) hidePop(); });
  $('pop').addEventListener('click', e => {
    const t = e.target.closest('.topic'); if (t) { showConcept(+t.dataset.c); return; }
    const a = e.target.closest('[data-act]'); if (!a) return;
    if (a.dataset.act === 'fly') { const p = viz.posOf(ST_I, +$('pop').dataset.node); if (p) flyTo(p, 14); }
  });
  window.addEventListener('keydown', e => { if (e.key === 'Escape') hidePop(); if (e.key === 't') setMode(view.t < 0.5); });
  const P = e => [(e.clientX - canvas.getBoundingClientRect().left) * dpr, (e.clientY - canvas.getBoundingClientRect().top) * dpr];
  canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); drag.pts.set(e.pointerId, P(e)); drag.moved = 0; drag.t0 = performance.now(); drag.button = e.button; drag.shift = e.shiftKey; drag.lastDist = 0; drag.lastMid = null; view.idle = 0; view.fly = null; });
  canvas.addEventListener('pointermove', e => {
    if (!drag.pts.has(e.pointerId)) return;
    const [px, py] = drag.pts.get(e.pointerId), [x, y] = P(e), dx = x - px, dy = y - py;
    drag.pts.set(e.pointerId, [x, y]); drag.moved += Math.abs(dx) + Math.abs(dy);
    if (drag.pts.size === 1) {
      if (drag.button === 2 || drag.shift) pan(dx, dy);
      else { view.yaw -= dx / dpr * 0.006; view.pitch = clamp(view.pitch + dy / dpr * 0.005, -1.35, 1.35); view.dirty = true; }
    } else if (drag.pts.size === 2) {
      const [a, b] = [...drag.pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      if (drag.lastDist) zoomAt(d / drag.lastDist, mid[0], mid[1]);
      if (drag.lastMid) pan(mid[0] - drag.lastMid[0], mid[1] - drag.lastMid[1]);
      drag.lastDist = d; drag.lastMid = mid;
    }
    view.idle = 0;
  });
  const up = e => {
    const pt = drag.pts.get(e.pointerId); drag.pts.delete(e.pointerId); drag.lastDist = 0; drag.lastMid = null;
    if (pt && drag.moved < 8 * dpr && performance.now() - drag.t0 < 500 && !drag.pts.size) {
      const now = performance.now(), dbl = now - drag.lastTap < 320; drag.lastTap = now;
      const hit = viz.pick(pt[0], pt[1], 16 * dpr), ck = pickConcept(pt[0], pt[1], 16 * dpr);
      let useC = ck >= 0;
      if (useC && hit) { // the nearer of the two
        const q = viz.project(L.cpos[ck * 3], L.cpos[ck * 3 + 1], L.cpos[ck * 3 + 2]), p = viz.posOf(ST_I, hit.node), qf = p && viz.project(...p);
        if (qf && (qf[0] - pt[0]) ** 2 + (qf[1] - pt[1]) ** 2 < (q[0] - pt[0]) ** 2 + (q[1] - pt[1]) ** 2) useC = false;
      }
      if (useC) showConcept(ck);
      else if (hit) { showFile(hit.node); if (dbl) { const p = viz.posOf(ST_I, hit.node); if (p) flyTo(p, 14); } }
      else if (dbl) $('reset').click();
      else hidePop();
    }
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('wheel', e => { e.preventDefault(); const [x, y] = P(e); zoomAt(Math.exp(-e.deltaY * 0.0015), x, y); view.idle = 0; view.fly = null; }, { passive: false });
  window.addEventListener('resize', () => { view.dirty = true; });
}

// ---------------------------------------------------------------- start ----
async function main() {
  try {
    const [d, st, wl, lit] = await Promise.all([
      loadStage('/riemann/data/', 'readable'),
      fetch('/riemann/data/stack-readable.json').then(r => r.json()),
      fetch('/riemann/data/waterline-readable.json').then(r => r.json()),
      fetch('/riemann/data/lit-readable.json').then(r => r.json()),
    ]);
    D = d; ST = st; WL = wl; LIT = lit; ST_I = D.loaded - 1; S = D.st[ST_I];
    addLayer(D, ST_I, WL);
    try { viz = new Viz(canvas, D, { maxN: 4000, maxQ: 3000 }); }
    catch (e) { $('loading').textContent = 'This page needs WebGL2, which this browser does not offer.'; throw e; }
  } catch (e) { console.error(e); if (!viz) $('loading').textContent = 'Could not load the data. Try reloading the page.'; return; }
  viz.v = ST_I; viz.colorBy = true; viz.neutral = WL.palette[4]; viz.look = { glow: 0.12, halo: 0.12, exposure: 1.0 };
  layout(); chart(); banyanData(); bind();
  if (/^#(banyan|dag)$/.test(location.hash)) setBanyan(true);
  $('loading').hidden = true;
  // Open on the import tree, then lift every file onto its floor (#tree stays on the tree).
  setMode(false, 0.01);
  if (!/^#tree$/.test(location.hash)) setTimeout(() => { if (view.t === 0 && !view.anim) setMode(true, 2.8); }, 900);
  requestAnimationFrame(frame);
  window.STACK = { viz, D, ST, view, setMode, showFile, showConcept, hidePop, flyTo };
}
main();
