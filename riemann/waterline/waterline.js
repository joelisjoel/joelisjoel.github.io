// The water line: the Lean proof of the Riemann Hypothesis as the community
// keeps it (one version), each file coloured by what its own note on the
// literature says, every citation linked. Uses the renderer of the main map
// (../viz.js). Data: data-tools/waterline.py in dendroslabs/video/riemann.
import { Viz, loadData, nameOf, clamp, ease, lerp, fmt } from '../viz.js';

const $ = id => document.getElementById(id);
const canvas = $('map');
const view = { yaw: 0.5, pitch: 0.16, auto: true, cam: null, fly: null, idle: 0, dirty: true };
let D, viz, M, dpr = 1, FILES = null;
const files = () => (FILES ||= fetch('data/files.json').then(r => r.json()));
const on = [1, 1, 1, 1, 1];
let lineOn = true;

const CAT = [ // colour, legend label, one line on why
  { css: 'var(--gold)', short: 'The result', label: 'The result, top down',
    why: 'Part of the theorem and its reduction (<code>Main</code>, <code>Statements</code>, <code>New/Reduction</code>): the steps that come down from the result. The repository’s guide tells readers to start here.' },
  { css: 'var(--green)', short: 'Known, in the new part', label: 'Known results in the new part',
    why: 'In the new argument (<code>New</code>), but its note says the result is known.' },
  { css: 'var(--orange)', short: 'The new argument', label: 'The new argument',
    why: 'In the new argument (<code>New</code>), and its note does not say the result is known. Written with Claude and checked by Lean, with no literature to compare it with: people may not have read it yet.' },
  { css: 'var(--blue)', short: 'Known theory', label: 'Known theory, re-proved (Lib)',
    why: 'Background theory (<code>Lib</code>): a result from the literature, proved again in Lean. Its note names the source or calls it known.' },
  { css: 'var(--pale)', short: 'Lib, no source', label: 'Lib, no source named',
    why: 'Background theory (<code>Lib</code>), but the file names no source.' },
];
const STATE = {
  confirmed: ['checked: the place cited was confirmed', true], second: ['checked at second hand', true],
  found: ['the work was found; no place given', false], notcmp: ['not compared with the source', false],
  unchecked: ['named in the file; not part of the community’s check', false], note: ['named in the file’s note', false],
};
const LINK = { link: 'link', arxiv: 'arXiv', doi: 'DOI', search: 'search' };

// ------------------------------------------------------------- camera ----
function size() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  let w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
  const cap = 2.8e6; if (w * h > cap) { const s = Math.sqrt(cap / (w * h)); w = Math.round(w * s); h = Math.round(h * s); dpr *= s; }
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; view.dirty = true; }
  viz.dpr = dpr; return [w, h];
}
const narrow = () => canvas.clientWidth < 760 || canvas.clientWidth < canvas.clientHeight;
const shifts = () => narrow() ? { shiftX: 0, shiftY: $('pop').hidden ? -0.3 : 0.32 } : { shiftX: $('pop').hidden ? 0.2 : -0.14, shiftY: 0 };
function fit(w, h) { const f = viz.framing(0, w, h, narrow()); return { ...f, ty: f.ty - 2, dist: f.dist * (narrow() ? 1.42 : 1.08) }; }
function camera(w, h) {
  const f = fit(w, h);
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
  for (let i = 0; i < 3; i++) view.cam[['tx', 'ty', 'tz'][i]] += (right[i] * ox - up[i] * oy) * k;
  view.cam.dist = clamp(view.cam.dist / f, 1.5, 600); view.dirty = true;
}
function flyTo(p, dist, dur = 1.3) { manual(); view.fly = { from: { ...view.cam }, to: { tx: p[0], ty: p[1], tz: p[2], dist }, t: 0, dur }; }
const P = n => { const S = D.st[0]; return [S.pos[n * 3], S.pos[n * 3 + 1], S.pos[n * 3 + 2]]; };

// ------------------------------------------------------ lines and rings ----
function ringRadius(d) {
  const S = D.st[0]; let r = 0;
  for (let i = 0; i < S.N; i++) if (Math.abs(S.depth[i] - d) <= 2) r = Math.max(r, Math.hypot(S.pos[i * 3], S.pos[i * 3 + 2]));
  return (r || S.rmax) * 1.12;
}
let RINGS = [];
function setLines() {
  const S = D.st[0];
  viz.pairs = { stage: 0, list: S.cross, color: [0.85, 0.92, 1.0], alpha: lineOn ? 0.15 : 0, width: 0.9 };
  const floor = -(S.depthMax + 2.5), r = S.rmax * 0.8;
  RINGS = [
    { y: -(M.deepestNew + 0.5), r: ringRadius(M.deepestNew), color: [0.96, 0.97, 1.0], alpha: lineOn ? 0.5 : 0, label: 'Deepest new file', sub: `${M.deepestNew} levels down. Below it, only known theory.` },
    { y: floor, r: r * 1.25, color: [0.30, 0.55, 1.0], alpha: 0.45, label: 'Floor: Mathlib · Tau Ceti', sub: 'the libraries the proof builds on' },
    { y: floor, r: r * 0.85, color: [0.30, 0.55, 1.0], alpha: 0.3 },
    { y: floor, r: r * 0.45, color: [0.30, 0.55, 1.0], alpha: 0.2 },
  ];
  viz.rings = RINGS.filter(R => R.alpha > 0);
  $('wl').innerHTML = `Water line<span class="opt">: ${lineOn ? 'on' : 'off'}</span>`; $('wl').setAttribute('aria-pressed', String(lineOn));
  view.dirty = true;
}
function placeLabels() {
  const box = $('labels'); box.innerHTML = '';
  for (const R of RINGS) {
    if (!R.label || R.alpha <= 0) continue;
    const left = !$('pop').hidden && !narrow();
    let best = null;
    for (let k = 0; k < 36; k++) {
      const t = 2 * Math.PI * k / 36, q = viz.project(R.r * Math.cos(t), R.y, R.r * Math.sin(t));
      if (q && (!best || (left ? q[0] < best[0] : q[0] > best[0]))) best = q;
    }
    if (!best) continue;
    const x = best[0] / dpr, y = best[1] / dpr;
    if (x < 0 || y < 0 || x > innerWidth - 40 || y > innerHeight) continue;
    const el = document.createElement('div'); el.className = 'lbl' + (left ? ' left' : '');
    el.style.left = `${left ? x : Math.min(x, innerWidth - 200)}px`; el.style.top = `${y}px`;
    el.innerHTML = `${R.label}<span>${R.sub}</span>`; box.appendChild(el);
  }
}

// ---------------------------------------------------------------- HUD ----
function legend() {
  const ul = $('legend'), C = M.cats;
  const row = (i, sw, label, n, sub, cls = '') => `<li class="${cls}"><button type="button" data-cat="${i}" aria-pressed="true"><span class="sw ${sw}" style="background:${CAT[i] ? CAT[i].css : 'var(--line)'}"></span><span><span class="full">${label}</span><span class="short">${CAT[i].short}</span>${sub ? `<small>${sub}</small>` : ''}</span><span class="n">${n}</span></button></li>`;
  ul.innerHTML = [
    row(0, '', CAT[0].label, fmt(C[0].files), 'the theorem and how it breaks into three theorems'),
    row(2, '', CAT[2].label, fmt(C[2].files), `${fmt(C[2].code / 1000)}k code lines of new, machine-written mathematics`),
    row(1, '', CAT[1].label, fmt(C[1].files), 'new folder, but the note says the result is known'),
    row(3, '', CAT[3].label, fmt(C[3].files), `${fmt(C[3].code / 1000)}k code lines; ${fmt(C[4].files)} more (pale) name no source`),
    `<li class="wide"><button type="button" data-line="1" aria-pressed="true"><span class="sw ln" style="background:var(--line)"></span><span>The water line<span class="short"></span><small>imports where the new argument rests on known theory</small></span><span class="n">${fmt(M.cross)}</span></button></li>`,
  ].join('');
  ul.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.line) { lineOn = !lineOn; b.setAttribute('aria-pressed', String(lineOn)); setLines(); return; }
    const i = +b.dataset.cat, v = on[i] ? 0 : 1; on[i] = v; if (i === 3) on[4] = v;
    b.setAttribute('aria-pressed', String(!!v)); viz.catAlpha = on.map(x => x ? 1 : 0.05); view.dirty = true;
  });
}
function about() {
  const ext = M.external, short = M.commit.slice(0, 7);
  $('abouttext').innerHTML = `
    <p>Each dot is a Lean file and each thread an import; a file’s height is the longest chain of imports from the theorem down to it (<a href="https://bosnadev.com/lab/riemann" rel="noopener">Mirza’s map method</a>). This is the proof as the Lean community keeps it on ${M.date}: the readable edition, refactored by about 120 contributors since Nov 25, ${fmt(M.files)} files and ${fmt(M.code)} code lines (<a href="https://github.com/leanprover-community/riemann-hypothesis/tree/${M.commit}" rel="noopener">${short}</a>). ${M.unused.length} files the proof no longer uses are left out.</p>
    <p><b>Where the colours come from.</b> Almost every file opens with a note headed “Relation to the literature”, written by the authors and the community. Gold is the theorem and its reduction (the folder <code>New/Reduction</code>). In the new argument (<code>New</code>), a file is green if its note says the result is known and orange if not. Background files (<code>Lib</code>) are blue, or pale when they name no source. We report what the files say; we did not check each claim. “Known” means the mathematics is in the literature, not that a person has read this Lean proof of it.</p>
    <p><b>Citations.</b> The community compared 227 citations with their sources (REFERENCES.md in the repository); each citation in a popup says how it was checked. A citation links to the work where the file gives a link, arXiv id or DOI, and otherwise to a Google Scholar search for it. Every popup links to the file’s lines on GitHub.</p>
    <p><b>The floor.</b> The proof also imports two outside libraries: Mathlib ${fmt(ext.Mathlib)} times, written and reviewed by people, and <a href="https://github.com/TauCetiProject/TauCeti" rel="noopener">Tau Ceti</a> ${fmt(ext.TauCeti)} times, written by AIs to a roadmap people set and review.</p>
    <p>Machine-checked; not yet read through by a mathematician. A human-readable write-up of the compact edition, made by AI agents and not yet refereed, is at <a href="https://nasqret.github.io/riemann-rev/writeup/" rel="noopener">riemann-rev</a>.</p>
    <p><a href="../">The shrinking map</a> · <a href="/projects/riemann/">The project and its videos</a></p>`;
}

// -------------------------------------------------------------- popup ----
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function nameHTML(n) { const k = n.lastIndexOf('.'); return k < 0 ? `<b>${esc(n)}</b>` : `<span class="dir">${esc(n.slice(0, k + 1))}</span><b>${esc(n.slice(k + 1))}</b>`; }
const plural = (n, one, many) => `${fmt(n)} ${n === 1 ? one : many}`;
function chainOf(node) { const S = D.st[0], out = []; let v = node; while (v >= 0) { out.push(v); v = S.par[v]; } return out; }
const safeURL = u => /^https:\/\//.test(u) ? u : '#'; // links come from the proof repo's notes
function citesHTML(f) {
  if (!f.cites.length) return '';
  const items = f.cites.map(c => {
    const [st, ok] = STATE[c.s] || ['', false];
    return `<li><a href="${esc(safeURL(c.u))}" target="_blank" rel="noopener">${esc(c.t)}</a><span class="tag">${LINK[c.k]} ↗</span><span class="st${ok ? ' ok' : ''}">${st}${c.via ? ` · cited in <code>${esc(c.via)}</code>` : ''}</span></li>`;
  }).join('');
  return `<p class="lk">Citations (${f.cites.length + f.more})</p><ul class="cites">${items}</ul>${f.more ? `<p class="note">and ${f.more} more in the file.</p>` : ''}`;
}
let tok = 0;
async function showFile(node, extra = '', title = '') {
  const t = ++tok, S = D.st[0], c = S.cat[node];
  viz.sel = { stage: 0, node }; viz.chain = { stage: 0, nodes: chainOf(node), width: 2, alpha: 0.85, color: [0.95, 0.96, 1] }; view.dirty = true;
  const [name, F] = await Promise.all([nameOf(D, node), files()]);
  if (t !== tok) return;
  const f = F[node];
  const kinds = [['thms', 'theorem', 'theorems'], ['defs', 'definition', 'definitions'], ['typs', 'type', 'types'], ['insts', 'instance', 'instances']]
    .filter(K => S[K[0]][node] > 0).map(K => plural(S[K[0]][node], K[1], K[2])).join(' · ') || 'no theorems or definitions';
  const why = CAT[c].why + (c === 1 || c === 3 ? (f.note ? ` It reads: “${esc(f.note.split(/(?<=\.)\s/)[0])}”` : '') : '');
  const dl = { thm: 'Theorems', def: 'Definitions', typ: 'Types', inst: 'Instances' };
  const decls = Object.entries(dl).map(([k, lab]) => { const xs = f.decls.filter(x => x[0] === k).map(x => x[1]); return xs.length ? `<p class="lem"><span class="lk" style="margin:0 4px 0 0">${lab}:</span> ${xs.slice(0, 6).map(x => `<code>${esc(x)}</code>`).join(' ')}${xs.length > 6 ? ' <span class="more">…</span>' : ''}</p>` : ''; }).join('');
  $('popbody').innerHTML = `${title}
    <p class="kind" style="color:${CAT[c].css}"><span class="sw" style="background:${CAT[c].css}"></span>${CAT[c].label}</p>
    <p class="nm">${nameHTML(name)}</p>
    <p class="why">${why}</p>${extra}
    <dl class="facts">
      <div><dt>Code lines</dt><dd>${fmt(f.code)}</dd></div>
      <div><dt>Depth</dt><dd>${fmt(S.depth[node])}</dd></div>
      <div><dt>Imports</dt><dd>${fmt(S.outdeg[node])}</dd></div>
      <div><dt>Imported by</dt><dd>${fmt(S.indeg[node])}</dd></div>
    </dl>
    <p class="note">Inside: ${kinds}.</p>
    ${citesHTML(f)}
    ${f.note ? `<details class="lit"><summary>The file’s note on the literature</summary><p>${esc(f.note)}</p></details>` : '<p class="note">This file has no note on the literature.</p>'}
    <a class="gh" href="${esc(safeURL(f.gh))}" target="_blank" rel="noopener">Read the file on GitHub ↗</a>
    ${decls}`;
  openPop();
}
async function showImport(node, parent) {
  const t = ++tok, S = D.st[0];
  viz.sel = { stage: 0, node, parent }; viz.chain = null; view.dirty = true;
  const [a, b] = await Promise.all([nameOf(D, parent), nameOf(D, node)]);
  if (t !== tok) return;
  const ca = S.cat[parent], cb = S.cat[node], crosses = ca <= 2 && cb >= 3;
  $('popbody').innerHTML = `<p class="kind" style="color:${crosses ? 'var(--line)' : 'var(--muted)'}">Import${crosses ? ' · crosses the water line' : ''}</p>
    <p class="nm">${nameHTML(a)}</p><p class="note" style="margin:2px 0">imports</p><p class="nm">${nameHTML(b)}</p>
    <p class="why">${crosses ? `Here the new argument (<span style="color:${CAT[ca].css}">${CAT[ca].short.toLowerCase()}</span>) rests on known theory (<span style="color:${CAT[cb].css}">${CAT[cb].short.toLowerCase()}</span>). ${fmt(M.cross)} imports cross the line like this.` : `Both files are ${CAT[ca].short === CAT[cb].short ? CAT[ca].short.toLowerCase() : `${CAT[ca].short.toLowerCase()} and ${CAT[cb].short.toLowerCase()}`}.`}</p>
    <p class="note">The thread is on ${esc(b.slice(b.lastIndexOf('.') + 1))}’s longest chain to the theorem.</p>`;
  openPop();
}
function openPop() { $('pop').hidden = false; document.body.classList.add('popopen'); view.dirty = true; }
function hidePop() { tok++; $('pop').hidden = true; document.body.classList.remove('popopen'); viz.sel = null; viz.chain = null; viz.hls = []; view.dirty = true; }

// --------------------------------------------------------------- walk ----
const WALK = [
  { at: 'main', title: 'The result', dist: 16, html: () => `<p class="story">At the top is the theorem. Its five statements use Mathlib’s own definitions and match a challenge that people wrote independently, so the question itself is human. The gold files below it are the reduction: how the theorem comes down to three theorems, A, B and C, and one main inequality. The repository’s guide tells readers to start here: <b>${M.cats[0].files} files</b>, ${fmt(M.cats[0].code)} code lines.</p>` },
  { at: 'oddSha', title: 'Known theory', dist: 18, html: () => `<p class="story">Blue is <code>Lib</code>: results from the literature, proved again in Lean. Class field theory, Galois representations, Shimura varieties, the Siegel–Weil formula. This file bounds odd class groups, a consequence of the main conjecture of Mazur and Wiles (1984). <b>${fmt(M.cats[3].files)} files</b> name a source; ${M.cats[4].files} (pale) do not.</p>` },
  { at: 'energy', title: 'The new argument', dist: 18, html: () => `<p class="story">Orange is the new argument: <b>${fmt(M.cats[2].files)} files, ${fmt(M.cats[2].code)} code lines</b>, written with Claude and checked by Lean, but not yet read by a mathematician. This file bounds the main term of a second moment. Its note calls the ingredients known (Kloosterman sums, Siegel’s formula) and lists related work, but not the result. That is what makes it new.</p>` },
  { at: 'siegel', title: 'Known islands', dist: 18, html: () => `<p class="story">A few files in the new argument prove known results in the form it needs. This one is Siegel’s lemma over number fields (Bombieri and Vaaler, 1983). There are <b>${M.cats[1].files}</b> green files like it.</p>` },
  { at: null, title: 'The water line', html: () => `<p class="story">Every white thread is an import from the new argument into known theory: <b>${fmt(M.cross)}</b> of them. No new file sits deeper than ${M.deepestNew} levels below the theorem; below that ring, everything is known theory. Under the map lies the floor: Mathlib, written and reviewed by people, and Tau Ceti, written by AIs.</p>
      <p class="story">Lean has checked every file. People wrote the question at the top and the library at the bottom, and know the blue theory from the literature. The orange middle is new: Lean has checked it, but there is no literature to check it against.</p>` },
];
async function walk(k) {
  const W = WALK[k], e = D.examples.walk;
  const nav = `<p class="steps">${k > 0 ? `<button class="act" data-k="${k - 1}">◀ Back</button>` : ''}${k < WALK.length - 1 ? `<button class="act" data-k="${k + 1}">Next: ${WALK[k + 1].title} ▶</button>` : `<button class="act" data-done="1">Explore ▶</button>`}</p>`;
  const head = `<p class="kind" style="color:var(--gold)">Walk · ${k + 1} of ${WALK.length}</p><p class="ttl">${W.title}</p>${W.html()}`;
  if (W.at) {
    const node = e[W.at];
    viz.hls = [{ stage: 0, nodes: chainOf(node), dim: 0.55, strength: 0 }];
    view.pitch = 0.22; flyTo(P(node), W.dist);
    await showFile(node, '', head + nav);
  } else {
    tok++; viz.sel = null; viz.chain = null; viz.hls = []; view.fly = null; view.auto = true; view.pitch = 0.16;
    if (!lineOn) { lineOn = true; document.querySelector('[data-line]').setAttribute('aria-pressed', 'true'); setLines(); }
    $('popbody').innerHTML = head + nav; openPop();
  }
  $('pop').scrollTop = 0;
}

// ---------------------------------------------------------------- loop ----
const drag = { pts: new Map(), moved: 0, lastDist: 0, lastMid: null, t0: 0 };
function frame(now) {
  const dt = Math.min(0.1, (now - (frame.last || now)) / 1000); frame.last = now;
  if (view.fly) { const F = view.fly; F.t += dt; const e = ease(clamp(F.t / F.dur));
    view.cam = { tx: lerp(F.from.tx, F.to.tx, e), ty: lerp(F.from.ty, F.to.ty, e), tz: lerp(F.from.tz, F.to.tz, e), dist: Math.exp(lerp(Math.log(F.from.dist), Math.log(F.to.dist), e)) };
    if (F.t >= F.dur) view.fly = null; view.dirty = true; }
  view.idle += dt;
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches && view.idle > 3 && !drag.pts.size && $('pop').hidden) { view.yaw += dt * 0.08; view.dirty = true; }
  const [w, h] = size();
  if (view.dirty) {
    const c = camera(w, h); viz.v = 0; viz.beadLines = true;
    viz.render(c, w, h, c.fit); placeLabels(); view.dirty = false;
  }
  requestAnimationFrame(frame);
}
function bind() {
  $('popclose').addEventListener('click', hidePop);
  $('pop').addEventListener('click', e => { const b = e.target.closest('button.act'); if (!b) return; if (b.dataset.done) hidePop(); else walk(+b.dataset.k); });
  $('walk').addEventListener('click', () => walk(0));
  $('aboutbtn').addEventListener('click', () => { const d = $('about'); d.open = !d.open; });
  $('about').addEventListener('toggle', () => document.body.classList.toggle('aboutopen', $('about').open));
  $('wl').addEventListener('click', () => document.querySelector('[data-line]').click());
  $('reset').addEventListener('click', () => { Object.assign(view, { yaw: 0.5, pitch: 0.16, auto: true, fly: null, dirty: true }); hidePop(); });
  window.addEventListener('keydown', e => { if (e.key === 'Escape') hidePop(); });
  const Pt = e => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) * dpr, (e.clientY - r.top) * dpr]; };
  canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); drag.pts.set(e.pointerId, Pt(e)); drag.moved = 0; drag.t0 = performance.now(); drag.button = e.button; drag.shift = e.shiftKey; drag.lastDist = 0; drag.lastMid = null; view.idle = 0; view.fly = null; });
  canvas.addEventListener('pointermove', e => {
    if (!drag.pts.has(e.pointerId)) return;
    const [px, py] = drag.pts.get(e.pointerId), [x, y] = Pt(e), dx = x - px, dy = y - py;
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
      const hit = viz.pick(pt[0], pt[1], 18 * dpr);
      if (hit && hit.type === 'file') { viz.hls = []; showFile(hit.node); }
      else if (hit) { viz.hls = []; showImport(hit.node, hit.parent); }
      else hidePop();
    }
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('wheel', e => { e.preventDefault(); const [x, y] = Pt(e); zoomAt(Math.exp(-e.deltaY * 0.0015), x, y); view.idle = 0; view.fly = null; }, { passive: false });
  window.addEventListener('resize', () => { view.dirty = true; });
}

async function main() {
  try {
    D = await loadData('data/');
    viz = new Viz(canvas, D);
  } catch (e) {
    console.error(e);
    $('loading').textContent = 'This map needs WebGL2, which this browser does not offer.'; return;
  }
  M = D.meta[0];
  $('eyebrow').innerHTML = `<span class="full">Lean proof of the Riemann Hypothesis</span><span class="short">The Riemann proof</span> · ${M.date}`;
  viz.look = { glow: 0.12, halo: 0.12, exposure: 1.0 };
  legend(); about(); setLines(); bind();
  $('loading').hidden = true; $('walk').disabled = false;
  window.WL = { viz, D, view, walk, showFile, hidePop };
  requestAnimationFrame(frame);
}
main();
