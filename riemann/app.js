// Riemann Proof Viz: page UI around viz.js. Slider + play over seven stages,
// orbit / zoom / pan, tap a dot (file) or thread (import) to identify it,
// fly to it, and three verified examples.
import { Viz, loadData, nameOf, lemmasOf, fate, STAGES, MODES, clamp, ease, lerp, smooth, fmt } from './viz.js';

const $ = id => document.getElementById(id);
const canvas = $('map');
const view = { v: 0, yaw: 0.5, pitch: 0.14, auto: true, cam: null, playing: false, play: null, idle: 0, dirty: true, fly: null };
let D, viz, dpr = 1;

// ------------------------------------------------------------- camera ----
function size() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  let w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
  const cap = 2.8e6; if (w * h > cap) { const s = Math.sqrt(cap / (w * h)); w = Math.round(w * s); h = Math.round(h * s); dpr *= s; }
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; view.dirty = true; }
  viz.dpr = dpr;
  return [w, h];
}
const narrow = () => canvas.clientWidth < 760 || canvas.clientWidth < canvas.clientHeight;
const shifts = () => narrow() ? { shiftX: 0, shiftY: $('pop').hidden ? -0.12 : 0.34 } : { shiftX: $('pop').hidden ? 0.18 : -0.12, shiftY: 0 };
function camera(w, h) {
  const f = viz.framing(view.v, w, h, narrow());
  if (view.auto) return { ...f, yaw: view.yaw, pitch: view.pitch, ...shifts(), fit: f.dist };
  return { ...view.cam, yaw: view.yaw, pitch: view.pitch, ...shifts(), fit: f.dist };
}
function manual(w, h) { if (view.auto) { const c = camera(w, h); view.cam = { tx: c.tx, ty: c.ty, tz: c.tz, dist: c.dist }; view.auto = false; } }
function basis() { const c = camera(canvas.width, canvas.height); return viz.camMatrix(c, canvas.width, canvas.height); }
const wpp = () => { const c = camera(canvas.width, canvas.height); return 2 * c.dist * Math.tan(15 * Math.PI / 180) / canvas.height; };
function pan(dx, dy) { // device px
  manual(canvas.width, canvas.height);
  const { right, up } = basis(), s = wpp();
  view.cam.tx -= (right[0] * dx - up[0] * dy) * s; view.cam.ty -= (right[1] * dx - up[1] * dy) * s; view.cam.tz -= (right[2] * dx - up[2] * dy) * s;
  view.dirty = true;
}
function zoomAt(f, sx, sy) { // f > 1 zooms in, toward screen point (device px)
  manual(canvas.width, canvas.height);
  const c = camera(canvas.width, canvas.height), { right, up } = basis(), s = wpp();
  const cx = canvas.width * (0.5 + (c.shiftX || 0) / 2), cy = canvas.height * (0.5 - (c.shiftY || 0) / 2);
  const ox = (sx - cx) * s, oy = (sy - cy) * s, k = 1 - 1 / f;
  view.cam.tx += (right[0] * ox - up[0] * oy) * k; view.cam.ty += (right[1] * ox - up[1] * oy) * k; view.cam.tz += (right[2] * ox - up[2] * oy) * k;
  view.cam.dist = clamp(view.cam.dist / f, 1.5, 3000);
  view.dirty = true;
}
function flyTo(target, dist, dur = 1.3) {
  manual(canvas.width, canvas.height);
  view.fly = { from: { ...view.cam }, to: { tx: target[0], ty: target[1], tz: target[2], dist }, t: 0, dur };
}
function fitNodes(stage, nodes) {
  const S = D.st[stage]; let mx = [Infinity, Infinity, Infinity], Mx = [-Infinity, -Infinity, -Infinity];
  for (const n of nodes) for (let k = 0; k < 3; k++) { const v = S.pos[n * 3 + k]; if (v < mx[k]) mx[k] = v; if (v > Mx[k]) Mx[k] = v; }
  const c = [(mx[0] + Mx[0]) / 2, (mx[1] + Mx[1]) / 2, (mx[2] + Mx[2]) / 2];
  const ext = Math.max(Mx[1] - mx[1], Math.hypot(Mx[0] - mx[0], Mx[2] - mx[2]) / Math.max(0.6, canvas.width / canvas.height), 4);
  return { c, dist: ext * 1.35 / (2 * Math.tan(15 * Math.PI / 180)) };
}

// ---------------------------------------------------------------- HUD ----
function counters(v) {
  const i = Math.min(Math.floor(v), D.loaded - 1), A = D.st[i], B = i + 1 < D.loaded ? D.st[i + 1] : null;
  const u = B && v > i ? ease(v - i) : 0;
  const lg = k => B ? Math.exp(lerp(Math.log(Math.max(1, A[k])), Math.log(Math.max(1, B[k])), u)) : A[k];
  return { files: lg('files'), lines: lg('lines'), code: lg('code'), imports: lg('imports'), chain: B ? lerp(A.chain, B.chain, u) : A.chain };
}
function hud() {
  const v = view.v, i = Math.min(Math.round(v), STAGES.length - 1), I = STAGES[i];
  $('stage').textContent = `${I.date} · ${I.title}`; $('who').textContent = I.who;
  const c = counters(v);
  for (const k of ['files', 'lines', 'code', 'imports', 'chain']) $('c-' + k).textContent = fmt(c[k]);
  const r = D.st[0].lines / c.lines;
  $('ratio').textContent = v < 0.02 ? 'the original' : `${r >= 10 ? Math.round(r) : r.toFixed(r < 1.1 ? 2 : 1)}× fewer lines than Nov 20`;
  $('beadnote').textContent = v >= 4.5 ? 'Dot size = lines in the file' : 'Bigger dots = files more others import';
  $('slider').value = v; $('slider').setAttribute('aria-valuetext', `${I.date}, ${I.title}`);
  document.querySelectorAll('.tick').forEach((t, k) => t.classList.toggle('on', k === i));
}

// -------------------------------------------------------------- popup ----
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function nameHTML(n) { const k = n.lastIndexOf('.'); return k < 0 ? `<b>${esc(n)}</b>` : `<span class="dir">${esc(n.slice(0, k + 1))}</span><b>${esc(n.slice(k + 1))}</b>`; }
function chainOf(stage, node) { const S = D.st[stage], out = []; let v = node; while (v >= 0) { out.push(v); v = S.par[v]; } return out; }
let popToken = 0;
async function showPop(hit, extra = '') {
  const tok = ++popToken, S = D.st[hit.stage], i = hit.node, pop = $('pop');
  viz.sel = { stage: hit.stage, node: i, parent: hit.type === 'import' ? hit.parent : undefined };
  viz.chain = hit.type === 'file' ? { stage: hit.stage, nodes: chainOf(hit.stage, i), width: 2.2, alpha: 0.9 } : null;
  view.dirty = true;
  const name = await nameOf(D, S.gid[i]);
  if (tok !== popToken) return;
  let html;
  if (hit.type === 'file') {
    const f = fate(D, hit.stage, i);
    let fateTxt = '';
    if (f.kind === 'cut') fateTxt = `Cut on ${STAGES[f.at].date}: not in the next version.`;
    else if (f.kind === 'merged') fateTxt = `Merged on ${STAGES[f.at].date} into <span class="nm" data-g="${D.st[f.stage].gid[f.node]}">…</span>`;
    else if (f.kind === 'rewrite') fateTxt = hit.stage === 4 ? 'In the last community version. The rewrite replaced the whole tree.' : `Survives every community round to ${STAGES[4].date}. The rewrite then replaced the whole tree.`;
    else if (f.kind === 'notcompact') fateTxt = 'Not in the compact edition under this name.';
    else fateTxt = hit.stage === 6 ? 'In the compact edition.' : '';
    const depth = S.depth[i];
    html = `<p class="kind">File · ${esc(STAGES[hit.stage].date)}</p>
      <p class="nm">${nameHTML(name)}</p>
      <dl class="facts">
        <div><dt>Lines</dt><dd>${fmt(S.flines[i])}</dd></div>
        <div><dt>Theorems</dt><dd>${fmt(S.thms[i])}</dd></div>
        <div><dt>Imports</dt><dd>${fmt(S.outdeg[i])} files</dd></div>
        <div><dt>Imported by</dt><dd>${fmt(S.indeg[i])} files</dd></div>
      </dl>
      <p class="note">${i === S.root ? 'The theorem: the top of the map.' : `${fmt(depth)} import${depth === 1 ? '' : 's'} below the theorem on its longest chain (shown in gold).`}</p>
      ${fateTxt ? `<p class="fate">${fateTxt}</p>` : ''}${extra}
      <p class="lem" id="lem"></p>`;
  } else {
    const pname = await nameOf(D, S.gid[hit.parent]);
    if (tok !== popToken) return;
    html = `<p class="kind">Import · ${esc(STAGES[hit.stage].date)}</p>
      <p class="nm">${nameHTML(name)}</p><p class="imp">imports</p><p class="nm">${nameHTML(pname)}</p>
      <p class="note">This thread is on the first file's longest chain to the theorem. Its width shows how many files hang below it (${fmt(S.size[i])}).</p>${extra}`;
  }
  $('popbody').innerHTML = html;
  pop.hidden = false; pop.dataset.stage = hit.stage; pop.dataset.node = i;
  for (const el of pop.querySelectorAll('[data-g]')) nameOf(D, +el.dataset.g).then(n => { el.innerHTML = nameHTML(n); });
  if (hit.type === 'file') lemmasOf(D, hit.stage, i).then(L => {
    if (!L || tok !== popToken || !$('lem')) return;
    $('lem').innerHTML = L.length ? `<span class="lk">Theorems and lemmas:</span> ${L.slice(0, 8).map(x => `<code>${esc(x)}</code>`).join(' ')}${L.length > 8 ? ` <span class="more">and ${L.length - 8} more</span>` : ''}` : '';
  });
}
function hidePop() { popToken++; $('pop').hidden = true; viz.sel = null; viz.chain = null; view.dirty = true; }

// ----------------------------------------------------------- examples ----
function animateV(to, dur) { view.play = { from: view.v, to, t: 0, dur }; view.playing = false; setPlayBtn(); }
const EX = {
  cut: () => {
    const e = D.examples.cut; setV(0); viz.hls = [{ stage: 0, nodes: e.nodes, dim: 0.8 }];
    const f = fitNodes(0, e.nodes.concat([e.file])); flyTo(f.c, f.dist);
    showPop({ type: 'file', stage: 0, node: e.file }, `<p class="story">On ${STAGES[1].date}, ${e.importLinesDeleted} of its 209 import lines were deleted and nothing else in it changed: it never used them. Below those imports hung <b>${fmt(e.files)} files</b> (${fmt(e.lines)} lines, ${fmt(e.theorems)} theorems, in gold) that nothing else used. All of them were cut.</p><button class="act" data-act="play01">Watch the cut ▶</button>`);
  },
  merge: () => {
    const e = D.examples.merge; setV(2); viz.hls = [{ stage: 2, nodes: e.nodes.concat([e.file]), dim: 0.85 }, { stage: 3, nodes: [e.dest], dim: 0.85 }];
    const S2 = D.st[2], fp = [S2.pos[e.file * 3], S2.pos[e.file * 3 + 1], S2.pos[e.file * 3 + 2]];
    let md = 4; for (const n of e.nodes) md = Math.max(md, Math.hypot(S2.pos[n * 3] - fp[0], S2.pos[n * 3 + 1] - fp[1], S2.pos[n * 3 + 2] - fp[2]));
    const f = fitNodes(2, e.nodes.concat([e.file])); view.pitch = 0.45; view.yaw = Math.atan2(f.c[0] - fp[0], f.c[2] - fp[2]) + Math.PI / 2;
    flyTo(f.c, md * 1.6 / (2 * Math.tan(15 * Math.PI / 180)));
    showPop({ type: 'file', stage: 2, node: e.file }, `<p class="story">On ${STAGES[3].date} the <b>${e.files} files</b> below it (in gold) were folded into it. Lines: ${fmt(e.linesBefore)} + ${fmt(e.linesIn)} → ${fmt(e.linesAfter)}. Theorems: ${fmt(e.thmsBefore)} before, ${fmt(e.thmsAfter)} after; every one kept (matched by name).</p><button class="act" data-act="play23">Watch the merge ▶</button>`);
  },
  chain: () => {
    const e = D.examples.chain.submission; setV(0); viz.hls = [{ stage: 0, nodes: e.nodes, dim: 0.75 }];
    view.auto = true; view.fly = null; hidePop();
    viz.chain = { stage: 0, nodes: e.nodes, width: 2.6, alpha: 1 }; view.dirty = true;
    showChainNote(0, e.nodes);
  },
};
async function showChainNote(stage, nodes) {
  const deep = await nameOf(D, D.st[stage].gid[nodes[0]]);
  const other = stage === 0 ? `<button class="act" data-act="chainC">Compare: compact edition ▶</button>` : `<button class="act" data-act="chainS">◀ Back to Nov 20</button>`;
  $('popbody').innerHTML = `<p class="kind">Longest chain · ${STAGES[stage].date}</p>
    <p class="story">The longest chain of imports runs <b>${nodes.length} files</b> from the theorem down to</p><p class="nm">${nameHTML(deep)}</p>
    <p class="note">${stage === 0 ? 'Every file on it is needed for the one above it, so this chain sets the height of the map.' : 'The same theorem, 55 files deep instead of 203.'}</p>${other}`;
  $('pop').hidden = false; viz.sel = null;
}
function setV(v) { view.v = clamp(v, 0, D.loaded - 1); view.play = null; view.dirty = true; }

// ---------------------------------------------------------------- loop ----
function frame(now) {
  const dt = Math.min(0.1, (now - (frame.last || now)) / 1000); frame.last = now;
  if (view.playing) {
    view.playT += dt; const per = 4.2, k = Math.floor(view.playT / per), f = view.playT % per;
    view.v = Math.min(D.loaded - 1, k + (f < 1.2 ? 0 : ease(Math.min(1, (f - 1.2) / 3.0))));
    if (view.v >= STAGES.length - 1 && view.playT > (STAGES.length - 1) * per + 1) { view.playing = false; setPlayBtn(); }
    view.dirty = true;
  }
  if (view.play) { const p = view.play; p.t += dt; view.v = lerp(p.from, p.to, ease(clamp(p.t / p.dur))); if (p.t >= p.dur) view.play = null; view.dirty = true; }
  if (view.fly) { const F = view.fly; F.t += dt; const e = ease(clamp(F.t / F.dur));
    view.cam = { tx: lerp(F.from.tx, F.to.tx, e), ty: lerp(F.from.ty, F.to.ty, e), tz: lerp(F.from.tz, F.to.tz, e), dist: Math.exp(lerp(Math.log(F.from.dist), Math.log(F.to.dist), e)) };
    if (F.t >= F.dur) view.fly = null; view.dirty = true; }
  view.idle += dt;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduce && view.idle > 3 && !drag.pts.size && $('pop').hidden) { view.yaw += dt * 0.1; view.dirty = true; }
  const [w, h] = size();
  if (view.dirty) {
    const c = camera(w, h);
    viz.beadLines = view.v >= 4.5;
    viz.v = view.v;
    viz.render(c, w, h, c.fit);
    hud();
    view.dirty = false;
  }
  requestAnimationFrame(frame);
}
function setPlayBtn() { const b = $('play'); b.textContent = view.playing ? '❚❚' : '▶'; b.setAttribute('aria-label', view.playing ? 'Pause' : 'Play the five days'); }

// ----------------------------------------------------------- controls ----
const drag = { pts: new Map(), moved: 0, lastDist: 0, lastMid: null, t0: 0, lastTap: 0 };
function bind() {
  const slider = $('slider');
  slider.addEventListener('input', () => { view.playing = false; setPlayBtn(); setV(+slider.value); view.idle = 0; });
  $('play').addEventListener('click', () => { view.playing = !view.playing; if (view.playing) { if (view.v >= STAGES.length - 1.001) view.v = 0; view.playT = view.v * 4.2 + (view.v % 1 ? 1.2 : 0); } setPlayBtn(); view.dirty = true; });
  $('reset').addEventListener('click', () => { Object.assign(view, { yaw: 0.5, pitch: 0.14, auto: true, fly: null, dirty: true }); viz.hls = []; hidePop(); });
  $('popclose').addEventListener('click', hidePop);
  $('pop').addEventListener('click', e => {
    const a = e.target.closest('[data-act]'); if (!a) return;
    const act = a.dataset.act;
    if (act === 'fly') { const st = +$('pop').dataset.stage, n = +$('pop').dataset.node, p = viz.posOf(st, n); if (p) flyTo(p, 12); }
    if (act === 'play01') animateV(1, 4.5);
    if (act === 'play23') animateV(3, 5);
    if (act === 'chainC') { const e2 = D.examples.chain.compact; setV(6); viz.hls = [{ stage: 6, nodes: e2.nodes, dim: 0.7 }]; viz.chain = { stage: 6, nodes: e2.nodes, width: 2.6, alpha: 1 }; view.auto = true; showChainNote(6, e2.nodes); }
    if (act === 'chainS') EX.chain();
  });
  document.querySelectorAll('[data-ex]').forEach(b => b.addEventListener('click', () => { if (D.loaded < STAGES.length || !D.examples) return; $('exmenu').open = false; EX[b.dataset.ex](); }));
  window.addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT') return;
    if (e.key === ' ') { e.preventDefault(); $('play').click(); }
    if (e.key === 'Escape') hidePop();
    if (e.key === 'ArrowRight') setV(Math.floor(view.v) + 1);
    if (e.key === 'ArrowLeft') setV(Math.ceil(view.v) - 1);
  });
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
      const hit = viz.pick(pt[0], pt[1], 18 * dpr);
      if (hit) { showPop(hit); if (dbl) { const p = viz.posOf(hit.stage, hit.node); if (p) flyTo(p, 12); } }
      else if (dbl) $('reset').click();
      else hidePop();
    }
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('wheel', e => { e.preventDefault(); const [x, y] = P(e); zoomAt(Math.exp(-e.deltaY * 0.0015), x, y); view.idle = 0; view.fly = null; }, { passive: false });
  window.addEventListener('resize', () => { view.dirty = true; });
}

// --------------------------------------------------------------- start ----
async function main() {
  STAGES.forEach((s, k) => {
    const b = document.createElement('button'); b.className = 'tick'; b.type = 'button'; b.textContent = s.tick; b.title = `${s.date} · ${s.title}`;
    b.style.left = `${(k / (STAGES.length - 1)) * 100}%`; b.addEventListener('click', () => setV(k)); $('ticks').appendChild(b);
  });
  let started = false;
  try {
    D = await loadData('data/', p => { $('bar').style.width = `${(p * 100).toFixed(1)}%`; }, d => {
      D = d;
      try { viz = new Viz(canvas, D); } catch (e) { $('loading').textContent = 'This page needs WebGL2, which this browser does not offer. The video on the Projects page shows the same thing.'; throw e; }
      bind(); $('loading').hidden = true; started = true; requestAnimationFrame(frame);
    });
  } catch (e) { console.error(e); return; }
  viz.D = D;
  $('loadnote').hidden = true; $('play').disabled = false; $('exbtn').disabled = false; view.dirty = true;
  window.VIZ = { viz, D, view, EX, setV, flyTo, showPop, hidePop };
}
main();
