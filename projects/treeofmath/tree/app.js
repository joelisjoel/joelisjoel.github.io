/* Left to Solve tree (joelisjoel.org/projects/treeofmath/tree/; /lts/, /projects/lefttosolve/tree/ and /projects/learntosolve/tree/ redirect here). Style: viz/20261129a.
   The whole of lefttosolve.com as one radial tree: root → six source families → problems (the canopy)
   → reductions → steps → reductions … Claims shared by several problems' trees are violet hubs wired
   to every copy. The RH view colours everything that touches the Riemann Hypothesis yellow.

   Drawing: the full scene goes into an offscreen layer. While a finger, the wheel or a camera flight
   moves the view, the page only shows that bitmap transformed (with a whole-tree layer behind it, so
   nothing is ever blank) and draws the full scene again ~150 ms after the motion ends. Labels and the
   selection are cheap and drawn live on top. Gestures follow style/viz/20261129a/controls.ts (joelisjoel/Saga)
   (2D: a one-finger drag pans). Data: data.js (window.LTS), built by export_layout.py (see CLAUDE.md). */
(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const fmt = x => Number(x).toLocaleString('en-US');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const plural = (k, one, many) => `${fmt(k)} ${k === 1 ? one : many}`;
  // What changed after this tree's data (Dec 13, 2026). Which steps, and the files: ../riemann-steps.md
  const RH_JAN = ' The day before, OpenAI had released a claimed proof of the extended Riemann hypothesis, which includes RH. The paper and its Lean files are in <a href="https://github.com/openai/math" target="_blank" rel="noopener">OpenAI’s repository</a>; the paper isn’t refereed yet. By January 1, 2027, RH was a closed step in at least five problems on the site, through proofs adapted from those files.';
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Gesture constants from style/viz/20261129a/controls.ts in joelisjoel/Saga (2D pages pick with 16px).
  const TAP_MOVE_PX = 8, TAP_MS = 500, DOUBLE_TAP_MS = 320, PICK_PX = 16;
  const RENDER_AFTER_MS = 150;
  const DATA_URL = 'data.js?v=20261213a';

  // ---- geometry: depth → radius in world units (crown radius 1); KX widens the crown ----
  const R2 = 0.6, RMAX = 1.0, KX = 1.28, ROOT_Y = 0.34;
  const rad = d => d === 0 ? 0 : d === 1 ? 0.24 : d === 2 ? R2 : R2 + (RMAX - R2) * (1 - Math.exp(-(d - 2) / 12));
  const jit = j => { let h = (j + 1) * 2654435761 >>> 0; h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; return (h % 1000) / 1000 - 0.5; };
  // world bounding box of the whole picture, labels included
  const WORLD = { x0: -1.06, x1: 1.06, y0: -1.1, y1: ROOT_Y + 0.1 };

  // ---- colours ----
  const BG = '#000103';
  const RGB = { unf: '46,128,160', open: '95,211,240', proved: '200,251,255', hub: '185,168,255', yellow: '255,225,77', trunk: '95,211,240', amber: '255,181,71' };
  const col = (k, a) => `rgba(${RGB[k]},${a.toFixed(3)})`;
  const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

  // Short names for the problems labelled in the RH view; any other id falls back to its title.
  const SHORT = {
    'Erdos462.erdos_462': 'Erdős 462',
    'Erdos233.erdos_233.variants.upper_bound_unconditional': 'Erdős 233',
    'Mills.mem_Ioo': 'Mills’ constant',
    'Idoneal.idoneal_numbers_completeness': 'Idoneal numbers',
    'DensityHypothesis.density_hypothesis_zeta_zeros': 'Density hypothesis',
    'RiemannHypothesis.weil_positivity_criterion_rhs': 'Weil criterion',
    'RiemannHypothesis.beurling_nyman_criterion_rhs': 'Beurling–Nyman',
    'wp-lindelof-hypothesis-that-for-all-varepsilon-0-zeta-1-2-it-o-t-varepsilon': 'Lindelöf hypothesis',
    'wp-find-the-value-of-the-de-bruijn-newman-constant': 'De Bruijn–Newman constant',
    'mo-338593': 'π(x) − Li(x)',
    'mo-226014': 'Sum of hyperbolic cosines',
    'oeis-a234800': 'OEIS A234800',
    'oeis-a335263': 'OEIS A335263',
  };
  // The guided walk's problem on the canopy (falls back to the first one-step problem if it is gone).
  const WALK_PROBLEM = 'CollatzConjecture.collatz_conjecture';

  const STATUS = ['not stated in Lean', 'open', 'closed', 'settled elsewhere'];
  const STATUS_LONG = [
    'Not yet stated in Lean, so nothing can be proved about it on the site yet.',
    'Stated in Lean and still open: no proof has been accepted.',
    'Closed on the site: the checker accepted a proof of it, directly or through a reduction whose steps are all closed.',
    'Settled elsewhere: answered outside the site, so it is not proved here.',
  ];

  // ---- data (filled in start()) ----
  let D, S, n;
  let NP, NA, ND, NT, NS, NY;       // parent, angle (deg), depth, type, status, RH tier
  let X, Y;                          // world position
  let C1X, C1Y, C2X, C2Y;            // bezier controls for trunk and problem branches
  let PR, PK, NCH, HUBOF;            // problem node of each node, problem index, child count, hub of a step
  let SX, SY;                        // scratch: screen positions
  let famOfNode, famStats, probAgg, hubRH, hubGRH, oneStep, topHubs, biggest;

  // ---- canvas, view, layers ----
  const cv = $('cv'), ctx = cv.getContext('2d', { alpha: false });
  let W = 0, H = 0, dpr = 1;
  let view = null, atHome = true;
  const RH_VIEWS = new Set(['rh', 'hub-rh', 'hub-grh', 'one-step', 'walk-5']);   // views that open in the RH view
  let mode = initialMode();
  const mkLayer = () => { const c = document.createElement('canvas'); return { cv: c, ctx: c.getContext('2d', { alpha: false }), ok: false, v: null, W: 0, H: 0, dpr: 1, mode: null }; };
  const cur = mkLayer(), homes = { all: mkLayer(), rh: mkLayer() };
  const renderMs = [];
  let ready = false, raf = 0, renderTimer = 0, homeTimer = 0, fly = null, flyTimer = 0;
  let sel = null, walkAt = -1;
  const pts = new Map();

  // ================================================================== loading ====
  function load() {
    const s = document.createElement('script');
    s.src = DATA_URL;
    s.onload = () => {
      if (!window.LTS) return failed();
      $('loadmsg').textContent = `Drawing ${fmt(window.LTS.nodes.p.length)} points…`;
      $('loadnote').innerHTML = 'Every problem, reduction and step on <a href="https://lefttosolve.com/" target="_blank" rel="noopener">lefttosolve.com</a>';
      // let the message paint before the setup and the first full render block the page
      requestAnimationFrame(() => setTimeout(() => { try { start(window.LTS); } catch (e) { console.error(e); failed(); } }, 0));
    };
    s.onerror = failed;
    document.head.appendChild(s);
  }
  function failed() {
    $('loadmsg').textContent = 'The tree’s data didn’t load. Reload the page to try again.';
    $('loadbar').hidden = true;
  }

  // ==================================================================== setup ====
  function start(data) {
    D = data; S = D.stats;
    const Nd = D.nodes;
    n = Nd.p.length;
    NP = Int32Array.from(Nd.p); NA = Float32Array.from(Nd.a); ND = Int16Array.from(Nd.d);
    NT = Int8Array.from(Nd.t); NS = Int8Array.from(Nd.s); NY = Int8Array.from(Nd.y);
    X = new Float32Array(n); Y = new Float32Array(n);
    C1X = new Float32Array(n); C1Y = new Float32Array(n); C2X = new Float32Array(n); C2Y = new Float32Array(n);
    SX = new Float32Array(n); SY = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const a = NA[i] * Math.PI / 180;
      let r = rad(ND[i]);
      if (ND[i] >= 3) r += jit(i) * 0.9 * (rad(ND[i] + 1) - rad(ND[i]));   // break the depth rings into a cloud
      if (ND[i] === 0) { X[i] = 0; Y[i] = ROOT_Y; } else { X[i] = r * Math.cos(a); Y[i] = r * Math.sin(a); }
    }
    for (let j = 1; j < n; j++) {   // curved edges: root → family (trunk) and family → problem
      const i = NP[j], aj = NA[j] * Math.PI / 180, ai = NA[i] * Math.PI / 180;
      if (NT[j] === 1) { C1X[j] = 0; C1Y[j] = ROOT_Y * 0.25; C2X[j] = 0.06 * Math.cos(aj); C2Y[j] = 0.06 * Math.sin(aj); }
      else if (NT[j] === 2) {
        const rm = (rad(ND[i]) + rad(ND[j])) / 2;
        C1X[j] = rm * Math.cos(ai); C1Y[j] = rm * Math.sin(ai); C2X[j] = rm * 1.25 * Math.cos(aj); C2Y[j] = rm * 1.25 * Math.sin(aj);
      }
    }
    // problem of every node (parents always come before their children in the arrays)
    PR = new Int32Array(n).fill(-1); PK = new Int32Array(n).fill(-1); NCH = new Int32Array(n);
    D.problems.i.forEach((j, k) => { PK[j] = k; });
    for (let j = 0; j < n; j++) {
      if (NT[j] === 2) PR[j] = j; else if (NT[j] > 2) PR[j] = PR[NP[j]];
      if (j) NCH[NP[j]]++;
    }
    // per-problem totals (by node index) and per-family totals
    probAgg = { red: new Int32Array(n), step: new Int32Array(n), stepP: new Int32Array(n), md: new Int16Array(n) };
    famOfNode = new Map(D.families.map((f, k) => [f.i, k]));
    famStats = D.families.map(() => ({ red: 0, step: 0 }));
    for (let j = 0; j < n; j++) {
      const p = PR[j]; if (p < 0 || p === j) continue;
      const f = famOfNode.get(NP[p]);
      if (NT[j] === 3) { probAgg.red[p]++; famStats[f].red++; }
      else { probAgg.step[p]++; famStats[f].step++; if (NS[j] === 2) probAgg.stepP[p]++; }
      if (ND[j] - 2 > probAgg.md[p]) probAgg.md[p] = ND[j] - 2;
    }
    // hubs: placed at the circular mean of their copies' angles; the more problems share a claim, the deeper it sits toward the trunk
    HUBOF = new Int32Array(n).fill(-1);
    D.hubs.forEach((h, k) => {
      let sx = 0, sy = 0;
      for (const m of h.m) { const a = NA[m] * Math.PI / 180; sx += Math.cos(a); sy += Math.sin(a); HUBOF[m] = k; }
      const a = Math.atan2(sy, sx), r = R2 * Math.max(0.3, 0.86 - 0.06 * Math.min(h.tr, 9));
      h.x = r * Math.cos(a); h.y = r * Math.sin(a); h.k_ = k;
      h.probs = [...new Set(h.m.map(m => PR[m]))];
    });
    hubRH = D.hubs.find(h => h.k === 'RH');
    hubGRH = D.hubs.find(h => h.k === 'GRH');
    topHubs = D.hubs.filter(h => h.n).sort((a, b) => b.tr - a.tr || b.c - a.c).slice(0, 6);
    oneStep = D.onestep.map(id => D.problems.id.indexOf(id)).filter(k => k >= 0).map(k => D.problems.i[k]);
    biggest = D.problems.i.reduce((b, j) => probAgg.red[j] + probAgg.step[j] > probAgg.red[b] + probAgg.step[b] ? j : b, D.problems.i[0]);
    buildGrid();

    hudText(); aboutText();
    resize(true);
    window.addEventListener('resize', () => resize(false));
    window.addEventListener('hashchange', () => goTo(parseHash()));
    bindControls();
    for (const b of document.querySelectorAll('.vz-btn, #newto')) b.disabled = false;
    $('loading').hidden = true;
    ready = true;
    window.LTSVIZ = { D, get view() { return view; }, get mode() { return mode; }, renderMs, pick, hubScreen, nodeScreen, showHit, walk, setMode, resetView, problemNode, get sel() { return sel; }, get flying() { return !!fly || !!flyTimer; },
      goTo, parseHash, hashFor, resolveView, viewNames, worldAt: (px, py) => worldAt(view, px, py), homeS };
    if (location.hash) goTo(parseHash());
  }

  // ================================================================ view math ====
  const sx = (x, v = view) => v.cx + x * v.s * KX;
  const sy = (y, v = view) => v.cy + y * v.s;
  const worldAt = (v, px, py) => [(px - v.cx) / (v.s * KX), (py - v.cy) / v.s];

  // the part of the screen the picture may use, given the panels over it
  function freeRect(forWalk) {
    const c = $('controls').getBoundingClientRect(), h = $('hud').getBoundingClientRect();
    const pop = $('pop'), p = pop.hidden ? null : pop.getBoundingClientRect();
    const phone = W <= 760;
    let x0 = 8, x1 = W - 8, y0 = 8, y1 = c.top + 10;
    if (phone) { y0 = h.bottom + 6; if (p) y1 = Math.min(y1, p.top - 6); }
    else if (forWalk) {
      if (p) x1 = p.left - 10;
      if (x1 - (h.right + 10) > 320) x0 = h.right + 10; else y0 = h.bottom + 6;
    } else y0 = 16;
    if (y1 - y0 < 120) y0 = Math.max(0, y1 - 120);
    return { x0, x1, y0, y1 };
  }
  // the whole tree beside the popover: on wide screens it may pass under the HUD's empty lower edge
  function wholeRect() {
    const r = freeRect(true);
    if (W > 760) { r.x0 = 8; r.y0 = 16; }
    return r;
  }
  // fit a world box into a screen rect
  function fitBox(b, r, pad = 0.06) {
    const bw = Math.max(1e-4, b.x1 - b.x0), bh = Math.max(1e-4, b.y1 - b.y0);
    const s = Math.min((r.x1 - r.x0) / (bw * KX * (1 + 2 * pad)), (r.y1 - r.y0) / (bh * (1 + 2 * pad)));
    const v = { s: clamp(s, homeS() * 0.5, homeS() * 3000) };
    v.cx = (r.x0 + r.x1) / 2 - (b.x0 + b.x1) / 2 * v.s * KX;
    v.cy = (r.y0 + r.y1) / 2 - (b.y0 + b.y1) / 2 * v.s;
    return v;
  }
  let homeView = null;
  const homeS = () => homeView ? homeView.s : 100;
  function computeHome() {
    // the whole tree, as wide as the screen allows, centred in the free space (phones: below the HUD)
    const r = freeRect(false), phone = W <= 760;
    const sW = (W - (phone ? 12 : 60)) / (2 * KX * (phone ? 1.0 : 1.06)), sH = (r.y1 - r.y0) / (WORLD.y1 - WORLD.y0);
    const s = Math.min(sW, sH);
    return { s, cx: W / 2 + (W > 1100 ? 40 : 0), cy: (r.y0 + r.y1) / 2 - (WORLD.y0 + WORLD.y1) / 2 * s };
  }
  const sameView = (a, b) => a && b && Math.abs(a.s - b.s) < 1e-6 * b.s && Math.abs(a.cx - b.cx) < 0.01 && Math.abs(a.cy - b.cy) < 0.01;

  function resize(first) {
    const oldW = W, oldH = H, oldHome = homeView;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    homeView = computeHome();
    if (first || atHome || !view) view = { ...homeView };
    else {
      // keep the world point at the centre where it was, at the same zoom relative to the whole tree
      const c = worldAt(view, oldW / 2, oldH / 2), s = view.s * homeView.s / oldHome.s;
      view = { s, cx: W / 2 - c[0] * s * KX, cy: H / 2 - c[1] * s };
    }
    homes.all.ok = homes.rh.ok = false;
    if (first) { renderNow(); return; }
    scheduleRender(RENDER_AFTER_MS);
    frame();
  }

  // ================================================================ rendering ====
  function sizeLayer(L) {
    const w = Math.round(W * dpr), h = Math.round(H * dpr);
    if (L.cv.width !== w || L.cv.height !== h) { L.cv.width = w; L.cv.height = h; }
    L.W = W; L.H = H; L.dpr = dpr;
  }

  // Draw the whole scene for view v and the current mode into layer L.
  function renderScene(L, v) {
    const t0 = performance.now();
    sizeLayer(L);
    const c = L.ctx;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = BG; c.fillRect(0, 0, W, H);
    const rh = mode === 'rh', dimK = rh ? 0.22 : 1;
    const z = Math.max(1, v.s / homeS()), zw = Math.sqrt(z), zd = Math.min(2.4, Math.pow(z, 0.25));
    const sk = v.s * KX, cx = v.cx, cy = v.cy, s = v.s;
    for (let i = 0; i < n; i++) { SX[i] = cx + X[i] * sk; SY[i] = cy + Y[i] * s; }
    const m = 30, x0 = -m, x1 = W + m, y0 = -m, y1 = H + m;
    const off = (ax, bx, ay, by) => (ax < x0 && bx < x0) || (ax > x1 && bx > x1) || (ay < y0 && by < y0) || (ay > y1 && by > y1);
    const off4 = (ax, bx, cx_, dx, ay, by, cy_, dy) => Math.max(ax, bx, cx_, dx) < x0 || Math.min(ax, bx, cx_, dx) > x1 || Math.max(ay, by, cy_, dy) < y0 || Math.min(ay, by, cy_, dy) > y1;

    // ground glow under the trunk
    c.globalCompositeOperation = 'lighter';
    const gx = SX[0], gy = SY[0];
    // a flattened radial glow (an ellipse 0.55 wide and 0.2 tall), so it fades out on every side
    c.save(); c.translate(gx, gy); c.scale(1, 0.36);
    const g = c.createRadialGradient(0, 0, 4, 0, 0, s * 0.55);
    g.addColorStop(0, rh ? 'rgba(255,181,71,0.10)' : 'rgba(255,181,71,0.22)'); g.addColorStop(1, 'rgba(255,181,71,0)');
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, s * 0.55, 0, 7); c.fill(); c.restore();

    // edges, batched by style: 0 trunk, 1-3 problem branches by status, 4 open twigs, 5 proved twigs
    const B = [new Path2D(), new Path2D(), new Path2D(), new Path2D(), new Path2D(), new Path2D()];
    for (let j = 1; j < n; j++) {
      const i = NP[j], t = NT[j], ax = SX[i], ay = SY[i], bx = SX[j], by = SY[j];
      if (t <= 2) {
        const c1x = cx + C1X[j] * sk, c1y = cy + C1Y[j] * s, c2x = cx + C2X[j] * sk, c2y = cy + C2Y[j] * s;
        if (off4(ax, bx, c1x, c2x, ay, by, c1y, c2y)) continue;
        const p = t === 1 ? B[0] : B[NS[j] === 0 ? 1 : NS[j] === 1 ? 2 : 3];
        p.moveTo(ax, ay); p.bezierCurveTo(c1x, c1y, c2x, c2y, bx, by);
      } else {
        if (off(ax, bx, ay, by)) continue;
        const p = NS[j] === 2 ? B[5] : B[4];
        p.moveTo(ax, ay); p.lineTo(bx, by);
      }
    }
    // the family → problem fans use normal blending, so 60,000 of them don't burn out to white
    c.globalCompositeOperation = 'source-over'; c.lineCap = 'round';
    const stroke = (p, k, w, a) => { c.strokeStyle = col(k, a); c.lineWidth = w * zw; c.stroke(p); };
    stroke(B[1], 'unf', 0.4, 0.03 * dimK); stroke(B[2], 'open', 0.45, 0.05 * dimK); stroke(B[3], 'proved', 0.45, 0.06 * dimK);
    c.globalCompositeOperation = 'lighter';
    stroke(B[0], 'trunk', 7, 0.55 * dimK); stroke(B[4], 'open', 0.6, 0.2 * dimK); stroke(B[5], 'proved', 0.6, 0.26 * dimK);

    // the canopy: every problem as a point on the arc (normal blending); steps as glints beyond it (glow)
    const dots = [[2, 0, 'unf', 0.45, 1.2, 0], [2, 1, 'open', 0.7, 1.4, 0], [2, 2, 'proved', 0.75, 1.5, 0], [2, 3, 'proved', 0.75, 1.5, 0],
      [4, 2, 'proved', 0.5, 1.3, 1], [4, 1, 'open', 0.32, 1.1, 1]];
    const DP = dots.map(() => new Path2D());
    for (let j = 0; j < n; j++) {
      const t = NT[j]; if (t !== 2 && t !== 4) continue;
      const x = SX[j], y = SY[j]; if (x < x0 || x > x1 || y < y0 || y > y1) continue;
      const k = t === 2 ? NS[j] : NS[j] === 2 ? 4 : 5, size = dots[k][4] * zd;
      DP[k].rect(x - size / 2, y - size / 2, size, size);
    }
    dots.forEach(([, , key, a, , glow], k) => { c.globalCompositeOperation = glow ? 'lighter' : 'source-over'; c.fillStyle = col(key, a * dimK); c.fill(DP[k]); });

    // hubs: shared claims, wired to every copy
    c.globalCompositeOperation = 'lighter';
    const wires = new Path2D(), isRHk = h => h.k === 'RH' || h.k === 'GRH';
    for (const h of D.hubs) {
      if (rh && isRHk(h)) continue;
      hubWires(wires, h, v);
    }
    c.strokeStyle = col('hub', rh ? 0.12 : 0.34); c.lineWidth = 0.9 * Math.pow(z, 0.25); c.stroke(wires);
    for (const h of D.hubs) {
      if (rh && isRHk(h)) continue;
      c.fillStyle = col('hub', rh ? 0.3 : 0.85);
      c.beginPath(); c.arc(sx(h.x, v), sy(h.y, v), hubR(h, z), 0, 7); c.fill();
    }
    if (rh) drawRH(c, v, z, zw);
    c.globalCompositeOperation = 'source-over';
    L.ok = true; L.v = { ...v }; L.mode = mode;
    const ms = performance.now() - t0;
    renderMs.push(Math.round(ms));
    return ms;
  }
  const hubR = (h, z = 1) => (1.4 + 0.7 * Math.min(h.tr, 9)) * Math.min(1.8, Math.pow(z, 0.15));
  function hubWires(path, h, v) {
    const hx = sx(h.x, v), hy = sy(h.y, v);
    for (const m of h.m) {
      const qx = sx((h.x + X[m]) * 0.42, v), qy = sy((h.y + Y[m]) * 0.42, v), mx = sx(X[m], v), my = sy(Y[m], v);
      if (Math.max(hx, qx, mx) < -30 || Math.min(hx, qx, mx) > W + 30 || Math.max(hy, qy, my) < -30 || Math.min(hy, qy, my) > H + 30) continue;
      path.moveTo(hx, hy); path.quadraticCurveTo(qx, qy, mx, my);
    }
  }

  function drawRH(c, v, z, zw) {
    c.globalCompositeOperation = 'source-over';   // keep the yellow pure where it crosses the cyan
    // every node with an RH tier: its incoming edge, by tier
    const tiers = [null, [0.35, 0.8], [0.75, 1.1], [0.95, 1.3], [1, 1.6]], TP = tiers.map(() => new Path2D());
    for (let j = 1; j < n; j++) {
      const y = NY[j]; if (!y || NT[j] < 2) continue;
      const i = NP[j], p = TP[y];
      p.moveTo(SX[i], SY[i]);
      if (NT[j] === 2) p.bezierCurveTo(sx(C1X[j], v), sy(C1Y[j], v), sx(C2X[j], v), sy(C2Y[j], v), SX[j], SY[j]); else p.lineTo(SX[j], SY[j]);
    }
    for (let y = 1; y <= 4; y++) { c.strokeStyle = col('yellow', tiers[y][0]); c.lineWidth = tiers[y][1] * zw; c.stroke(TP[y]); }
    // RH and GRH hubs, linked to every copy
    for (const h of [hubRH, hubGRH]) {
      if (!h) continue;
      const p = new Path2D(); hubWires(p, h, v);
      c.strokeStyle = col('yellow', 0.85); c.lineWidth = 1.6 * zw; c.stroke(p);
      c.fillStyle = col('yellow', 1);
      for (const m of h.m) { c.beginPath(); c.arc(SX[m], SY[m], 3.2, 0, 7); c.fill(); }
      const hx = sx(h.x, v), hy = sy(h.y, v);
      c.globalCompositeOperation = 'lighter';
      const glow = c.createRadialGradient(hx, hy, 0, hx, hy, 26);
      glow.addColorStop(0, 'rgba(255,225,77,0.9)'); glow.addColorStop(1, 'rgba(255,225,77,0)');
      c.fillStyle = glow; c.beginPath(); c.arc(hx, hy, 26, 0, 7); c.fill();
      c.fillStyle = '#fff6c2'; c.beginPath(); c.arc(hx, hy, 6.5, 0, 7); c.fill();
      c.globalCompositeOperation = 'source-over';
    }
    // problems: a short radial tick through the canopy, so each RH-related problem stands out, plus a dot
    for (let j = 0; j < n; j++) {
      const y = NY[j];
      if (!y || NT[j] !== 2) continue;
      const a = NA[j] * Math.PI / 180, r0 = R2 - 0.035, r1 = R2 + (y >= 2 ? 0.05 : 0.03);
      c.strokeStyle = col('yellow', y === 1 ? 0.5 : 0.95); c.lineWidth = y >= 3 ? 2.2 : y === 2 ? 1.6 : 1.1;
      c.beginPath(); c.moveTo(sx(r0 * Math.cos(a), v), sy(r0 * Math.sin(a), v)); c.lineTo(sx(r1 * Math.cos(a), v), sy(r1 * Math.sin(a), v)); c.stroke();
      c.fillStyle = col('yellow', y === 1 ? 0.6 : 1);
      c.beginPath(); c.arc(SX[j], SY[j], y >= 3 ? 3.4 : y === 2 ? 2.4 : 1.6, 0, 7); c.fill();
    }
  }

  // Render the current view now (blocking): reuse the whole-tree layer when the view is the home view.
  function renderNow() {
    clearTimeout(renderTimer); renderTimer = 0;
    if (!ready && !homeView) return;
    const H0 = homes[mode];
    if (sameView(view, homeView)) {
      if (!(H0.ok && H0.mode === mode && H0.W === W && H0.H === H)) renderScene(H0, homeView);
      copyLayer(H0, cur);
    } else {
      renderScene(cur, view);
      if (!(H0.ok && H0.W === W && H0.H === H)) scheduleHome();
    }
    frame();
  }
  function copyLayer(a, b) {
    sizeLayer(b);
    b.ctx.setTransform(1, 0, 0, 1, 0, 0); b.ctx.globalCompositeOperation = 'source-over';
    b.ctx.drawImage(a.cv, 0, 0);
    b.ok = true; b.v = { ...a.v }; b.mode = a.mode; b.W = a.W; b.H = a.H; b.dpr = a.dpr;
  }
  function scheduleHome() {
    clearTimeout(homeTimer);
    homeTimer = setTimeout(() => {
      if (pts.size || fly) { scheduleHome(); return; }
      const H0 = homes[mode];
      if (!(H0.ok && H0.W === W && H0.H === H)) { renderScene(H0, homeView); frame(); }
    }, 120);
  }
  function scheduleRender(ms) {
    clearTimeout(renderTimer);
    renderTimer = setTimeout(() => {
      if (pts.size || fly) { scheduleRender(ms); return; }
      if (cur.ok && cur.mode === mode && sameView(cur.v, view) && cur.W === W && cur.H === H) { renderTimer = 0; return; }
      renderNow();
    }, ms);
  }
  // Something moved: show the cached bitmaps now, draw the full scene once things are still.
  function moved() { atHome = sameView(view, homeView); requestFrame(); scheduleRender(RENDER_AFTER_MS); }

  // ================================================================== compose ====
  function requestFrame() { if (!raf) raf = requestAnimationFrame(frame); }
  function frame() {
    cancelAnimationFrame(raf); raf = 0;
    if (fly) stepFly(performance.now());
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = BG; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const H0 = homes[mode];
    const curOK = cur.ok && cur.mode === mode;
    const exact = curOK && sameView(cur.v, view) && cur.W === W && cur.H === H;
    if (!exact && H0.ok && H0.mode === mode) blit(H0);
    if (curOK) blit(cur);
    drawSelection();
    drawLabels();
    if (fly) requestFrame();
  }
  // draw a layer rendered for view L.v at the current view (only the visible part)
  function blit(L) {
    const k = view.s / L.v.s, dx = view.cx - L.v.cx * k, dy = view.cy - L.v.cy * k, dw = L.W * k, dh = L.H * k;
    const ix0 = Math.max(0, dx), iy0 = Math.max(0, dy), ix1 = Math.min(W, dx + dw), iy1 = Math.min(H, dy + dh);
    if (ix1 <= ix0 || iy1 <= iy0) return;
    const f = L.dpr / k;
    ctx.drawImage(L.cv, (ix0 - dx) * f, (iy0 - dy) * f, (ix1 - ix0) * f, (iy1 - iy0) * f, ix0, iy0, ix1 - ix0, iy1 - iy0);
  }

  // ---- the selection: what was tapped, or what the guided walk is showing (amber, "look here") ----
  function drawSelection() {
    if (!sel) return;
    const z = Math.max(1, view.s / homeS()), zw = Math.sqrt(z);
    ctx.globalCompositeOperation = 'source-over'; ctx.lineCap = 'round';
    const ring = (x, y, r) => { ctx.strokeStyle = col('amber', 0.95); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); };
    const edge = (p, j) => {
      const i = NP[j];
      p.moveTo(sx(X[i]), sy(Y[i]));
      if (NT[j] <= 2) p.bezierCurveTo(sx(C1X[j]), sy(C1Y[j]), sx(C2X[j]), sy(C2Y[j]), sx(X[j]), sy(Y[j])); else p.lineTo(sx(X[j]), sy(Y[j]));
    };
    if (sel.kind === 'hub') {
      const h = sel.hub, p = new Path2D(); hubWires(p, h, view);
      ctx.strokeStyle = col('amber', 0.85); ctx.lineWidth = 1.5 * zw; ctx.stroke(p);
      ctx.fillStyle = col('amber', 1);
      for (const m of h.m) { ctx.beginPath(); ctx.arc(sx(X[m]), sy(Y[m]), 3, 0, 7); ctx.fill(); }
      ring(sx(h.x), sy(h.y), hubR(h, z) + 5);
      return;
    }
    if (sel.kind === 'families' || sel.kind === 'root' || sel.kind === 'family') {
      const p = new Path2D();
      for (const f of D.families) if (sel.kind !== 'family' || f === sel.fam) edge(p, f.i);
      ctx.strokeStyle = col('amber', 0.8); ctx.lineWidth = 4 * zw; ctx.stroke(p);
      if (sel.kind === 'family') {   // the family's stretch of canopy
        const f = sel.fam, arc = new Path2D(), r = R2 + 0.012;
        for (let k = 0; k <= 48; k++) {
          const a = (f.a0 + (f.a1 - f.a0) * k / 48) * Math.PI / 180, x = sx(r * Math.cos(a)), y = sy(r * Math.sin(a));
          if (k) arc.lineTo(x, y); else arc.moveTo(x, y);
        }
        ctx.lineWidth = 3; ctx.stroke(arc);
        ring(sx(X[f.i]), sy(Y[f.i]), 9);
      } else ring(sx(X[0]), sy(Y[0]), 10);
      return;
    }
    // a problem, reduction or step: its chain down from the problem and everything below it
    const p = new Path2D(), nodes = sel.nodes, m = 40;
    for (const j of sel.chain) if (NT[j] >= 2) edge(p, j);
    for (let k = 0; k < nodes.length; k++) {
      const j = nodes[k]; if (j === sel.node) continue;
      const i = NP[j], ax = sx(X[i]), ay = sy(Y[i]), bx = sx(X[j]), by = sy(Y[j]);
      if ((ax < -m && bx < -m) || (ax > W + m && bx > W + m) || (ay < -m && by < -m) || (ay > H + m && by > H + m)) continue;
      p.moveTo(ax, ay); p.lineTo(bx, by);
    }
    ctx.strokeStyle = col('amber', 0.75); ctx.lineWidth = 1.1 * zw; ctx.stroke(p);
    const open = new Path2D(), done = new Path2D(), r = Math.min(3.2, 1.6 * Math.pow(z, 0.2));
    for (let k = 0; k < nodes.length; k++) {
      const j = nodes[k], x = sx(X[j]), y = sy(Y[j]);
      if (x < -m || x > W + m || y < -m || y > H + m || NT[j] < 3) continue;
      const q = NS[j] === 2 ? done : open; q.moveTo(x + r, y); q.arc(x, y, r, 0, 7);
    }
    ctx.fillStyle = col('amber', 1); ctx.fill(open);
    ctx.fillStyle = col('proved', 1); ctx.fill(done);
    ring(sx(X[sel.node]), sy(Y[sel.node]), 7);
  }

  // ---- labels: placed greedily, never over a panel or another label, kept on screen ----
  let placed = [];
  const fits = (x0, y0, x1, y1) => !placed.some(b => x0 < b[2] && b[0] < x1 && y0 < b[3] && b[1] < y1);
  function text(t, x, y, size, weight, align, color) {
    ctx.font = `${weight} ${size}px ${SANS}`;
    ctx.textAlign = align; ctx.textBaseline = 'middle';
    ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(0,1,3,0.9)'; ctx.strokeText(t, x, y);
    ctx.fillStyle = color; ctx.fillText(t, x, y);
  }
  // a tag of one or two lines; tries a few vertical offsets and gives up (returns null) if none is free
  function tag(lines, x, y, align, color, sizes, tries = 5) {
    const w = Math.max(...lines.map((t, k) => { ctx.font = `${k ? 400 : 600} ${sizes[k]}px ${SANS}`; return ctx.measureText(t).width; }));
    const h = sizes.reduce((s, v) => s + v + 3, 0);
    let x0 = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x;
    const shift = Math.max(0, x0 + w + 8 - W) - Math.max(0, 8 - x0);   // keep labels on screen
    x0 -= shift; x -= shift;
    for (let k = 0; k < tries * 2 + 1; k++) {
      const yy = y + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (h * 0.6);
      if (yy < 4 || yy + h > H - 4 || !fits(x0 - 4, yy - 3, x0 + w + 4, yy + h + 3)) continue;
      placed.push([x0 - 4, yy - 3, x0 + w + 4, yy + h + 3]);
      let cy = yy;
      lines.forEach((t, k2) => { text(t, x, cy + sizes[k2] / 2 + 1, sizes[k2], k2 ? 400 : 600, align, k2 ? 'rgba(214,214,235,0.85)' : color); cy += sizes[k2] + 3; });
      return { x0, y0: yy, x1: x0 + w, y1: yy + h };
    }
    return null;
  }
  const onScreen = (x, y, m = 0) => x >= -m && x <= W + m && y >= -m && y <= H + m;
  const rectOf = el => { const r = el.getBoundingClientRect(); return r.width ? [r.left, r.top, r.right, r.bottom] : null; };
  function drawLabels() {
    placed = [];
    for (const id of ['hud', 'side', 'pop']) { const el = $(id); if (!el.hidden) { const r = rectOf(el); if (r) placed.push(r); } }
    // the control bar's gradient is mostly empty: block only from its buttons down
    placed.push([0, $('controls').querySelector('.vz-row').getBoundingClientRect().top - 8, W, H]);
    const rh = mode === 'rh', phone = W <= 760, sz = phone ? [11.5, 10] : [13, 11];
    ctx.globalCompositeOperation = 'source-over';

    if (sel && sel.label) {
      const [x, y] = sel.anchor();
      if (onScreen(x, y)) {
        const left = x > W * 0.62;
        const lines = [].concat(sel.label);   // a named shared claim adds its step name as a second line
        tag(lines, x + (left ? -14 : 14), y - 9, left ? 'right' : 'left', '#ffcf7a', lines.length > 1 ? [phone ? 12 : 13, phone ? 10.5 : 11.5] : [phone ? 12 : 13], 8);
      }
    }
    const hubTag = (h, big) => {
      const x = sx(h.x), y = sy(h.y); if (!onScreen(x, y) || (sel && sel.hub === h && sel.label)) return;
      const yellow = h.k === 'RH' || h.k === 'GRH', left = h.x < 0.02;
      const color = rh && yellow ? '#ffe14d' : yellow ? '#ffffff' : '#d6ccff';
      const sub = `step in ${h.tr} problems’ trees` + (big ? ` · ${plural(h.c, 'copy', 'copies')}` + (h.w > 1 ? `, ${h.w} wordings` : '') : '');
      if (phone && !big) tag([h.n], x + (left ? -10 : 10), y - 7, left ? 'right' : 'left', color, [11], 2);
      else tag([h.n, sub], x + (left ? -12 : 12), y - 12, left ? 'right' : 'left', color, big ? (phone ? [13, 11] : [15, 12]) : sz, big ? 8 : 3);
    };
    if (rh) {
      for (const h of [hubRH, hubGRH]) if (h) hubTag(h, true);
      // problems one step from closing: a label out along the problem's ray, with a leader line
      const items = oneStep.map(j => ({ j, a: NA[j] * Math.PI / 180 })).sort((p, q) => p.a - q.a);
      for (const { j, a } of items) {
        if (sel && sel.node === j && sel.label) continue;
        const id = D.problems.id[PK[j]], name = SHORT[id] || shortTitle(D.problems.ti[PK[j]]);
        const left = Math.cos(a) < 0;
        for (const r of [0.72, 0.8, 0.88, 0.96]) {
          const x = sx(r * Math.cos(a)) + (left ? -6 : 6), y = sy(r * Math.sin(a));
          if (!onScreen(x, y, -6)) continue;
          const got = tag([name], x, y - 8, left ? 'right' : 'left', '#ffe14d', [phone ? 11 : 12], 1);
          if (got) {
            ctx.strokeStyle = 'rgba(255,225,77,0.55)'; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(sx(X[j]), sy(Y[j])); ctx.lineTo(left ? got.x1 : got.x0, got.y0 + (got.y1 - got.y0) / 2); ctx.stroke();
            break;
          }
        }
      }
    } else for (const h of topHubs.slice(0, phone ? 4 : 6)) hubTag(h, false);
    for (const f of D.families) {
      const a = ((f.a0 + f.a1) / 2) * Math.PI / 180;
      const r = [1.04, 0.8, 0.5, 0.36].find(r => onScreen(sx(r * Math.cos(a)), sy(r * Math.sin(a)) - 14, -10));
      if (!r) continue;
      const x = sx(r * Math.cos(a)), y = sy(r * Math.sin(a));
      const align = Math.cos(a) < -0.3 ? 'right' : Math.cos(a) > 0.3 ? 'left' : 'center';
      const fc = rh ? 'rgba(238,240,255,0.65)' : '#eef0ff';
      if (phone) tag([f.name], x, y - 8, align, fc, [11], 2);
      else tag([f.name, `${fmt(f.n)} problems · ${fmt(f.proved)} closed`], x, y - 14, align, fc, sz, 3);
    }
    if (onScreen(SXr(), SYr() + 16)) tag(['Left to Solve'], SXr(), SYr() + 10, 'center', 'rgba(255,181,71,0.95)', [13], 1);
  }
  const SXr = () => sx(0), SYr = () => sy(ROOT_Y);
  // drop TeX dollars and Markdown emphasis (*abc* conjecture, **enriched**): only between a space or start and a
  // space or punctuation, so OEIS formulas (k*n*2^n+1, exp(-2*Pi*k)), C^* and weak-* keep their asterisks (Quality)
  const tidy = t => String(t).replace(/\$\$?([^$]*)\$\$?/g, '$1')
    .replace(/(^|[\s"“(\[])\*{1,2}([A-Za-z](?:[^*]*?[^\s*])?)\*{1,2}(?=$|[\s.,;:?!"”)\]])/g, '$1$2');
  const probName = p => { const k = PK[p], t = tidy(D.problems.ti[k]), sh = SHORT[D.problems.id[k]]; return sh && !/\s/.test(t) ? `${sh} (${t})` : t; };
  const shortTitle = t => { t = tidy(t).replace(/\$/g, '').replace(/\\/g, '').split(/\s[—:]\s|: /)[0]; return t.length > 30 ? t.slice(0, 28) + '…' : t; };

  // ==================================================================== picking ====
  // A uniform grid over the world box holding every node, for the nearest dot within the pick radius.
  const GX0 = -1.1, GY0 = -1.1, GC = 0.005, GNX = Math.ceil(2.2 / GC), GNY = Math.ceil((ROOT_Y + 0.15 + 1.1) / GC);
  let cellStart, cellItems;
  function buildGrid() {
    const cellOf = new Int32Array(n), count = new Int32Array(GNX * GNY + 1);
    for (let j = 0; j < n; j++) {
      const cx = clamp(Math.floor((X[j] - GX0) / GC), 0, GNX - 1), cy = clamp(Math.floor((Y[j] - GY0) / GC), 0, GNY - 1);
      cellOf[j] = cy * GNX + cx; count[cellOf[j] + 1]++;
    }
    for (let k = 1; k < count.length; k++) count[k] += count[k - 1];
    cellStart = count.slice(); cellItems = new Int32Array(n);
    const fill = count.slice();
    for (let j = 0; j < n; j++) cellItems[fill[cellOf[j]]++] = j;
  }
  // nearest thing to screen point (px, py) within r px: { kind: 'hub', hub } or { kind: 'node', node }, or null
  function pick(px, py, r = PICK_PX) {
    const z = Math.max(1, view.s / homeS());
    let best = null, bd = Infinity;
    for (const h of D.hubs) {
      const d = Math.hypot(sx(h.x) - px, sy(h.y) - py) - hubR(h, z) * (mode === 'rh' && (h.k === 'RH' || h.k === 'GRH') ? 2.5 : 1);
      if (d < r && d < bd) { bd = d; best = { kind: 'hub', hub: h }; }
    }
    if (best && bd <= 2) return best;
    const [wx, wy] = worldAt(view, px, py), rx = r / (view.s * KX), ry = r / view.s;
    const c0 = clamp(Math.floor((wx - rx - GX0) / GC), 0, GNX - 1), c1 = clamp(Math.floor((wx + rx - GX0) / GC), 0, GNX - 1);
    const r0 = clamp(Math.floor((wy - ry - GY0) / GC), 0, GNY - 1), r1 = clamp(Math.floor((wy + ry - GY0) / GC), 0, GNY - 1);
    if ((c1 - c0 + 1) * (r1 - r0 + 1) > 400000) return best;
    for (let b = r0; b <= r1; b++) for (let a = c0; a <= c1; a++) {
      const cell = b * GNX + a;
      for (let k = cellStart[cell]; k < cellStart[cell + 1]; k++) {
        const j = cellItems[k];
        // the root and family nodes are big targets; reductions only count when nothing else is as close
        const d = Math.hypot(sx(X[j]) - px, sy(Y[j]) - py) - (NT[j] <= 1 ? 8 : 0) + (NT[j] === 3 ? 1.5 : 0);
        if (d < r && d < bd) { bd = d; best = { kind: 'node', node: j }; }
      }
    }
    return best;
  }
  const hubScreen = k => { const h = typeof k === 'object' ? k : k === 'RH' ? hubRH : k === 'GRH' ? hubGRH : D.hubs[k]; return [sx(h.x), sy(h.y)]; };
  const nodeScreen = j => [sx(X[j]), sy(Y[j])];
  const problemNode = id => { const k = D.problems.id.indexOf(id); return k < 0 ? -1 : D.problems.i[k]; };

  // ================================================================ selection ====
  function subtree(j) {
    const mark = new Uint8Array(n), out = [j]; mark[j] = 1;
    for (let k = j + 1; k < n; k++) if (mark[NP[k]]) { mark[k] = 1; out.push(k); }
    return out;
  }
  function chainTo(j) { const out = []; let k = j; while (k > 0 && NT[k] >= 2) { out.unshift(k); k = NP[k]; } return out; }
  function nodeLabel(j) {
    if (NT[j] === 0) return 'Left to Solve';
    if (NT[j] === 1) return D.families[famOfNode.get(j)].name;
    const t = D.problems.ti[PK[PR[j]]];
    if (NT[j] === 2) return SHORT[D.problems.id[PK[j]]] || shortTitle(t);
    const h = HUBOF[j] >= 0 ? D.hubs[HUBOF[j]] : null, name = `${stepName(j)} for ${SHORT[D.problems.id[PK[PR[j]]]] || shortTitle(t)}`;
    return h && h.n ? [h.n, name] : name;
  }
  // Step and reduction names (at Joel's request, Dec 23). Steps are numbered within their
  // reduction, from 1, and a dot goes one level down: step 2.1 is step 1 of the reduction of step 2.
  // Where a problem or step has more than one reduction they get letters, a, b, c…, and a step of
  // reduction b or later carries the letter: step b2 is step 2 of reduction b, and step 2 is step 2 of
  // the first reduction (a), which needs no letter. Numbers are positions among
  // siblings, the same as in view links (nodeKey), so they follow Left to Solve's own R1/H1 order.
  const letter = k => { let out = ''; for (k++; k > 0; k = Math.floor((k - 1) / 26)) out = String.fromCharCode(97 + (k - 1) % 26) + out; return out; };
  function stepPath(j) {   // j: a reduction or a step. -> { path: the step's number (for a reduction, the step above it; '' for the problem), red: the reduction's letter ('' if it has no siblings) }
    const p = PR[j], s = sib(), chain = [];
    for (let k = j; k !== p; k = NP[k]) chain.unshift(k);
    let path = '', red = '';
    for (const k of chain) {
      if (NT[k] === 3) red = NCH[NP[k]] > 1 ? letter(s[k]) : '';
      else { path += (path ? '.' : '') + (red === 'a' ? '' : red) + (s[k] + 1); red = ''; }
    }
    return { path, red };
  }
  function stepName(j) {
    const { path, red } = stepPath(j);
    if (NT[j] === 4) return `Step ${path}`;
    return red || path ? `Reduction${red ? ' ' + red : ''}${path ? ` of step ${path}` : ''}` : 'The reduction';
  }
  // a step's place in words: "Step 1 of reduction b (one of 3) of step 2"
  function stepWhere(j) {
    const r = NP[j], q = NP[r], n = NCH[q], s = sib();
    const red = n > 1 ? `reduction ${letter(s[r])} (one of ${n})` : 'the reduction';
    return `Step ${s[j] + 1} of ${red} of ${NT[q] === 2 ? 'the problem' : stepName(q).toLowerCase()}`;
  }
  function selectHit(hit) {
    if (!hit) { sel = null; return; }
    if (hit.kind === 'hub') { const h = hit.hub; sel = { kind: 'hub', hub: h, label: h.n || 'A shared claim', anchor: () => [sx(h.x), sy(h.y)] }; return; }
    const j = hit.node, t = NT[j];
    if (t === 0) { sel = { kind: 'root', node: 0, anchor: () => [sx(X[0]), sy(Y[0])] }; return; }
    if (t === 1) { const f = D.families[famOfNode.get(j)]; sel = { kind: 'family', node: j, fam: f, anchor: () => [sx(X[j]), sy(Y[j])] }; return; }
    sel = { kind: 'node', node: j, nodes: subtree(j), chain: chainTo(j), label: nodeLabel(j), anchor: () => [sx(X[j]), sy(Y[j])] };
  }
  function selBox() {
    if (!sel) return WORLD;
    const b = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
    const add = (x, y) => { b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y); };
    if (sel.kind === 'hub') { add(sel.hub.x, sel.hub.y); for (const m of sel.hub.m) add(X[m], Y[m]); }
    else if (sel.kind === 'root') return WORLD;
    else if (sel.kind === 'family' || sel.kind === 'families') {
      const fs = sel.kind === 'family' ? [sel.fam] : D.families;
      add(0, ROOT_Y + 0.06);
      for (const f of fs) {
        add(X[f.i], Y[f.i]);
        if (sel.kind === 'family') for (const a of [f.a0, (f.a0 + f.a1) / 2, f.a1]) add(R2 * Math.cos(a * Math.PI / 180), R2 * Math.sin(a * Math.PI / 180));
      }
    } else { for (const j of sel.nodes) add(X[j], Y[j]); for (const j of sel.chain) add(X[j], Y[j]); }
    // never zoom in further than a small patch of canopy
    const mw = 0.03, mh = 0.03;
    if (b.x1 - b.x0 < mw) { const c = (b.x0 + b.x1) / 2; b.x0 = c - mw / 2; b.x1 = c + mw / 2; }
    if (b.y1 - b.y0 < mh) { const c = (b.y0 + b.y1) / 2; b.y0 = c - mh / 2; b.y1 = c + mh / 2; }
    return b;
  }

  // ================================================================== popover ====
  const GLOSS = {
    problem: '<b>Problem</b>: an open question from one of the site’s sources, such as an <a href="https://www.erdosproblems.com/" target="_blank" rel="noopener">Erdős problem</a> or an <a href="https://oeis.org/" target="_blank" rel="noopener">OEIS</a> conjecture. Each is one dot on the canopy.',
    lean: '<b>Lean statement</b>: the problem written exactly in <a href="https://lean-lang.org/" target="_blank" rel="noopener">Lean</a>, a language for mathematics that a computer can check. Only a problem stated in Lean can be proved on the site.',
    reduction: '<b>Reduction</b>: a Lean file proving that a problem, or a step, follows from a few smaller claims, its steps. It is drawn one ring further out.',
    step: '<b>Step</b>: one of the smaller claims a reduction needs. A step is proved directly or split again by its own reduction, so trees can grow many levels deep. Steps are numbered within their reduction, and a dot goes one level down: step 2.1 is step 1 of the reduction of step 2. Where a problem or step has more than one reduction, the reductions get letters, a, b, c, and a step of reduction b or later carries its letter: step b2 is step 2 of reduction b, while step 2 belongs to the first reduction, a.',
    claim: '<b>Claim</b>: what a step says, as Lean text. Steps with exactly the same text are the same claim.',
    shared: '<b>Shared claim</b>: a claim that turns up as a step in the trees of two or more different problems. It is drawn once, as a violet hub wired to every copy.',
    closed: '<b>Closed</b>: the checker accepted a Lean proof of it (it is proved), or every step of one of its reductions is closed.',
    settled: '<b>Settled elsewhere</b>: answered outside the site, in the literature or by a proof the site doesn’t check, so not proved here.',
    rh: '<b>RH</b>: the Riemann Hypothesis, that every nontrivial zero of the zeta function has real part 1/2. <a href="https://github.com/leanprover-community/mathlib4" target="_blank" rel="noopener">Mathlib</a>, Lean’s shared library, states it but does not prove it.',
    grh: '<b>GRH</b>: the same statement for Dirichlet L-functions, a family of functions like zeta. Steps here word it in several ways; those wordings were matched by hand.',
  };
  function glossHTML(keys) {
    const ks = [...new Set(keys)].filter(k => GLOSS[k]);
    return `<details class="vz-gloss"><summary>What do these words mean?</summary>${ks.map(k => `<p>${GLOSS[k]}</p>`).join('')}
      <p class="note">How it fits together: a problem is closed when one of its reductions has every step closed, so proofs flow inward, from the twigs back to the canopy.</p></details>`;
  }
  const facts = rows => `<dl class="facts">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
  const flyBtn = `<button type="button" class="vz-act" data-act="fly">Fly here</button>`;
  const lts = id => `https://lefttosolve.com/p/${encodeURIComponent(id)}`;
  // Each family's outside source, linked where the family is named (Saga rule, Dec 17: link outside projects).
  // "Classic lists" is the site's other lists, not one project, so it has no link.
  const SRC = {
    'MathOverflow & Math.SE': [['MathOverflow', 'https://mathoverflow.net/'], ['Math.SE', 'https://math.stackexchange.com/']],
    'Papers & arXiv': [['arXiv', 'https://arxiv.org/']],
    'Wikipedia': [['Wikipedia', 'https://en.wikipedia.org/']],
    'Erdős problems': [['Erdős problems', 'https://www.erdosproblems.com/']],
    'OEIS': [['OEIS', 'https://oeis.org/']],
  };
  const famLinked = name => (SRC[name] || []).reduce((h, [label, url]) =>
    h.replace(esc(label), `<a href="${url}" target="_blank" rel="noopener">${esc(label)}</a>`), esc(name));
  const rhNote = j => {
    const y = NY[j], k = PK[j], one = D.onestep.includes(D.problems.id[k]);
    let t = '';
    if (y === 4) t = 'This problem is RH or GRH itself.';
    else if (y === 3) t = 'Its tree contains RH or GRH as a step.';
    else if (y === 2) t = 'Its Lean statement mentions RH.';
    else if (y === 1) t = 'Its question mentions RH (not yet stated in Lean).';
    if (one) t += ' It is one step from closing: one of its reductions has every step closed except RH or GRH.';
    return t ? `<p class="note rh">${t}</p>` : '';
  };
  function sharedIn(p) {   // shared claims that are steps in problem p's tree
    const out = [];
    for (const h of D.hubs) { const c = h.m.filter(m => PR[m] === p).length; if (c) out.push([h, c]); }
    return out.sort((a, b) => b[0].tr - a[0].tr);
  }
  const hubName = h => h.n ? esc(h.n) : `a claim used in ${h.tr} problems`;

  function popHTML() {
    if (sel.kind === 'hub') {
      const h = sel.hub, isRH = h.k === 'RH' || h.k === 'GRH';
      const titles = h.probs.map(probName);
      const more = titles.length - 6;
      return `<p class="kind">A shared claim · ${h.pr ? 'closed somewhere on the site' : 'not closed anywhere on the site'}</p>
        <h2 class="ttl">${h.n ? esc(h.n) : 'A claim used in ' + h.tr + ' problems'}</h2>
        <p class="what">The same claim turns up as a step in ${plural(h.tr, 'problem’s tree', 'different problems’ trees')}. It is drawn once, here, and wired to every copy.</p>
        ${facts([['Problems', fmt(h.tr)], ['Copies', fmt(h.c)], ...(h.w > 1 ? [['Wordings', fmt(h.w)]] : []), ['Closed', h.pr ? 'yes' : 'no']])}
        ${h.k === 'GRH' ? `<p class="note">GRH is written in ${h.w} different ways across these trees; the wordings were matched by hand.</p>` : `<code class="vz-line">${esc(h.tx)}${h.tx.length >= 220 ? '…' : ''}</code>`}
        ${isRH ? `<p class="note rh">On December 13, no proof on the site could use it: the site checked each proof as one Lean file that imports only <a href="https://github.com/leanprover-community/mathlib4" target="_blank" rel="noopener">Mathlib</a>, and Mathlib ${h.k === 'RH' ? 'states RH but does not prove it' : 'has no proof of GRH'}.${h.k === 'RH' ? RH_JAN : ''}</p>` : ''}
        <p class="vz-inside"><span class="lk">Used by:</span></p><ul class="used">${titles.slice(0, 6).map(t => `<li>${esc(t)}</li>`).join('')}${more > 0 ? `<li>and ${fmt(more)} more</li>` : ''}</ul>
        <p class="acts">${flyBtn}</p>
        ${glossHTML(['claim', 'shared', 'step', 'closed', ...(isRH ? ['rh', 'grh'] : [])])}`;
    }
    if (sel.kind === 'root') {
      return `<p class="kind">The root · the whole site</p><h2 class="ttl">Left to Solve</h2>
        <p class="what">Every problem on <a href="https://lefttosolve.com/" target="_blank" rel="noopener">lefttosolve.com</a>, with every reduction and step the agents have sent, as of the snapshot.</p>
        ${facts([['Problems', fmt(S.problems)], ['In Lean', fmt(S.lean)], ['Closed', fmt(S.proved)], ['Steps', fmt(S.steps)]])}
        <p class="vz-inside"><span class="lk">Inside:</span> ${D.families.length} source families · ${fmt(S.reductions)} reductions · ${fmt(S.steps)} steps · ${fmt(S.claims)} distinct claims, ${fmt(S.shared)} of them shared</p>
        ${glossHTML(['problem', 'lean', 'reduction', 'step', 'claim', 'shared', 'closed'])}`;
    }
    if (sel.kind === 'family') {
      const f = sel.fam, fs = famStats[D.families.indexOf(f)];
      return `<p class="kind">A source family</p><h2 class="ttl">${esc(f.name)}</h2>
        <p class="what">One of the six places the site’s problems come from. Its share of the crown shows how much work hangs off its problems, not just how many there are.</p>
        ${facts([['Problems', fmt(f.n)], ['In Lean', fmt(f.lean)], ['Closed', fmt(f.proved)]])}
        <p class="vz-inside"><span class="lk">Inside:</span> ${plural(f.n, 'problem', 'problems')} · ${plural(fs.red, 'reduction', 'reductions')} · ${plural(fs.step, 'step', 'steps')}</p>
        ${SRC[f.name] ? `<p class="vz-inside"><span class="lk">Source:</span> ${famLinked(f.name)}</p>` : ''}
        <p class="acts">${flyBtn}</p>
        ${glossHTML(['problem', 'lean', 'closed', 'reduction', 'step'])}`;
    }
    const j = sel.node, t = NT[j], p = PR[j], pk = PK[p], pid = D.problems.id[pk], ptitle = probName(p);
    const fam = D.families[famOfNode.get(NP[p])].name;
    if (t === 2) {
      const r = probAgg.red[j], st = probAgg.step[j], sp = probAgg.stepP[j], sh = sharedIn(j);
      const inside = r ? `${plural(r, 'reduction', 'reductions')} · ${plural(st, 'step', 'steps')} (${fmt(sp)} closed, ${fmt(st - sp)} open)` : 'no reductions yet: it is a dot with no tree';
      return `<p class="kind">A problem · ${STATUS[NS[j]]}</p><h2 class="ttl">${esc(ptitle)}</h2>
        <p class="sub"><code>${esc(pid)}</code> · ${esc(fam)}</p>
        <p class="what">${STATUS_LONG[NS[j]]}</p>
        ${r ? facts([['Reductions', fmt(r)], ['Steps', fmt(st)], ['Closed', fmt(sp)], ['Levels', fmt(probAgg.md[j])]]) : ''}
        <p class="vz-inside"><span class="lk">Inside its tree:</span> ${inside}</p>
        ${sh.length ? `<p class="note">${plural(sh.length, 'shared claim', 'shared claims')} in its tree: ${sh.slice(0, 4).map(([h, c]) => `${hubName(h)} (${plural(h.tr, 'problem', 'problems')})`).join(' · ')}${sh.length > 4 ? ` and ${sh.length - 4} more` : ''}</p>` : ''}
        ${rhNote(j)}
        <p class="acts">${r ? flyBtn : ''}<a class="vz-act" href="${lts(pid)}" target="_blank" rel="noopener">Open on Left to Solve ↗</a></p>
        ${glossHTML(['problem', 'lean', ...(r ? ['reduction', 'step'] : []), 'closed', ...(NS[j] === 3 ? ['settled'] : []), ...(sh.length ? ['shared'] : []), ...(NY[j] ? ['rh'] : [])])}`;
    }
    const level = ND[j] - 2, below = sel.nodes.length - 1, h = HUBOF[j] >= 0 ? D.hubs[HUBOF[j]] : null;
    const parentWhat = NT[NP[j]] === 2 ? 'the problem itself' : 'a step';
    const back = `<button type="button" class="linkish" data-act="problem">${esc(ptitle)}</button>`;
    const forP = `${stepName(j)} for ${esc(SHORT[pid] || shortTitle(D.problems.ti[pk]))}`;
    if (t === 3) {
      const kids = NCH[j], kidsP = sel.nodes.filter(k => NP[k] === j && NS[k] === 2).length;
      return `<p class="kind">A reduction · ${NS[j] === 2 ? 'closed' : 'open'}</p>
        <h2 class="ttl">${forP}</h2>
        <p class="sub">In the tree of ${back}</p>
        <p class="what">A Lean file showing that ${parentWhat} follows from ${plural(kids, 'smaller claim', 'smaller claims')}, its steps. ${NS[j] === 2 ? 'Every step is closed, so this reduction closes what it reduces.' : `${plural(kids - kidsP, 'step is', 'steps are')} still open.`}</p>
        ${facts([['Level', fmt(level)], ['Steps', fmt(kids)], ['Closed', fmt(kidsP)], ['Below it', fmt(below)]])}
        <p class="acts">${below ? flyBtn : ''}</p>
        ${glossHTML(['reduction', 'step', 'closed'])}`;
    }
    const isRH = NY[j] === 4, named = h && h.n ? esc(h.n) : isRH ? 'GRH, in one of its wordings' : '';
    return `<p class="kind">A step · ${NS[j] === 2 ? 'closed' : 'open'}</p>
      <h2 class="ttl">${named || forP}</h2>
      <p class="sub">${named ? stepName(j) + ' for' : 'In the tree of'} ${back}</p>
      <p class="what">${stepWhere(j)}: one of the claims that reduction needs. ${NS[j] === 2 ? 'It is closed.' : 'It is still open.'} ${NCH[j] ? `It is split further by ${plural(NCH[j], 'reduction', 'reductions')}, with ${fmt(below)} reductions and steps below it.` : 'It is not split further.'}</p>
      ${h ? `<p class="note">The same claim is a step in ${plural(h.tr, 'problem’s tree', 'problems’ trees')} (${plural(h.c, 'copy', 'copies')}): <button type="button" class="linkish" data-act="hub">show the shared claim</button>.</p>
        ${h.k === 'GRH' ? '' : `<code class="vz-line">${esc(h.tx)}${h.tx.length >= 220 ? '…' : ''}</code>`}` : ''}
      ${isRH ? `<p class="note rh">This step is ${h && h.k === 'RH' ? 'the Riemann Hypothesis' : 'GRH'}. On December 13, no proof on the site could use it: each proof was checked as one Lean file that imports only <a href="https://github.com/leanprover-community/mathlib4" target="_blank" rel="noopener">Mathlib</a>, and Mathlib has no proof of it.${h && h.k === 'RH' ? RH_JAN : ''}</p>` : ''}
      ${facts([['Level', fmt(level)], ['Below it', fmt(below)]])}
      <p class="acts">${flyBtn}</p>
      ${glossHTML(['step', 'claim', 'reduction', 'closed', ...(h ? ['shared'] : []), ...(isRH ? ['rh', 'grh'] : [])])}`;
  }

  function showPop(html, noLink) {
    const pop = $('pop');
    $('popbody').innerHTML = html + (noLink ? '' : '<p class="linkrow"><button type="button" class="linkish" data-act="copy">Copy link to this view</button></p>');
    pop.hidden = false; pop.scrollTop = 0;
  }
  function hidePop() {
    $('pop').hidden = true; sel = null; walkAt = -1; viewName = ''; syncHash(); requestFrame();
  }
  function showHit(hit) {
    walkAt = -1;
    selectHit(hit);
    if (!sel) { hidePop(); return; }
    viewName = nameForSel(); syncHash();
    showPop(popHTML());
    keepVisible();
    requestFrame();
  }
  // if the popover covers what was tapped, slide the picture so it shows beside or above it
  function keepVisible() {
    if (!sel || !sel.anchor) return;
    const [x, y] = sel.anchor(), p = $('pop').getBoundingClientRect(), m = 14;
    if (!(x > p.left - m && x < p.right + m && y > p.top - m && y < p.bottom + m)) return;
    const r = freeRect(true);
    flyTo({ ...view, cx: view.cx + (r.x0 + r.x1) / 2 - x, cy: view.cy + (r.y0 + r.y1) / 2 - y }, 500);
  }
  $('pop').addEventListener('click', e => {
    const a = e.target.closest('a.vlink');
    if (a) { const h = a.getAttribute('href'); if (h === location.hash || (h === '#view=whole' && !location.hash)) { e.preventDefault(); goTo(parseHash(h)); } return; }
    const b = e.target.closest('[data-act]'); if (!b) return;
    const act = b.dataset.act;
    if (act === 'fly') flyTo(fitBox(selBox(), freeRect(true), 0.08));
    else if (act === 'problem' && sel && sel.node != null) showHit({ kind: 'node', node: PR[sel.node] });
    else if (act === 'hub' && sel && HUBOF[sel.node] >= 0) showHit({ kind: 'hub', hub: D.hubs[HUBOF[sel.node]] });
    else if (act === 'walk') walk(+b.dataset.k);
    else if (act === 'close') hidePop();
    else if (act === 'copy') copyLink(b);
  });
  $('popx').addEventListener('click', hidePop);

  // ================================================================== flights ====
  // Zoom about the fixed point of the two views, in log space, so the target glides into place.
  function flyTo(target, dur = 900, then) {
    clearTimeout(flyTimer); flyTimer = 0;
    if (reduceMotion || !view) { view = { ...target }; fly = null; moved(); if (then) then(); return; }
    const a = { ...view }, b = { ...target };
    // far apart and both close in: go out and back in, so the way there is never blank
    const ca = worldAt(a, W / 2, H / 2), cb = worldAt(b, W / 2, H / 2);
    const distPx = Math.hypot((cb[0] - ca[0]) * a.s * KX, (cb[1] - ca[1]) * a.s);
    if (distPx > 1.6 * Math.max(W, H) && !then?.via) {
      const box = { x0: Math.min(ca[0], cb[0]), x1: Math.max(ca[0], cb[0]), y0: Math.min(ca[1], cb[1]), y1: Math.max(ca[1], cb[1]) };
      const mid = fitBox(box, { x0: 0, x1: W, y0: 0, y1: H }, 0.35);
      if (mid.s < Math.min(a.s, b.s)) {
        const next = () => flyTo(b, dur * 0.8, then); next.via = true;
        flyTo(mid, dur * 0.7, next); return;
      }
    }
    fly = { a, b, t0: performance.now(), dur, then };
    const k = b.s / a.s;
    if (Math.abs(Math.log(k)) > 0.02) {
      const wx = (a.cx - b.cx) / ((b.s - a.s) * KX), wy = (a.cy - b.cy) / (b.s - a.s);
      fly.fixed = { wx, wy, fx: a.cx + wx * a.s * KX, fy: a.cy + wy * a.s };
    }
    requestFrame();
  }
  function stepFly(now) {
    const f = fly, u = clamp((now - f.t0) / f.dur, 0, 1), e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
    if (f.fixed) {
      const s = f.a.s * Math.pow(f.b.s / f.a.s, e), x = f.fixed;
      view = { s, cx: x.fx - x.wx * s * KX, cy: x.fy - x.wy * s };
    } else view = { s: f.a.s + (f.b.s - f.a.s) * e, cx: f.a.cx + (f.b.cx - f.a.cx) * e, cy: f.a.cy + (f.b.cy - f.a.cy) * e };
    if (u >= 1) {
      view = { ...f.b }; fly = null; moved();
      if (f.then) f.then();
    }
  }
  function resetView() { flyTo({ ...homeView }, 700); }

  // ============================================================= guided walk ====
  // Example 0, "How to read this tree": five steps, each flying to one real thing.
  function walkSteps() {
    const fam = [...D.families].sort((a, b) => b.n - a.n);
    const pCan = problemNode(WALK_PROBLEM) >= 0 ? problemNode(WALK_PROBLEM) : oneStep[0];
    const big = biggest, bigId = D.problems.id[PK[big]];
    const hub = D.hubs.filter(h => h.k === 'plain' && h.n).sort((a, b) => b.tr - a.tr || b.c - a.c)[0];
    const pT = probName;
    const rhCore = problemNode('wp-riemann-hypothesis'), rhSettled = rhCore >= 0 && NS[rhCore] === 3;
    const rhW = hubRH ? `RH is a step in <b>${plural(hubRH.tr, 'problem’s tree', 'problems’ trees')}</b> (${plural(hubRH.c, 'copy', 'copies')})` : '';
    const grhW = hubGRH ? `GRH in ${plural(hubGRH.tr, 'more tree', 'trees')} (${plural(hubGRH.c, 'copy', 'copies')}, worded ${hubGRH.w} different ways)` : '';
    return [
      { title: 'The trunk and six families', mode: 'all', sel: () => ({ kind: 'families', node: 0 }),
        box: () => { const b = { x0: -0.3, x1: 0.3, y0: -0.32, y1: ROOT_Y + 0.08 }; for (const f of D.families) { b.x0 = Math.min(b.x0, X[f.i] - 0.06); b.x1 = Math.max(b.x1, X[f.i] + 0.06); } return b; },
        html: () => `<p class="story">The gold glow at the bottom is the root: the whole of <a href="https://lefttosolve.com/" target="_blank" rel="noopener">Left to Solve</a>, a site where AI agents try to prove open problems in <a href="https://lean-lang.org/" target="_blank" rel="noopener">Lean</a> and a checker decides what counts. Six thick branches (in amber) leave it, one for each place the problems come from:</p>
          <p class="story">${fam.map(f => `<b>${famLinked(f.name)}</b> ${fmt(f.n)}`).join(' · ')}.</p>
          <p class="story">Further up, each branch fans out into its problems. A family’s share of the crown shows how much work hangs off its problems, not just how many there are: the Erdős problems are few but busy.</p>` },
      { title: 'One problem on the canopy', mode: 'all', sel: () => nodeSel(pCan, true),
        box: () => { const r = 0.05; return { x0: X[pCan] - r * 1.6, x1: X[pCan] + r * 1.6, y0: Y[pCan] - r * 1.4, y1: Y[pCan] + r * 0.6 }; },
        html: () => `<p class="story">Each dot on the wide arc is one problem: ${fmt(S.problems)} in all. This one, ringed, is <b>${esc(pT(pCan))}</b>, from ${esc(D.families[famOfNode.get(NP[pCan])].name)}.</p>
          <p class="story">The colour is its status: <b style="color:var(--ice)">pale cyan</b> closed, <b style="color:var(--vz-main)">cyan</b> stated in Lean and still open, <b style="color:#4aa3c4">dark teal</b> not yet written in Lean. This one is ${STATUS[NS[pCan]]}. ${probAgg.red[pCan] ? `The amber spike above it is its tree: ${plural(probAgg.red[pCan], 'reduction', 'reductions')} and ${plural(probAgg.step[pCan], 'step', 'steps')} so far.` : ''}</p>
          <p class="story"><a href="${lts(D.problems.id[PK[pCan]])}" target="_blank" rel="noopener">Open it on Left to Solve ↗</a></p>` },
      { title: 'Reductions and steps', mode: 'all', sel: () => nodeSel(big, true),
        box: () => selBoxFor(nodeSel(big, false)),
        html: () => `<p class="story">An agent that can’t prove a problem outright can send a <i>reduction</i>: a Lean file proving that the problem follows from a few smaller claims, its <i>steps</i>. Each step is then proved, or reduced again, one ring further out each time.</p>
          <p class="story">This fan is the biggest tree on the site, <b>${esc(pT(big))}</b>${bigId === 'Erdos1052.erdos_1052' ? ', which asks whether there are only finitely many unitary perfect numbers. The first of its ' + plural(NCH[big], 'reduction', 'reductions') + ' splits it in two:' : '.'}</p>
          ${bigId === 'Erdos1052.erdos_1052' ? `<pre>def H1 : Prop := ∀ n, IsUnitaryPerfect n →
  Squarefree (odd part of n) → n = 6 ∨ n = 60 ∨ n = 87360
def H2 : Prop := ∃ A, ∀ n, IsUnitaryPerfect n →
  ¬ Squarefree (odd part of n) → (power of 2 in n) ≤ A</pre>
          <p class="note">Shortened from the Lean file; prove both and the problem is closed.</p>` : ''}
          <p class="story">In all it has ${plural(probAgg.red[big], 'reduction', 'reductions')} and ${plural(probAgg.step[big], 'step', 'steps')}, ${fmt(probAgg.stepP[big])} of them closed (pale) and the rest open (amber), ${fmt(probAgg.md[big])} levels deep.</p>` },
      { title: 'A shared claim', mode: 'all', sel: () => ({ kind: 'hub', hub, label: hub.n, anchor: () => [sx(hub.x), sy(hub.y)] }),
        box: () => { const b = { x0: hub.x, x1: hub.x, y0: hub.y, y1: hub.y }; for (const m of hub.m) { b.x0 = Math.min(b.x0, X[m]); b.x1 = Math.max(b.x1, X[m]); b.y0 = Math.min(b.y0, Y[m]); b.y1 = Math.max(b.y1, Y[m]); } return b; },
        html: () => `<p class="story">Different problems often need the same step. When exactly the same Lean claim turns up in two or more problems’ trees, it is drawn once, as a violet hub, and wired to every copy. ${fmt(S.shared)} claims are shared like this.</p>
          <p class="story">Leaving RH for the last step, the most shared is <b>${esc(hub.n)}</b>: a step in ${plural(hub.tr, 'problem’s tree', 'different problems’ trees')}, ${hub.pr ? 'and closed somewhere on the site' : 'and not closed anywhere on the site'}.${/Schanuel/.test(hub.n) ? ' Schanuel’s conjecture says that if some complex numbers are independent over the rationals, then those numbers and their exponentials are, in a precise sense, mostly unrelated by algebra. It is a famous conjecture. OpenAI claimed a proof of it on December 12, 2026 (<a href="https://github.com/openai/math" target="_blank" rel="noopener">repository</a>), which mathematicians are still checking.' : ''}</p>
          <code class="vz-line">${esc(hub.tx)}${hub.tx.length >= 220 ? '…' : ''}</code>
          <p class="note">The other big hubs are famous conjectures, such as Legendre’s and abc, and proven workhorses like the three-square theorem and the prime number theorem. Proofs of abc were claimed in December 2026, by Levent Alpöge on December 7 in a post on X (<a href="https://www.technology.org/2026/12/09/alpoge-abc-conjecture-claude-proof-claim-lean-statements/" target="_blank" rel="noopener">report</a>) and by OpenAI on December 12 (<a href="https://github.com/openai/math" target="_blank" rel="noopener">repository</a>). Mathematicians are still checking both, and on the site abc is still open.</p>` },
      { title: 'Where RH sits', mode: 'rh', sel: () => hubRH ? { kind: 'hub', hub: hubRH, label: null, anchor: () => [sx(hubRH.x), sy(hubRH.y)] } : null,
        box: () => hubRH ? { x0: hubRH.x - 0.12, x1: hubRH.x + 0.12, y0: hubRH.y - 0.12, y1: hubRH.y + 0.1 } : WORLD,
        then: 'whole',
        html: () => `<p class="story">This is the RH view. The glowing hub is the Riemann Hypothesis. ${rhW}, and ${grhW}. ${rhSettled ? 'The site lists RH itself as settled elsewhere, but on' : 'On'} December 13 no proof here could use it: the site checked each proof as one Lean file that imports only <a href="https://github.com/leanprover-community/mathlib4" target="_blank" rel="noopener">Mathlib</a>, and Mathlib states RH without proving it.${RH_JAN}</p>
          <p class="story"><b>On December 13, ${plural(D.onestep.length, 'problem was', 'problems were')} one step from closing</b>: one of their reductions had every step closed except one, and that step was RH or GRH. Their names are in yellow.</p>
          <p class="story">Zoomed out, the whole tree: ${fmt(S.problems)} problems, ${fmt(S.lean)} stated in Lean, ${fmt(S.proved)} closed; ${fmt(S.reductions)} reductions and ${fmt(S.steps)} steps; ${fmt(S.claims)} distinct claims, ${fmt(S.shared)} of them shared.</p>` },
    ];
  }
  function nodeSel(j, withLabel) { return { kind: 'node', node: j, nodes: subtree(j), chain: chainTo(j), label: withLabel ? nodeLabel(j) : null, anchor: () => [sx(X[j]), sy(Y[j])] }; }
  function selBoxFor(s) { const keep = sel; sel = s; const b = selBox(); sel = keep; return b; }
  let WALK = null;
  function walk(k) {
    if (!ready) return;
    WALK = WALK || walkSteps();
    k = clamp(k, 0, WALK.length - 1);
    const st = WALK[k];
    walkAt = k;
    clearTimeout(flyTimer); flyTimer = 0;
    if (mode !== st.mode) setMode(st.mode, true);
    viewName = 'walk-' + (k + 1); syncHash();
    sel = st.sel();
    const nav = `<p class="acts">${k > 0 ? `<button type="button" class="vz-act" data-act="walk" data-k="${k - 1}">◀ Back</button>` : ''}${k < WALK.length - 1
      ? `<button type="button" class="vz-act" data-act="walk" data-k="${k + 1}">Next: ${esc(WALK[k + 1].title)} ▶</button>`
      : `<button type="button" class="vz-act" data-act="close">Explore ▶</button>`}</p>`;
    showPop(`<p class="kind">How to read this tree · ${k + 1} of ${WALK.length}</p><h2 class="ttl">${esc(st.title)}</h2>${st.html()}${nav}`);
    const target = fitBox(st.box(), freeRect(true), 0.08);
    if (st.then === 'whole') {
      // the last step flies to the RH hub, holds, then zooms out to the whole tree
      flyTo(target, 1000, () => {
        flyTimer = setTimeout(() => { flyTimer = 0; if (walkAt === k) flyTo(fitBox(WORLD, wholeRect(), 0.01), 1300); }, reduceMotion ? 0 : 1800);
      });
    } else flyTo(target, 1000);
    requestFrame();
  }

  // ============================================================== view links ====
  // Every view has an address, so a video, caption or post can link straight to it (Saga #59, #62):
  //   #view=<name>[&mode=rh|all][&at=<x>,<y>,<zoom>]
  // <name>: whole · rh (plain #rh works too; /lts/#rh and the explainer use it) · one-step · deepest ·
  //   family-<mathoverflow|papers|wikipedia|erdos|classic|oeis> · hub-<slug> (HUB_SLUG for the named
  //   hubs; any other hub is hub-c<8 hex digits of its Lean text>) · problem-<id> · problem-<id>/<k>/<k>…
  //   (a reduction or step: its position among its siblings at each level below the problem, from 1) ·
  //   walk-<1…5> (a step of the guided walk).
  // mode overrides the view's own mode. at is the world point at the centre of the screen and the zoom
  // relative to the whole tree, so a link opens on the same spot on any screen.
  // The address bar follows what is open (replaceState, no camera); "Copy link" adds the camera.
  const HUB_SLUG = {
    RH: 'rh', GRH: 'grh',
    "Schanuel's conjecture (3 numbers)": 'schanuel-3', "Schanuel's conjecture (4 numbers)": 'schanuel-4',
    'Legendre, checked up to n = 500': 'legendre-500', "Legendre's conjecture": 'legendre',
    'Three-square theorem': 'three-square', 'A Bombieri–Vinogradov bound': 'bombieri-vinogradov',
    'Prime number theorem, pₙ ~ n log n': 'pnt', 'abc conjecture': 'abc', 'π is irrational': 'pi-irrational',
  };
  const slug = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const fnv = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, '0'); };
  const hubKey = h => h.k !== 'plain' ? HUB_SLUG[h.k] : HUB_SLUG[h.n] || (h.n ? slug(h.n) : 'c' + fnv(h.tx));
  const famKey = f => slug(f.name).split('-')[0];
  const enc = v => encodeURIComponent(v).replace(/%2F/gi, '/');
  let viewName = '', SIB = null, DEEP = -1;

  function parseHash(h = location.hash) {
    h = h.replace(/^#/, '');
    if (h === 'rh') return { view: 'rh', mode: '', at: '' };
    const q = new URLSearchParams(h);
    return { view: q.get('view') || '', mode: q.get('mode') || '', at: q.get('at') || '' };
  }
  function initialMode() {
    const p = parseHash();
    return p.mode === 'rh' || p.mode === 'all' ? p.mode : RH_VIEWS.has(p.view) ? 'rh' : 'all';
  }
  // a reduction or step: its problem, then its 1-based position among its siblings at each level
  function sib() {
    if (!SIB) { SIB = new Int32Array(n); const c = new Int32Array(n); for (let j = 1; j < n; j++) SIB[j] = c[NP[j]]++; }
    return SIB;
  }
  function nodeKey(j) {
    const p = PR[j], s = sib(), path = [];
    for (let k = j; k !== p; k = NP[k]) path.unshift(s[k] + 1);
    return 'problem-' + D.problems.id[PK[p]] + path.map(k => '/' + k).join('');
  }
  function nodeByKey(key) {
    const [id, ...path] = key.split('/'), s = sib();
    let j = problemNode(id);
    for (const k of path) {
      if (j < 0) return -1;
      const want = +k - 1; let next = -1;
      for (let i = j + 1; i < n; i++) if (NP[i] === j && s[i] === want) { next = i; break; }
      j = next;
    }
    return j;
  }
  function deepestNode() {
    if (DEEP < 0) { DEEP = 0; for (let j = 1; j < n; j++) if (ND[j] > ND[DEEP]) DEEP = j; }
    return DEEP;
  }
  // what a name opens: { mode, hit } for something the popover already knows, { mode, box, html } for
  // a view of its own, { walk } for a walk step, or null when the name doesn't match anything
  function resolveView(name) {
    let m;
    if (!name || name === 'whole') return { mode: 'all' };
    if (name === 'rh') return { mode: 'rh' };
    if ((m = /^walk-(\d+)$/.exec(name))) { WALK = WALK || walkSteps(); const k = +m[1] - 1; return k >= 0 && k < WALK.length ? { walk: k, mode: WALK[k].mode } : null; }
    if (name === 'one-step') return { mode: 'rh', box: oneStepBox, html: oneStepHTML };
    if (name === 'deepest') return { mode: 'all', hit: { kind: 'node', node: deepestNode() } };
    if ((m = /^family-(.+)$/.exec(name))) { const f = D.families.find(f => famKey(f) === m[1]); return f ? { mode: 'all', hit: { kind: 'node', node: f.i } } : null; }
    if ((m = /^hub-(.+)$/.exec(name))) { const h = D.hubs.find(h => hubKey(h) === m[1]); return h ? { mode: RH_VIEWS.has(name) ? 'rh' : 'all', hit: { kind: 'hub', hub: h } } : null; }
    if ((m = /^problem-(.+)$/.exec(name))) { const j = nodeByKey(m[1]); return j > 0 ? { mode: 'all', hit: { kind: 'node', node: j } } : null; }
    return null;
  }
  function nameForSel() {
    if (!sel) return '';
    if (sel.kind === 'hub') return 'hub-' + hubKey(sel.hub);
    if (sel.kind === 'family') return 'family-' + famKey(sel.fam);
    if (sel.kind === 'node') return sel.node === deepestNode() ? 'deepest' : nodeKey(sel.node);
    return '';
  }
  // open a view by its address
  function goTo(p) {
    if (!ready) return;
    const r = resolveView(p.view);
    if (!r) return;
    if (r.walk != null) { walk(r.walk); return; }
    const m = p.mode === 'rh' || p.mode === 'all' ? p.mode : r.mode;
    clearTimeout(flyTimer); flyTimer = 0; walkAt = -1;
    if (m !== mode) setMode(m, true);
    let box = null;
    if (r.hit) { selectHit(r.hit); showPop(popHTML()); box = selBox(); }
    else if (r.html) { sel = null; showPop(r.html()); box = r.box(); }
    else { sel = null; $('pop').hidden = true; }
    viewName = p.view === 'whole' || p.view === 'rh' ? '' : p.view;
    const at = parseAt(p.at);
    flyTo(at ? atView(at) : box ? fitBox(box, freeRect(true), 0.08) : { ...homeView }, 1000);
    requestFrame();
  }
  function parseAt(s) {
    const a = String(s || '').split(',').map(Number);
    return a.length === 3 && a.every(Number.isFinite) && a[2] > 0 ? a : null;
  }
  function atView([wx, wy, z]) {
    const s = clamp(z, 0.4, 3000) * homeS();
    return { s, cx: W / 2 - wx * s * KX, cy: H / 2 - wy * s };
  }
  function atString() {
    const [wx, wy] = worldAt(view, W / 2, H / 2), dig = clamp(Math.ceil(Math.log10(view.s * 10)), 4, 9);
    return `${wx.toFixed(dig)},${wy.toFixed(dig)},${+(view.s / homeS()).toPrecision(4)}`;
  }
  function hashFor(withCamera) {
    const v = viewName, def = !v ? 'all' : RH_VIEWS.has(v) ? 'rh' : 'all';
    const cam = withCamera && !atHome && !/^walk-/.test(v);
    if (!v && !cam) return mode === 'rh' ? '#rh' : '';
    const q = [];
    if (v) q.push('view=' + enc(v));
    if (mode !== def) q.push('mode=' + mode);
    if (cam) q.push('at=' + atString());
    return '#' + q.join('&');
  }
  const viewHash = (name, m) => name === 'rh' ? '#rh' : '#view=' + enc(name) + (m ? '&mode=' + m : '');
  function syncHash() {
    if (!ready) return;
    const h = hashFor(false);
    if (h !== location.hash) history.replaceState(null, '', location.pathname + location.search + h);
  }
  // The link "Copy link" hands on: this view, without the tags the reader arrived with
  // (?source=, utm_*), tagged ?source=copy as the share row does (web style 20261213a), so a
  // link passed on isn't counted as the first reader's channel (Saga #59, #119). The address
  // bar keeps its tags: analytics reads them when the page loads. Matches Riemann's knowtree2.
  function shareURL() {
    const q = new URLSearchParams(location.search);
    for (const k of [...q.keys()]) if (k === 'source' || k.startsWith('utm_')) q.delete(k);
    q.set('source', 'copy');
    return location.origin + location.pathname + '?' + q + hashFor(true);
  }
  function countCopy() {               // GA4's "share" event, if Tag Manager is on the page; same fields as the share row
    const view = viewName || (mode === 'rh' ? 'rh' : 'whole');
    if (Array.isArray(window.dataLayer)) window.dataLayer.push({ event: 'share', method: 'copy', content_type: 'viz_view', item_id: 'treeofmath-tree#' + view });
  }
  function copyLink(btn) {
    const url = shareURL();
    countCopy();
    const done = ok => {
      if (ok) { const t = btn.textContent; btn.textContent = 'Link copied ✓'; setTimeout(() => { btn.textContent = t; }, 1600); return; }
      const box = document.createElement('input');
      box.className = 'vz-linkbox'; box.readOnly = true; box.value = url; box.setAttribute('aria-label', 'Link to this view');
      btn.replaceWith(box); box.focus(); box.select();
    };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(url).then(() => done(true), () => done(false));
    else done(false);
  }

  function oneStepBox() {
    if (!oneStep.length) return WORLD;
    const b = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
    for (const j of oneStep) { b.x0 = Math.min(b.x0, X[j]); b.x1 = Math.max(b.x1, X[j]); b.y0 = Math.min(b.y0, Y[j]); b.y1 = Math.max(b.y1, Y[j]); }
    b.y0 -= 0.06; b.y1 += 0.03;   // room for the names
    return b;
  }
  const oneStepHTML = () => `<p class="kind">The RH view · one step from closing</p>
    <h2 class="ttl">${plural(oneStep.length, 'problem is', 'problems are')} one step from closing</h2>
    <p class="what">One of each one’s reductions has every step closed except one, and that step is RH or GRH. Their names are in yellow.</p>
    <ul class="vlinks">${oneStep.map(j => `<li><a class="vlink" href="${viewHash(nodeKey(j), 'rh')}">${esc(probName(j))}</a></li>`).join('')}</ul>`;
  // the list behind the Views button
  function viewNames() {
    WALK = WALK || walkSteps();
    const named = D.hubs.filter(h => h.k === 'plain' && h.n).sort((a, b) => b.tr - a.tr || b.c - a.c);
    const coll = problemNode(WALK_PROBLEM), trees = n => plural(n, 'tree', 'trees');
    return [
      ['The whole site', [['whole', 'The whole tree'], ['walk-1', 'The trunk and six families'], ...D.families.map(f => ['family-' + famKey(f), esc(f.name)])]],
      ['Trees', [[nodeKey(biggest), 'The biggest tree: ' + esc(probName(biggest))], ['deepest', 'The deepest chain: ' + esc(probName(PR[deepestNode()]))],
        ...(coll > 0 ? [[nodeKey(coll), esc(probName(coll))]] : [])]],
      ['Shared claims', named.map(h => ['hub-' + hubKey(h), `${esc(h.n)} <span class="n">${trees(h.tr)}</span>`])],
      ['The Riemann Hypothesis', [['rh', 'The RH view'], ...(hubRH ? [['hub-rh', `RH <span class="n">${trees(hubRH.tr)}</span>`]] : []),
        ...(hubGRH ? [['hub-grh', `GRH <span class="n">${trees(hubGRH.tr)}</span>`]] : []),
        ['one-step', `One step from closing <span class="n">${plural(oneStep.length, 'problem', 'problems')}</span>`]]],
      ['How to read this tree', WALK.map((s, k) => ['walk-' + (k + 1), `${k + 1}. ${esc(s.title)}`])],
    ];
  }
  const viewsHTML = () => `<p class="kind">Views · each one has its own link</p><h2 class="ttl">Views</h2>
    <p class="what">Open any of these. Whatever you open or tap, the address bar holds its link; <b>Copy link</b> keeps your zoom too.</p>
    <p class="acts"><button type="button" class="vz-act" data-act="copy">Copy link to this view</button></p>
    ${viewNames().map(([g, items]) => `<h3 class="vh${/Riemann/.test(g) ? ' rh' : ''}">${g}</h3><ul class="vlinks">${items.map(([v, label]) => `<li><a class="vlink" href="${viewHash(v)}">${label}</a></li>`).join('')}</ul>`).join('')}`;

  // ================================================================ HUD, mode ====
  function setMode(m, fromWalk) {
    mode = m;
    if (!fromWalk) syncHash();
    hudText();
    if (!fromWalk && walkAt >= 0) hidePop();
    // the whole-tree layer first (flights and pans fall back on it), then the current view
    const H0 = homes[mode], homeOK = H0.ok && H0.W === W && H0.H === H;
    if (sameView(view, homeView)) { if (!homeOK) renderScene(H0, homeView); copyLayer(H0, cur); }
    else if (fromWalk) { if (!homeOK) renderScene(H0, homeView); cur.ok = false; }   // a flight follows: it shows the whole-tree layer
    else { renderScene(cur, view); if (!homeOK) scheduleHome(); }
    requestFrame();
  }
  function hudText() {
    const dt = new Date(D.meta.date);
    $('snap').innerHTML = 'Snapshot ' + dt.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }) + ' · <a href="https://lefttosolve.com/" target="_blank" rel="noopener">lefttosolve.com</a>';
    const rh = mode === 'rh';
    const rows = rh ? [
      ['', fmt(S.problems), 'problems on the site'],
      ...(hubRH ? [['y', fmt(hubRH.tr), `problems’ trees have RH as a step (${plural(hubRH.c, 'copy', 'copies')})`]] : []),
      ...(hubGRH ? [['y', fmt(hubGRH.tr), `have GRH as a step (${plural(hubGRH.c, 'copy', 'copies')}, ${hubGRH.w} wordings)`]] : []),
      ['y', fmt(S.rh_tree), 'problems whose tree contains RH or GRH'],
      ['y', fmt(D.onestep.length), 'one step from closing: the open step is RH or GRH'],
      ['y', fmt(S.rh_statement), 'more whose Lean statement mentions RH'],
      ['y', fmt(S.rh_text), 'unformalized questions that mention it'],
    ] : [
      ['', fmt(S.problems), 'problems on the site'],
      ['', fmt(S.lean), 'stated in Lean'],
      ['', fmt(S.proved), 'closed (proved directly or by reduction)'],
      ['sep'],
      ['', fmt(S.reductions), 'reductions, splitting problems into steps'],
      ['', fmt(S.steps), 'steps in all'],
      ['', fmt(S.claims), 'distinct claims once copies are merged'],
      ['v', fmt(S.shared), 'claims shared by two or more problems'],
    ];
    $('nums').innerHTML = rows.map(r => r[0] === 'sep' ? '<div class="sep"></div>' : `<dt class="${r[0]}">${r[1]}</dt><dd>${r[2]}</dd>`).join('');
    $('title').textContent = rh ? 'Where RH sits in Left to Solve' : 'Left to Solve as one tree';
    const L = rh ? [
      ['#ffe14d', 'RH or GRH, and every copy of it', true],
      ['rgba(255,225,77,0.95)', 'trees that contain RH or GRH as a step'],
      ['rgba(255,225,77,0.7)', 'Lean statement mentions RH'],
      ['rgba(255,225,77,0.4)', 'unformalized question mentions RH'],
      ['rgba(95,211,240,0.35)', 'everything else, dimmed'],
    ] : [
      ['#c8fbff', 'closed step or problem'],
      ['#5fd3f0', 'open step or Lean-stated problem'],
      ['rgba(46,128,160,0.9)', 'not yet stated in Lean'],
      ['#b9a8ff', 'claim shared by several problems', true],
      ['#ffb547', 'what you tapped'],
    ];
    const lg = L.map(([c, t, dot]) => `<span><i class="${dot ? 'dot' : ''}" style="background:${c}"></i>${t}</span>`).join('');
    $('legend').innerHTML = lg; $('legend2').innerHTML = lg;
    $('b-all').setAttribute('aria-pressed', String(!rh));
    $('b-rh').setAttribute('aria-pressed', String(rh));
    cv.setAttribute('aria-label', rh
      ? `Left to Solve as one tree, with the Riemann Hypothesis highlighted: RH is a step in ${hubRH ? hubRH.tr : 0} problems’ trees, and ${D.onestep.length} problems are one step from closing, that step being RH or GRH.`
      : `The whole Left to Solve site as one tree: ${fmt(S.problems)} problems on the canopy, ${fmt(S.reductions)} reductions and ${fmt(S.steps)} steps beyond it, and ${fmt(S.shared)} shared claims as hubs.`);
  }
  function aboutText() {
    const dt = new Date(D.meta.date);
    $('commit').textContent = D.meta.commit;
    $('commitdate').textContent = dt.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'UTC' }) + ' UTC';
    $('repolink').href = `https://github.com/${D.meta.repo}/commit/${D.meta.commit}`;
    $('grhw').textContent = hubGRH ? String(hubGRH.w) : 'its';
    $('rhw').textContent = hubRH && hubRH.w ? String(hubRH.w) : 'its';
  }

  // ================================================================ controls ====
  function bindControls() {
    let moved_ = 0, t0 = 0, lastTap = 0, lastDist = 0, lastMid = null, multi = false, start = null, dragging = false;
    const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const stopFly = () => { if (fly) { fly = null; } clearTimeout(flyTimer); flyTimer = 0; };
    const pan = (dx, dy) => { view = { ...view, cx: view.cx + dx, cy: view.cy + dy }; moved(); };
    const zoomAt = (k, x, y) => {
      const s = clamp(view.s * k, homeS() * 0.4, homeS() * 3000); k = s / view.s;
      view = { s, cx: x - (x - view.cx) * k, cy: y - (y - view.cy) * k }; moved();
    };
    cv.addEventListener('pointerdown', e => {
      try { cv.setPointerCapture(e.pointerId); } catch (err) { /* pointer already gone */ }
      pts.set(e.pointerId, at(e));
      if (pts.size === 1) { moved_ = 0; t0 = performance.now(); multi = false; dragging = false; start = at(e); } else multi = true;
      lastDist = 0; lastMid = null; stopFly();
    });
    cv.addEventListener('pointermove', e => {
      const prev = pts.get(e.pointerId); if (!prev) return;
      const p = at(e), dx = p[0] - prev[0], dy = p[1] - prev[1];
      pts.set(e.pointerId, p);
      moved_ += Math.abs(dx) + Math.abs(dy);
      if (pts.size === 1) {
        // a press that moves less than the tap threshold stays a tap: don't move the picture until it is crossed
        if (dragging) pan(dx, dy);
        else if (moved_ * dpr >= TAP_MOVE_PX) { dragging = true; pan(p[0] - start[0], p[1] - start[1]); }
      }
      else if (pts.size === 2) {
        const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        if (lastDist) zoomAt(d / lastDist, mid[0], mid[1]);
        if (lastMid) pan(mid[0] - lastMid[0], mid[1] - lastMid[1]);
        lastDist = d; lastMid = mid;
      }
    });
    const up = e => {
      const pt = pts.get(e.pointerId);
      pts.delete(e.pointerId); lastDist = 0; lastMid = null;
      if (pts.size) return;
      scheduleRender(RENDER_AFTER_MS);
      if (!pt || multi || moved_ * dpr >= TAP_MOVE_PX || performance.now() - t0 >= TAP_MS || e.type === 'pointercancel') return;
      const now = performance.now(), dbl = now - lastTap < DOUBLE_TAP_MS;
      lastTap = dbl ? 0 : now;
      const hit = pick(pt[0], pt[1], PICK_PX);
      if (hit) { showHit(hit); if (dbl) flyTo(fitBox(selBox(), freeRect(true), 0.08)); }
      else if (dbl) { hidePop(); resetView(); }
      else hidePop();
    };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    cv.addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener('wheel', e => {
      e.preventDefault(); stopFly();
      const [x, y] = at(e), dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? H : 1);
      zoomAt(Math.exp(-dy * 0.0015), x, y);
    }, { passive: false });
    window.addEventListener('keydown', e => {
      const t = e.target;
      if (e.key === 'Escape') { if (!$('pop').hidden) hidePop(); else if ($('about').open) $('about').open = false; return; }
      if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
      if (walkAt >= 0 && e.key === 'ArrowRight') walk(walkAt + 1);
      if (walkAt >= 0 && e.key === 'ArrowLeft') walk(walkAt - 1);
    });
    $('b-all').addEventListener('click', () => { if (mode !== 'all') setMode('all'); });
    $('b-rh').addEventListener('click', () => { if (mode !== 'rh') setMode('rh'); });
    $('b-walk').addEventListener('click', () => walk(0));
    $('b-views').addEventListener('click', () => { walkAt = -1; showPop(viewsHTML(), true); });
    $('newto').addEventListener('click', () => walk(0));
    $('b-reset').addEventListener('click', () => { hidePop(); resetView(); });
    $('numtoggle').addEventListener('click', () => {
      const open = $('numtoggle').getAttribute('aria-expanded') !== 'true';
      $('numtoggle').setAttribute('aria-expanded', String(open)); $('hudmore').classList.toggle('open', open);
      requestFrame();
    });
    $('about').addEventListener('toggle', requestFrame);
  }

  load();
})();
