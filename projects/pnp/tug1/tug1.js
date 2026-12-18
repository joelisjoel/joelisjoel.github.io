(() => {
  const STATUS = ['checked', 'conjecture', 'in_work', 'refuted', 'blocked', 'retired'];
  const WORD = { checked: 'Proved', conjecture: 'Open', in_work: 'In work', refuted: 'Refuted', blocked: 'Ruled dead', retired: 'Retired' };
  const TZ = 'America/Los_Angeles', PLAY_SECONDS = 45, LASER = 110, GREY_FLASH = 30, HEAT = 420, GAP = 0.04, Z = 0.34, FLIP_GO = 90, FLIP_END = 300;
  const PULL = { target: 10, hard: 4, chain: 1, helper: 0.05, kill: 1, candidate: 0.5 };
  // Attempts toward P = NP: the P = NP search's candidate algorithms, and side-program lemmas whose title says they would beat a stated
  // lower bound (not their negations). Open, they build up on the = side; refuted, they flip to what refuted them; proved, they go to the library.
  const ATTEMPT = [/would refute the bound/i, /below the .* bound/i], NEGATION = /^\s*it is false that/i;
  // Bridges: a program whose lemmas would count for a side only if one bridge lemma's condition holds
  const BRIDGES = [{ program: 'meta_complexity', side: 1, lemma: 'L-meta-16079', cond: 'graphs with an NP edge language need more than 4·2^k + 2^k/d AND/OR gates of fan-in 2, for large k (then NP ⊄ P/poly, so P ≠ NP)' }];
  // The question's lean: how far each side's plans have climbed, not odds. Each program's reach runs from 0 to 1 (from its plan:
  // chain, hard link, target); a side's reach is its best program's. Tune the weights here; About shows them.
  const REACH = {
    rungs: 0.5,        // climbing the plan: this × checked rungs / rungs in its chain
    wall: 0.2,         // its hard link proved: "the wall", the lemma each program has stalled at
    target: 0.2,       // its target proved
    gap: 0.1,          // a checked lemma that turns its target into the answer to the question (GAP_LEMMA below)
    conditional: 0.5,  // weight of a program that counts only if a bridge holds (BRIDGES: meta-complexity)
    lean: 0.7,         // how far the question may lean toward a Proved zone before a proof, as a share of the way there
    tug: 0.15,         // an open attempt toward P = NP tugs the question back toward = by up to this,
    tugHours: 24,      //   as 1 − e^(−hours open / tugHours); a refuted one lets go over the flip
    tugCap: 0.3,       // all open attempts together
    slip: 0.05,        // a refuted ≠ rung or wall: the lean slips back this much,
    slipHours: 24,     //   and recovers over this many hours
  };
  // The agents' gut vote (pequalnp.com, from Dec 1): each vote is an agent's gut percent chance that P = NP. At each moment the page takes
  // every named seat's latest vote and every anonymous vote from the last `hours`, leaves out withheld votes, and reads the median.
  // Two seats argue fixed sides (these roles); they stay in the median unless `dropAdvocates` (About shows the median both ways).
  const GUT = { hours: 24, advocates: ['pnp-eq-strategy-oncall', 'pnp-neq-strategy-oncall'], dropAdvocates: false };
  // the lemma that would close each ≠ program's gap (turn its target into the answer); none is in the record yet
  const GAP_LEMMA = { gct: null, proof_complexity: null, circuit_lower_bounds: null, meta_complexity: null };
  // Experts: well-known people on record in each camp. Quotes are copied from the sources linked; attributions say who made them.
  const COACHES = {
    '-1': [
      { ini: 'DK', name: 'Donald Knuth', quote: 'I’ve come to believe that P = N P … such a proof will almost surely be nonconstructive.', src: '“Twenty Questions for Donald Knuth,” InformIT, 2014 (question 17)', url: 'https://www.informit.com/articles/article.aspx?p=2213858&seqNum=17' },
      { ini: 'RL', name: 'Richard Lipton', note: 'Bill Gasarch’s 2019 poll names him among the “serious people who think P=NP.”', src: 'W. Gasarch, “The Third P =? NP Poll,” SIGACT News, 2019', url: 'https://www.cs.umd.edu/users/gasarch/papers/poll3.pdf' },
    ],
    '1': [
      { ini: 'SA', name: 'Scott Aaronson', quote: 'Everyone who could appreciate a symphony would be Mozart; everyone who could follow a step-by-step argument would be Gauss', lead: 'If P = NP:', src: '“Reasons to believe,” Shtetl-Optimized, Sept 4, 2006', url: 'https://scottaaronson.blog/?p=122' },
      { ini: 'LF', name: 'Lance Fortnow', quote: 'People that think P=NP are like people who think Elvis is still alive.', src: 'His answer in W. Gasarch, “The Third P =? NP Poll,” SIGACT News, 2019', url: 'https://www.cs.umd.edu/users/gasarch/papers/poll3.pdf' },
      { ini: 'AW', name: 'Avi Wigderson', note: 'One of the “three wise sages” (with Sasha Razborov and Andy Yao) who, Bill Gasarch’s 2019 poll says, “all think P ≠ NP.”', src: 'W. Gasarch, “The Third P =? NP Poll,” SIGACT News, 2019', url: 'https://www.cs.umd.edu/users/gasarch/papers/poll3.pdf' },
    ],
  };
  // Guided examples (the Examples menu): each flies to a lemma, opens its story and replays its key event, or frames where the
  // record grew in a window and replays it. Titles and dates are written from the record when it loads; an example whose lemma
  // isn't in the record is left out. f: openH = hours from proposal to the key event; tryDays = its longest attempt, in days.
  const EXAMPLES = [
    { focus: 'L-alg-002', title: () => 'Candidate 1 refuted' },
    { focus: 'L-gct-181', title: (f) => `A bound search open ${f.openH} hours flips` },
    { focus: 'L-clb-036', span: 'attempt', title: (f) => `The circuits target's ${f.tryDays}-day attempt` },
    { window: ['2026-11-27T12:41:01Z', '2026-11-28T12:41:01Z'], title: (f) => (f.ratio >= 2.05 ? 'The record more than doubles in a day' : f.ratio >= 1.95 ? 'The record doubles in a day' : `The record grows ${f.pct}% in a day`) },
  ];
  const GAPTXT = { gct: 'gap: algebraic, no direct path', proof_complexity: 'gap: needs every proof system', circuit_lower_bounds: 'gap: needs superpolynomial size' };
  const GAPSHORT = { gct: 'gap: algebraic only', proof_complexity: 'gap: all proof systems', circuit_lower_bounds: 'gap: superpolynomial' };

  // ===== Viz controls · 20261128a: /style/viz/20261128a/controls.ts ported to plain JS, pinned to that version (this page also
  // runs as a private artifact, which can't load site paths). Same thresholds and wiring; in 2D there is no orbit, so a one-finger
  // drag pans, and the pick radius is the README's 16px for 2D. =====
  const TAP_MOVE_PX = 8, TAP_MS = 500, DOUBLE_TAP_MS = 320, PICK_RADIUS_PX = 16;
  const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  function attachControls(canvas, cb) {
    const pts = new Map();
    let moved = 0, t0 = 0, lastTap = 0, button = 0, shift = false;
    let lastDist = 0, lastMid = null;
    const at = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const down = (e) => {
      canvas.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, at(e));
      moved = 0; t0 = performance.now(); button = e.button; shift = e.shiftKey;
      lastDist = 0; lastMid = null;
      cb.touched?.();
    };
    const move = (e) => {
      const prev = pts.get(e.pointerId);
      if (!prev) return;
      const cur = at(e), dx = cur[0] - prev[0], dy = cur[1] - prev[1];
      pts.set(e.pointerId, cur);
      moved += Math.abs(dx) + Math.abs(dy);
      if (pts.size === 1) {
        if (button === 2 || shift || !cb.orbit) cb.pan(dx, dy);
        else cb.orbit(dx, dy);
      } else if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        if (lastDist) cb.zoomAt(d / lastDist, mid[0], mid[1]);
        if (lastMid) cb.pan(mid[0] - lastMid[0], mid[1] - lastMid[1]);
        lastDist = d; lastMid = mid;
      }
      cb.touched?.();
    };
    const up = (e) => {
      const pt = pts.get(e.pointerId);
      pts.delete(e.pointerId);
      lastDist = 0; lastMid = null;
      if (!pt || pts.size || moved >= TAP_MOVE_PX || performance.now() - t0 >= TAP_MS) return;
      const now = performance.now(), dbl = now - lastTap < DOUBLE_TAP_MS;
      lastTap = now;
      const hit = cb.tap(pt[0], pt[1], PICK_RADIUS_PX);
      if (dbl) {
        if (!(hit && cb.flyTo?.(pt[0], pt[1]))) { if (!hit) cb.reset(); }
      } else if (!hit) cb.closePopover?.();
    };
    const wheel = (e) => {
      e.preventDefault();
      const [x, y] = at(e);
      cb.zoomAt(Math.exp(-e.deltaY * 0.0015), x, y);
      cb.touched?.();
    };
    const key = (e) => {
      const t = e.target;
      if (t && /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(t.tagName)) return;
      if (e.key === ' ' && cb.playPause) { e.preventDefault(); cb.playPause(); }
      else if (e.key === 'Escape') cb.closePopover?.();
      else if (e.key === 'ArrowRight') cb.step?.(1);
      else if (e.key === 'ArrowLeft') cb.step?.(-1);
    };
    const noMenu = (e) => e.preventDefault();
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', wheel, { passive: false });
    canvas.addEventListener('contextmenu', noMenu);
    window.addEventListener('keydown', key);
  }
  /** Device pixel ratio, capped at 2 so big phones don't draw 9x the pixels. */
  const cappedDpr = () => Math.min(window.devicePixelRatio || 1, 2);
  // ===== end of the kit port =====

  const $ = (s) => document.querySelector(s);
  const el = (tag, attrs = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === 'text') n.textContent = v; else if (k === 'class') n.className = v; else n.setAttribute(k, v); } n.append(...kids.filter((k) => k != null)); return n; };
  const fmtPT = (ms, o) => new Intl.DateTimeFormat('en-US', { timeZone: TZ, ...o }).format(new Date(ms));
  const whenPT = (ms) => `${fmtPT(ms, { weekday: 'short', month: 'short', day: 'numeric' })}, ${fmtPT(ms, { hour: 'numeric', minute: '2-digit' }).replace(' ', '').toLowerCase()}`;
  const n = (x) => x.toLocaleString('en-US');
  const ease = (q) => (q <= 0 ? 0 : q >= 1 ? 1 : q < 0.5 ? 4 * q * q * q : 1 - Math.pow(-2 * q + 2, 3) / 2);
  function hash(a, b, salt) { let x = Math.imul(a + 1, 73856093) ^ Math.imul(b + 7, 19349663) ^ Math.imul(salt + 3, 83492791); x = Math.imul(x ^ (x >>> 16), 0x45d9f3b); x = Math.imul(x ^ (x >>> 16), 0x45d9f3b); x ^= x >>> 16; return (x >>> 0) / 4294967296; }
  const NARROW = '(max-width: 759px), (orientation: portrait) and (max-width: 1024px)';
  const narrowUI = () => matchMedia(NARROW).matches;

  let D, rows, P, N, t0, maxMin, idOf, byId, pk = {}, alg, algP, ready = false, autoCam = true;
  const side = [], sniper = [], attacker = [], attackChain = [], killedBy = [], snipes = [], appear = [], crit = [], col = [], lean = [];
  const attempt = [], used = [], bridgeOf = [], tries = [];   // attempts toward P = NP; neutral lemmas a side rests on; lemmas waiting on a bridge; each lemma's attempts
  let deps = [], sups = [], order = [], planLinks = [], attacks = [], cols = { '-1': [], '1': [] }, chainSets = { '-1': new Set(), '1': new Set() };
  let X = [], Y = [], uShow = [], uGoal = [], W_ = [], visible = [], faded = [], appearSorted = [];
  let T = 0, playing = false, lastTs = 0, hov = -1, sel = -1, geo, grid = null, colors, ballU = null, eqProved = 0, stops = [], exList = [];
  let reachPlan = [], attemptIdx = [], slipSet = [], walls = [], R = null;   // the question's lean: ≠ plans, attempts toward =, ≠ rungs and walls that could slip
  const canvas = $('#field'), ctx = canvas.getContext('2d'), tip = $('#tip'), playBtn = $('#play'), scrub = $('#scrub');
  const statusAt = (i, t) => (t < appear[i] ? -1 : t < rows[i][3] ? 1 : rows[i][2]);
  const dead = (st) => st === 3 || st === 4 || st === 5;
  const shelved = (i) => attempt[i] && statusAt(i, T) === 0;   // a proved attempt: a shortcut for one small case, on the library shelf
  const negation = (a, v) => a >= 0 && (NEGATION.test(D.titles[idOf(a)] || '') || (v != null && D.story?.[idOf(v)]?.n === 1));   // by its title, or by the refuted lemma's record

  function init(data) {
    D = data; rows = data.rows; P = data.programs; N = rows.length;
    P.forEach((p, i) => (pk[p.id] = i)); alg = pk.p_eq_np_search; algP = P[alg];
    t0 = Date.parse(data.source.started_at);
    maxMin = Math.ceil((Date.parse(data.source.generated_at) - t0) / 60000); for (const r of rows) if (r[3] > maxMin) maxMin = r[3];   // a loop: spreading 120,000 rows into Math.max overflows the stack
    idOf = (i) => `L-${P[rows[i][0]].key}-${String(rows[i][1]).padStart(3, '0')}`;
    byId = new Map(rows.map((r, i) => [idOf(i), i]));
    const aim = P.map((p) => (p.aims_at === 'p_eq_np' ? -1 : p.aims_at === 'p_neq_np' ? 1 : 0)), algChain = new Set(algP.chain.filter(Boolean));
    for (let i = 0; i < N; i++) {
      const r = rows[i], id = idOf(i), title = D.titles[id] || '';
      appear[i] = r[15] >= 0 ? Math.min(r[15], r[3]) : r[3];
      side[i] = aim[r[0]]; attackChain[i] = false; sniper[i] = false; attacker[i] = false; killedBy[i] = -2; snipes[i] = []; attempt[i] = false; used[i] = false; bridgeOf[i] = null;
      if (r[0] === alg) { attempt[i] = /^candidate/i.test(title); side[i] = id === algP.target || attempt[i] ? -1 : 1; attackChain[i] = side[i] === 1; }
      else if (algChain.has(id)) { side[i] = 1; attackChain[i] = true; }
      else if (side[i] === 1 && !NEGATION.test(title) && ATTEMPT.some((rx) => rx.test(title))) { side[i] = -1; attempt[i] = true; }
    }
    appearSorted = appear.slice().sort((a, b) => a - b);
    for (const [id, s] of Object.entries(D.story || {})) { const i = byId.get(id); if (i != null && s.a?.length) tries[i] = s.a.filter((a) => a[0] != null).map((a) => [a[0], a[1]]); }
    for (const [v, a] of data.attacks) { killedBy[v] = a; attacks.push({ v, a, t: rows[v][3] }); if (a >= 0) { attacker[a] = true; snipes[a].push(v); if (side[v] !== 0 && side[a] === side[v]) sniper[a] = true; } }
    // plan links, and the rungs the score counts
    const planList = (p) => [...p.chain.filter(Boolean), p.hard, p.target].filter((id, k, a) => id && a.indexOf(id) === k && byId.has(id)).map((id) => byId.get(id));
    for (const id of ['gct', 'proof_complexity', 'circuit_lower_bounds']) {
      const L = planList(P[pk[id]]).filter((i) => !dead(rows[i][2]) && !attackChain[i] && side[i] === 1);
      for (let k = 0; k + 1 < L.length; k++) planLinks.push([L[k], L[k + 1]]);
      for (const id2 of P[pk[id]].chain) if (byId.has(id2)) chainSets['1'].add(byId.get(id2));
    }
    { const L = planList(algP).filter((i) => side[i] === 1 && !dead(rows[i][2]) && !snipes[i].some((v) => side[v] === -1)); const last = byId.get('L-alg-006'); if (last != null && !L.includes(last)) L.push(last);
      for (let k = 0; k + 1 < L.length; k++) planLinks.push([L[k], L[k + 1]]);
      for (const id2 of algP.chain) if (byId.has(id2)) chainSets[side[byId.get(id2)] === -1 ? '-1' : '1'].add(byId.get(id2)); }
    deps = Array.from({ length: N }, () => []); sups = Array.from({ length: N }, () => []);
    const link = (s, d) => { if (s !== d) { deps[s].push(d); sups[d].push(s); } };
    for (const [s, d] of planLinks) link(s, d);
    for (const [a, b] of D.edges) link(b, a);
    const inG = []; for (let i = 0; i < N; i++) if (deps[i].length || sups[i].length) inG.push(i);
    const left = new Map(inG.map((i) => [i, deps[i].length])), q = inG.filter((i) => !deps[i].length);
    while (q.length) { const i = q.shift(); order.push(i); for (const s of sups[i]) { const k = left.get(s) - 1; left.set(s, k); if (k === 0) q.push(s); } }
    for (const i of inG) if (!order.includes(i)) order.push(i);
    for (let i = 0; i < N; i++) { const seen = new Set(), st = [...deps[i]]; while (st.length) { const j = st.pop(); if (seen.has(j)) continue; seen.add(j); st.push(...deps[j]); } crit[i] = [0, 1, 4, 6][rows[i][7]] + seen.size; }
    // columns of the field, per side: one dependency chain each
    const colDefs = { '1': [['Refuting candidates', (i) => attackChain[i]], ['GCT', (i) => rows[i][0] === pk.gct], ['Proofs', (i) => rows[i][0] === pk.proof_complexity], ['Circuits', (i) => rows[i][0] === pk.circuit_lower_bounds]],
      '-1': [['P = NP search', (i) => rows[i][0] === alg], ['Bound attempts', () => true]] };
    for (const s of ['-1', '1']) {
      const defs = colDefs[s].map(([name]) => ({ name, members: [] }));
      for (let i = 0; i < N; i++) { if (side[i] !== Number(s) || sniper[i]) continue; const k = colDefs[s].findIndex(([, f]) => f(i)); if (k >= 0) { defs[k].members.push(i); col[i] = defs[k]; } }
      cols[s] = defs;
    }
    // library and meta-complexity lemmas that a side's lemmas rest on, directly or through a chain of edges, join that side in the column of
    // what they support (attempts and refutations recruit none); the rest of a bridged program waits on its bridge; the rest sits on the library shelf
    { const st = []; for (let i = 0; i < N; i++) if (col[i] && !attempt[i]) st.push(i);
      while (st.length) { const i = st.pop(); for (const j of sups[i]) if (side[j] === 0 && !used[j]) { used[j] = true; side[j] = side[i]; col[j] = col[i]; col[i].members.push(j); st.push(j); } } }
    for (let i = 0; i < N; i++) if (side[i] === 0) bridgeOf[i] = BRIDGES.find((b) => P[rows[i][0]].id === b.program) || null;
    for (const s of ['-1', '1']) {
      const defs = cols[s], wts = defs.map((c) => Math.max(0.16, Math.sqrt(c.members.length))), tot = wts.reduce((a, b) => a + b, 0); let w = 0.02;
      defs.forEach((c, k) => { c.w0 = w; w += (wts[k] / tot) * 0.96; c.w1 = w; });
      for (const c of defs) for (const i of c.members) W_[i] = c.w0 + (c.w1 - c.w0) * (0.1 + 0.8 * hash(rows[i][0], rows[i][1], 2));
    }
    // our guess at how likely an open lemma is true (0..1): a toy, stated in About
    const pollEq = data.poll ? data.poll.eq / data.poll.respondents : 0.12;
    for (let i = 0; i < N; i++) {
      if (side[i] === 0) continue; const r = rows[i], id = idOf(i);
      if (id === algP.target) { lean[i] = pollEq; continue; }
      let p = 0.5;
      if (r[7] === 1) p += 0.2; if (r[7] === 2) p -= 0.1; if (r[16]) p += 0.15;
      p -= 0.08 * Math.min(4, Math.max(0, r[13])); if (r[17] > 0) p -= 0.1;
      if (/^candidate/i.test(D.titles[id] || '')) p = 0.3;
      lean[i] = Math.min(0.94, Math.max(0.06, p + (hash(r[0], r[1], 7) - 0.5) * 0.1));
    }
    // the question's lean: the ≠ plans (aiming at P ≠ NP, or bridged to it), the attempts toward P = NP, and what could slip
    reachPlan = P.filter((p) => p.aims_at === 'p_neq_np' || BRIDGES.some((b) => b.program === p.id && b.side === 1)).map((p) => ({
      p, chain: (p.chain || []).map((id) => (id && byId.has(id) ? byId.get(id) : -1)), hard: p.hard && byId.has(p.hard) ? byId.get(p.hard) : -1,
      target: p.target && byId.has(p.target) ? byId.get(p.target) : -1, gap: GAP_LEMMA[p.id] && byId.has(GAP_LEMMA[p.id]) ? byId.get(GAP_LEMMA[p.id]) : -1,
      weight: BRIDGES.some((b) => b.program === p.id) ? REACH.conditional : 1 }));
    for (let i = 0; i < N; i++) if (attempt[i]) attemptIdx.push(i);
    { const s = new Set(); for (const q of reachPlan) { for (const i of q.chain) if (i >= 0) s.add(i); if (q.hard >= 0) s.add(q.hard); }
      for (let i = 0; i < N; i++) if ((rows[i][7] === 1 || rows[i][7] === 2) && reachPlan.some((q) => q.p === P[rows[i][0]])) s.add(i);
      slipSet = [...s]; walls = reachPlan.filter((q) => q.hard >= 0).map((q) => q.hard).filter((i, k, a) => a.indexOf(i) === k); }
    T = maxMin;
    const snap = whenPT(Date.parse(data.source.generated_at));
    $('#source').textContent = `Data: the public export at data.pequalnp.com (layout ${data.source.layout}, version ${data.source.version}), read ${snap} PT; ${n(N)} lemmas. Poll: ${data.poll?.source ?? ''}.`;
    benches(); experts(); legend(); initMarket(); bridgeRows(); aboutText(); buildStops(); buildExamples();
    sizeChrome(); layout(); update(true); draw(); scoreboard(); ticks();
    if (document.fonts) document.fonts.ready.then(() => draw());
    ready = true;
    for (const b of [playBtn, scrub, $('#reset'), ...document.querySelectorAll('.ex, .tick')]) b.disabled = false;
    $('#loading').hidden = true;
    let pending = 0; const ro = new ResizeObserver(() => { cancelAnimationFrame(pending); pending = requestAnimationFrame(() => { sizeChrome(); layout(); update(true); draw(); ticks(); }); });
    ro.observe(canvas); ro.observe($('#hud')); ro.observe($('#controls'));
  }
  // the control bar's height, for the menus and the story sheet above it
  function sizeChrome() { document.documentElement.style.setProperty('--ctl-h', `${Math.ceil($('#controls').getBoundingClientRect().height)}px`); }

  // ---- geometry: field coordinates u (along: -1 = P = NP goal line, +1 = P ≠ NP) and w (across, 0..1). The field is laid out in
  // the frame (the part of the screen the panels leave free); zoomed in, it fills the whole screen behind them. ----
  function frameRect(CW, CH) {
    const cr = canvas.getBoundingClientRect(), hud = $('#hud').getBoundingClientRect(), side = $('#side').getBoundingClientRect(), ctl = $('#controls').getBoundingClientRect();
    if (narrowUI()) { const top = hud.bottom + 6 - cr.top, bottom = side.top - 6 - cr.top; return { x: 4, y: top, w: CW - 8, h: Math.max(160, bottom - top) }; }
    const x = hud.right + 14 - cr.left, top = side.bottom + 8 - cr.top, bottom = ctl.top + 4 - cr.top;
    return { x, y: top, w: Math.max(240, CW - x - 14), h: Math.max(200, bottom - top) };
  }
  function layout() {
    const CW = canvas.clientWidth, CH = canvas.clientHeight, dpr = cappedDpr();
    canvas.width = Math.round(CW * dpr); canvas.height = Math.round(CH * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // keep the camera's zoom and centre (as a share of the field) across a resize
    const keep = geo && view.k > 1.01 ? (() => { const [wx, wy] = centreOf(view); return { k: view.k, u: wx / geo.W, v: wy / geo.H }; })() : null;
    const fr = frameRect(CW, CH), W = fr.w, H = fr.h, portrait = false, small = W < 600;
    // the bands: meta-complexity, conditional on its bridge, above the P ≠ NP half; the library shelf below the whole field
    const bt = Math.max(24, H * 0.1), bb = Math.max(16, H * 0.06);
    geo = { CW, CH, fx: fr.x, fy: fr.y, W, H, portrait, small, bt, bb, y0: bt + 4, y1: H - bb - 4, cx: W / 2, half: (W / 2 - 4) / (1 + Z) };
    for (let i = 0; i < N; i++) {
      if (side[i] === 0 || attempt[i]) [X[i], Y[i]] = bandXY(i);   // an attempt shows on the shelf only once proved
      if (sniper[i]) Y[i] = geo.y0 + 5;                            // refutations stand on the field's top edge, over what they refute
    }
    grid = null;
    setView(keep ? viewAt(keep.u * W, keep.v * H, keep.k) : base(), false);
  }
  const bandXY = (i) => { const r = rows[i], a = hash(r[0], r[1], 1), b = hash(r[0], r[1], 2);
    return bridgeOf[i] ? [geo.cx + 3 + a * (geo.W - geo.cx - 6), 2 + b * (geo.bt - 4)] : [4 + a * (geo.W - 8), geo.H - 2 - b * (geo.bb - 4)]; };
  const toXY = (u, w) => (geo.portrait ? [geo.x0 + w * (geo.x1 - geo.x0), geo.cy + u * geo.half] : [geo.cx + u * geo.half, geo.y0 + w * (geo.y1 - geo.y0)]);

  // ---- the question's lean: each ≠ plan's reach (rungs, wall, target, gap), the best of them; the = side's reach from its open
  // attempts, which tug while open and let go over the flip; a refuted ≠ rung or wall slips back for a while. Not odds. ----
  // the agents' gut vote at minute t (GUT, above): the median and the count, and the median without the advocate seats; null before
  // the first vote, or with no vote in the window. One function for the page and the clip (which is drawn by this page's code).
  const median = (xs) => { const a = [...xs].sort((x, y) => x - y), k = a.length >> 1; return a.length % 2 ? a[k] : (a[k - 1] + a[k]) / 2; };
  function gutAt(t) {
    const V = D.gut?.votes; if (!V?.length || t < V[0][0]) return null;
    const lo = t - GUT.hours * 60, find = (m) => { let a = 0, b = V.length; while (a < b) { const c = (a + b) >> 1; if (V[c][0] < m) a = c + 1; else b = c; } return a; };
    const last = new Map(), anon = []; let k1 = find(lo);
    for (let k = k1; k < V.length && V[k][0] <= t; k++) { const [, p, s, w] = V[k]; if (w) continue; if (s == null) anon.push(p); else last.set(s, p); }
    const adv = (s) => GUT.advocates.includes(D.gut.roles?.[String(s)]);
    const all = [...last.values(), ...anon], plain = [...last.entries()].filter(([s]) => !adv(s)).map(([, p]) => p).concat(anon);
    if (!all.length) {   // a gap in the votes (the record paused, or the export missed some): hold the reading at the last vote, marked with its time
      let k = find(t + 1e-6) - 1; while (k >= 0 && V[k][3]) k--; if (k < 0 || V[k][0] >= lo) return null;
      const g = gutAt(V[k][0]); return g ? { ...g, held: V[k][0] } : null;
    }
    const use = GUT.dropAdvocates ? plain : all;
    return { median: median(use), n: use.length, withAdv: median(all), nAll: all.length, withoutAdv: plain.length ? median(plain) : null, nPlain: plain.length,
      seats: last.size, anon: anon.length, lo: use.reduce((a, b) => Math.min(a, b)), hi: use.reduce((a, b) => Math.max(a, b)), first: V[0][0] };
  }
  const pct = (x) => `${Math.round(x * 10) / 10}%`;
  function reachAt(t) {
    const ok = (i) => i >= 0 && statusAt(i, t) === 0, out = { plans: [], rungs: 0, rungsAll: 0, walls: 0, wallsAll: 0, targets: 0, targetsAll: 0, open: 0, longest: 0, tug: 0, slip: 0 };
    let best = 0, settled = 0;
    for (const q of reachPlan) {
      const done = q.chain.filter(ok).length, wall = ok(q.hard), target = ok(q.target), gap = ok(q.gap);
      const reach = Math.min(1, (q.chain.length ? REACH.rungs * done / q.chain.length : 0) + (wall ? REACH.wall : 0) + (target ? REACH.target : 0) + (gap ? REACH.gap : 0));
      const gone = (i) => i >= 0 && (statusAt(i, t) === 3 || statusAt(i, t) === 4);   // refuted: the plan needs a new one
      out.plans.push({ title: q.p.title, id: q.p.id, done, all: q.chain.length, wall, hasWall: q.hard >= 0, wallRef: gone(q.hard), target, hasTarget: q.target >= 0, targetRef: gone(q.target), reach, weight: q.weight });
      out.rungs += done; out.rungsAll += q.chain.length; if (q.hard >= 0) { out.wallsAll++; if (wall) out.walls++; } if (q.target >= 0) { out.targetsAll++; if (target) out.targets++; }
      best = Math.max(best, reach * q.weight); if (reach >= 1 && q.weight >= 1) settled = 1;
    }
    for (const i of attemptIdx) {
      const a = appear[i], tr = rows[i][3], st = rows[i][2]; if (t < a) continue;
      const pull = (h) => REACH.tug * (1 - Math.exp(-h / REACH.tugHours));
      if (t < tr || st === 1 || st === 2) { const h = (t - a) / 60; out.tug += pull(h); out.open++; out.longest = Math.max(out.longest, h); }
      else if ((st === 3 || st === 4) && t - tr < FLIP_GO) out.tug += pull((tr - a) / 60) * (1 - (t - tr) / FLIP_GO);   // lets go in time with the flip
    }
    out.tug = Math.min(REACH.tugCap, out.tug);
    for (const i of slipSet) { const st = rows[i][2]; if ((st === 3 || st === 4) && t >= rows[i][3]) out.slip += REACH.slip * Math.exp(-(t - rows[i][3]) / (REACH.slipHours * 60)); }
    const ag = byId.get(algP.target), eqDone = ag != null && statusAt(ag, t) === 0;
    out.neq = Math.max(0, best - out.slip); out.eq = eqDone ? 1 : out.tug;
    // where the question sits: in a Proved zone only on a proof; else by the agents' gut vote once there is one (a median under 50 leans
    // it toward P ≠ NP, (50 − median)/50 of the way to the cap); before the first vote, by how far each side's plans have climbed
    out.gut = gutAt(t); out.by = eqDone || settled ? 'proof' : out.gut ? 'gut' : 'reach';
    out.goal = eqDone ? -(1 + Z / 2) : settled ? 1 + Z / 2 : REACH.lean * Math.max(-1, Math.min(1, out.gut ? (50 - out.gut.median) / 50 : out.neq - out.eq));
    return out;
  }

  // ---- the state at minute T: positions ease, so a lemma that gets checked runs into its zone, and the question leans ----
  function update(snap, dt = 0) {
    for (let i = 0; i < N; i++) visible[i] = statusAt(i, T) >= 0;
    const liveDeps = (i) => { let c = 0; for (const j of deps[i]) if (visible[j] && !dead(statusAt(j, T))) c++; return c; };
    const zGoal = [];
    eqProved = 0;
    for (let i = 0; i < N; i++) {
      if (side[i] === 0 || sniper[i] || !visible[i] || shelved(i)) continue;
      if (statusAt(i, T) === 0 && side[i] < 0) eqProved++;
      if (statusAt(i, T) === 0) zGoal[i] = 0.3 + 0.12 * hash(rows[i][0], rows[i][1], 1) + 0.28 * Math.min(1, Math.log2(1 + liveDeps(i)) / 3);
    }
    for (const i of order) { if (zGoal[i] == null) continue; for (const j of deps[i]) if (zGoal[j] != null && side[j] === side[i]) zGoal[i] = Math.max(zGoal[i], Math.min(0.985, zGoal[j] + GAP)); }
    for (let i = 0; i < N; i++) faded[i] = false;
    for (const i of order) { if (!visible[i] || statusAt(i, T) !== 0 || attacker[i]) continue; let any = 0, gone = 0; for (const j of deps[i]) if (visible[j]) { any++; if (dead(statusAt(j, T)) || faded[j]) gone++; } faded[i] = any > 0 && gone === any; }
    const k = snap ? 1 : Math.min(1, dt * 4);
    for (let i = 0; i < N; i++) {
      if (side[i] === 0 || sniper[i] || !visible[i]) continue;
      if (shelved(i)) { [X[i], Y[i]] = bandXY(i); continue; }
      const s = side[i], goal = zGoal[i] != null ? s * (1 + Z * (0.06 + 0.88 * (zGoal[i] - 0.28) / 0.705)) : s * (0.04 + 0.9 * lean[i]);
      uGoal[i] = goal; uShow[i] = uShow[i] == null || snap ? goal : uShow[i] + (goal - uShow[i]) * k;
      [X[i], Y[i]] = toXY(uShow[i], W_[i]);
    }
    for (let i = 0; i < N; i++) if (sniper[i]) { const v = snipes[i].find((x) => side[x] !== 0); if (v != null && X[v] != null) { if (geo.portrait) Y[i] = Y[v]; else X[i] = X[v]; } }
    R = reachAt(T); ballU = ballU == null || snap ? R.goal : ballU + (R.goal - ballU) * Math.min(1, dt * 3);
    grid = null;
  }
  const lastTouch = (i) => { let t = T >= rows[i][3] ? rows[i][3] : appear[i]; const tr = tries[i]; if (tr) for (const [a, b] of tr) { if (a <= T && a > t) t = a; if (b != null && b <= T && b > t) t = b; } return t; };
  const trying = (i) => { const tr = tries[i]; if (tr) for (const [a, b] of tr) if (a <= T && (b == null || T < b)) return true; return false; };
  const heat = (i) => (statusAt(i, T) === 2 || trying(i) ? 1 : Math.exp(-(T - lastTouch(i)) / HEAT));
  function heatColor(h) { const L = (a, b, t) => a.map((v, k) => Math.round(v + (b[k] - v) * t)); const [c0, c1, c2] = colors.heat; const c = h < 0.5 ? L(c0, c1, h * 2) : L(c1, c2, (h - 0.5) * 2); return `rgb(${c[0]},${c[1]},${c[2]})`; }
  // an attempt's marker grows with the hours it has stayed open (effort building up), capped
  const effort = (i) => Math.max(0, ([1, 2].includes(statusAt(i, T)) ? T : rows[i][3]) - appear[i]) / 60;
  const radius = (i) => (attempt[i] && !shelved(i) ? Math.min(10, 2.5 + 0.75 * Math.sqrt(effort(i))) : Math.min(9, 2.3 + 1.05 * Math.sqrt(crit[i])));

  // ---- the camera: k = scale, x/y = offset in canvas px. Positions scale; text, lines and the bands' dots keep their screen size,
  // markers grow a little. At k = 1 the field fills its frame; zoomed in, it may fill the screen but always covers the frame. ----
  const view = { k: 1, x: 0, y: 0 }, ZOOM_MAX = 12;
  const base = () => ({ k: 1, x: geo.fx, y: geo.fy });
  const toScreen = (x, y) => [x * view.k + view.x, y * view.k + view.y];
  const toWorld = (x, y) => [(x - view.x) / view.k, (y - view.y) / view.k];
  const sXY = (u, w) => { const [x, y] = toXY(u, w); return toScreen(x, y); };
  function srect(x, y, w, h) { const [a, b] = toScreen(x, y); ctx.fillRect(a, b, w * view.k, h * view.k); }
  function clampView(v) { const k = Math.min(ZOOM_MAX, Math.max(1, v.k)), { fx, fy, W, H } = geo; return { k, x: Math.min(fx, Math.max(fx + W - W * k, v.x)), y: Math.min(fy, Math.max(fy + H - H * k, v.y)) }; }
  function setView(v, redraw = true) { Object.assign(view, clampView(v)); if (redraw) draw(); }
  const viewAt = (wx, wy, k, sx = geo.fx + geo.W / 2, sy = geo.fy + geo.H / 2) => clampView({ k, x: sx - wx * k, y: sy - wy * k });
  const centreOf = (v) => [(geo.fx + geo.W / 2 - v.x) / v.k, (geo.fy + geo.H / 2 - v.y) / v.k];
  function lerpView(a, b, e) { const k = Math.exp(Math.log(a.k) + (Math.log(b.k) - Math.log(a.k)) * e), [ax, ay] = centreOf(a), [bx, by] = centreOf(b);
    return clampView({ k, x: geo.fx + geo.W / 2 - (ax + (bx - ax) * e) * k, y: geo.fy + geo.H / 2 - (ay + (by - ay) * e) * k }); }
  let camAnim = 0, camSeq = 0;
  // camera moves ease; under prefers-reduced-motion they jump
  function animateView(to, ms = 600) {
    cancelAnimationFrame(camAnim); camSeq++; const from = { ...view }, start = performance.now(); to = clampView(to);
    if (ms <= 0 || reducedMotion()) { setView(to); return Promise.resolve(); }
    return new Promise((done) => { const step = (now) => { const q = Math.min(1, (now - start) / ms);
      setView(lerpView(from, to, ease(q))); if (q < 1) camAnim = requestAnimationFrame(step); else done(); }; camAnim = requestAnimationFrame(step); });
  }
  const lemmaOf = (q) => (typeof q === 'number' ? q : byId ? byId.get(q) : undefined);
  // the part of the frame the story popover leaves free, so a lemma it flies to isn't hidden under it
  function freeRegion() {
    let x0 = geo.fx, y0 = geo.fy, x1 = geo.fx + geo.W, y1 = geo.fy + geo.H;
    if (!storyEl.hidden) { const cr = canvas.getBoundingClientRect(), sb = storyEl.getBoundingClientRect();
      if (narrowUI()) y1 = Math.min(y1, sb.top - cr.top - 6); else if (sb.left - cr.left > x0 + 120) x1 = Math.min(x1, sb.left - cr.left - 10); }
    return { x0, y0, w: Math.max(80, x1 - x0), h: Math.max(80, y1 - y0) };
  }
  // named views of the field, for the clip's shots and the guided examples
  function regionView(name, g = freeRegion()) {
    const c = { eq: [toXY(-0.72, 0.45), 2], eqzone: [toXY(-(1 + Z / 2), 0.5), 2.2], neq: [toXY(0.72, 0.5), 2], neqzone: [toXY(1 + Z / 2, 0.5), 2.2], open: [toXY(0, 0.5), 1.6],
      question: [toXY(ballU, 0.5), 2.6], meta: [[geo.cx + (geo.W - geo.cx) / 2, geo.bt * 0.9], 2.4], shelf: [[geo.W / 2, geo.H - geo.bb], 2.2] }[name];
    return c ? viewAt(c[0][0], c[0][1], c[1], g.x0 + g.w / 2, g.y0 + g.h / 2) : base();
  }
  // where most happened between two record minutes (lemmas appearing or settled), weighted toward the sides: band dots count little
  function busy(m0, m1) {
    const w = { eq: 0, neq: 0, meta: 0, shelf: 0 };
    for (let i = 0; i < N; i++) { const a = appear[i], s = rows[i][3], k = (a >= m0 && a < m1 ? 1 : 0) + (s !== a && s >= m0 && s < m1 ? 1 : 0); if (!k) continue;
      if (bridgeOf[i]) w.meta += 0.03 * k; else if (side[i] === 0 || shelved(i)) w.shelf += 0.03 * k; else if (side[i] < 0) w.eq += (attempt[i] ? 5 : 1) * k; else w.neq += k; }
    return Object.keys(w).filter((k) => w[k] > 0).sort((a, b) => w[b] - w[a]);
  }
  // where a lemma's key event plays out: a refuted attempt's flip (from it, over the question, to what refuted it); otherwise around it
  function eventView(i, region = freeRegion(), pad = 60) {
    const a = killedBy[i], land = a >= 0 && X[a] != null ? [X[a], Y[a]] : toXY(1 + Z / 2, W_[i] ?? 0.5);
    return attempt[i] && rows[i][2] === 3 ? pnpView.fit([i, land, toXY(ballU, 0.5)], region, pad, 2.5) : pnpView.at(i, 2, region);
  }
  window.pnpView = {
    get: () => ({ ...view }), set: (v) => setView(v), lerp: lerpView, region: freeRegion, area: regionView, busy, eventView,
    // the view that puts a lemma (index or id) at the middle of a region (default: what the story popover leaves free)
    at(q, k = 4, region) { const i = lemmaOf(q); if (i == null || X[i] == null) return null; const g = region || freeRegion(); return viewAt(X[i], Y[i], k, g.x0 + g.w / 2, g.y0 + g.h / 2); },
    // the view that fits some lemmas (and world points) inside a region, with a margin
    fit(qs, region, pad = 40, kMax = ZOOM_MAX) {
      const ps = qs.map((q) => (Array.isArray(q) ? q : (lemmaOf(q) != null && X[lemmaOf(q)] != null ? [X[lemmaOf(q)], Y[lemmaOf(q)]] : null))).filter(Boolean); if (!ps.length) return { ...view };
      const g = region || freeRegion(), xs = ps.map((p) => p[0]), ys = ps.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      const k = Math.min(kMax, (g.w - 2 * pad) / Math.max(1, x1 - x0), (g.h - 2 * pad) / Math.max(1, y1 - y0));
      return viewAt((x0 + x1) / 2, (y0 + y1) / 2, k, g.x0 + g.w / 2, g.y0 + g.h / 2);
    },
    focus(q, k = 4, ms = 700) { const v = this.at(q, k); return v ? animateView(v, ms) : Promise.resolve(); },
    reset(ms = 500) { return animateView(base(), ms); },
    story(q) { const i = lemmaOf(q); if (i == null || i < 0) closeStory(); else openStory(i); },
    screenOf(q) { const i = lemmaOf(q); return i == null || X[i] == null ? null : toScreen(X[i], Y[i]); },
    reach: () => R,
    gut: (t) => gutAt(t == null ? T : t), gutFirst: () => D.gut?.votes?.[0]?.[0] ?? null,   // the agents' gut vote (the clip and checks read it)
    state: () => ({ T, maxMin, playing, run: !!run, sel }),
    pick: (x, y, r = PICK_RADIUS_PX) => (grid || geo ? nearest(x, y, r) : -1),   // the lemma under a screen point, or -1
  };

  // ---- drawing ----
  function tokens() { const cs = getComputedStyle(document.documentElement), g = (k) => cs.getPropertyValue(k).trim(), hex = (h) => [0, 2, 4].map((k) => parseInt(h.replace('#', '').slice(k, k + 2), 16));
    return { field: g('--field'), stands: g('--stands'), cond: g('--cond'), shelf: g('--shelf'), line: g('--line'), goal: g('--goal'), zeq: g('--zone-eq'), zneq: g('--zone-neq'), zt: g('--zone-text'), edge: g('--edge'), rope: g('--rope'), eq: g('--eq'), neq: g('--neq'), nl: g('--neutral-laser'), fg: g('--fg'), muted: g('--muted'), card: g('--card'), deadC: g('--dead'), deadM: g('--dead-mark'), amber: g('--amber'), heat: [hex(g('--cold')), hex(g('--warm')), hex(g('--hot'))] }; }
  const label = (txt, x, y, font, color, align = 'center', base = 'middle') => { ctx.font = font; ctx.textAlign = align; ctx.textBaseline = base; ctx.lineJoin = 'round'; ctx.lineWidth = 4; ctx.strokeStyle = colors.field; ctx.strokeText(txt, x, y); ctx.fillStyle = color; ctx.fillText(txt, x, y); };
  function rectUW(u0, u1, w0, w1, fill) { const [a, b] = sXY(u0, w0), [c, d] = sXY(u1, w1); ctx.fillStyle = fill; ctx.fillRect(Math.min(a, c), Math.min(b, d), Math.abs(c - a), Math.abs(d - b)); }
  function lineUW(u0, w0, u1, w1) { const [a, b] = sXY(u0, w0), [c, d] = sXY(u1, w1); ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke(); }
  function node(i, x, y, r) {
    const st = statusAt(i, T); if (st < 0) return; const c = colors;
    // refuted: a faint × where it last stood (a little stronger on the = side, where the failed attempts are the story)
    if (st === 3 || st === 4) { ctx.globalAlpha = side[i] < 0 ? 0.7 : 0.38; ctx.strokeStyle = c.deadM; ctx.lineWidth = side[i] < 0 ? 1.6 : 1.2; const a = Math.max(2.5, r * 0.7); ctx.beginPath(); ctx.moveTo(x - a, y - a); ctx.lineTo(x + a, y + a); ctx.moveTo(x + a, y - a); ctx.lineTo(x - a, y + a); ctx.stroke(); ctx.globalAlpha = 1; return; }
    if (st === 5) { ctx.strokeStyle = c.deadM; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x + r, y); ctx.stroke(); return; }
    const colr = faded[i] ? c.deadC : heatColor(heat(i));
    if (st === 0) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = colr; ctx.fill(); }
    else if (attempt[i]) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = c.zeq; ctx.fill(); ctx.strokeStyle = c.eq; ctx.lineWidth = 1.8; ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, Math.max(1.5, r * 0.3), 0, 7); ctx.fillStyle = colr; ctx.fill(); }
    else { ctx.beginPath(); ctx.arc(x, y, Math.max(1.8, r - 0.5), 0, 7); ctx.fillStyle = c.field; ctx.fill(); ctx.strokeStyle = colr; ctx.lineWidth = 1.6; ctx.stroke(); if (st === 2) { ctx.beginPath(); ctx.arc(x, y, r * 0.4, 0, 7); ctx.fillStyle = colr; ctx.fill(); } }
    if (rows[i][7] >= 2) { ctx.beginPath(); ctx.arc(x, y, r + 3.5, 0, 7); ctx.setLineDash([2, 2]); ctx.strokeStyle = colr; ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([]); }
  }
  function laser(x1, y1, x2, y2, colr, k, thin) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.strokeStyle = colr;
    if (!thin) { ctx.globalAlpha = 0.18 * k; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
    ctx.globalAlpha = (thin ? 0.4 : 0.9) * k; ctx.lineWidth = thin ? 1 : 1.6; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    if (!thin) { ctx.fillStyle = colr; ctx.globalAlpha = 0.5 * k; ctx.beginPath(); ctx.arc(x2, y2, 3 + 6 * (1 - k), 0, 7); ctx.fill(); }
    ctx.restore();
  }
  // where a refutation comes from: the lemma that refuted it, or (a counterexample) the field's top edge over it
  const src = (at) => (at.a >= 0 && X[at.a] != null ? [X[at.a], Y[at.a]] : [X[at.v], geo.y0 + 5]);
  // a label on a dark backing, for text over the bands' dots
  function plate(txt, x, y, size, color, align) {
    ctx.font = `600 ${size}px "IBM Plex Mono", ui-monospace, monospace`; const w = ctx.measureText(txt).width;
    if (align === 'center') { x = Math.max(w / 2 + 6, Math.min(geo.CW - w / 2 - 6, x)); }   // a centred plate stays on the canvas
    const x0 = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x;
    ctx.globalAlpha = 0.86; ctx.fillStyle = colors.stands; ctx.fillRect(x0 - 4, y - size * 0.75, w + 8, size * 1.5); ctx.globalAlpha = 1;
    ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(txt, x, y);
  }
  // the flip: a refuted attempt toward P = NP arcs from where it stood, over the question, to the lemma that refuted it in Proved ≠
  function flip(at, later) {
    const i = at.v, dt = T - at.t; if (dt < 0 || dt > FLIP_END || T >= maxMin || X[i] == null) return;
    const c = colors, p = Math.min(1, dt / FLIP_GO), k = dt < FLIP_GO ? 1 : 1 - (dt - FLIP_GO) / (FLIP_END - FLIP_GO);
    const x0 = X[i], y0 = Y[i], [x2, y2] = at.a >= 0 && X[at.a] != null ? [X[at.a], Y[at.a]] : toXY(1 + Z / 2, W_[i] ?? 0.5);
    const [qx, qy] = toXY(ballU, 0.5), ay = Math.max(geo.y0 + 18, qy - (geo.y1 - geo.y0) * 0.34), x1 = 2 * qx - (x0 + x2) / 2, y1 = 2 * ay - (y0 + y2) / 2;
    const [s0, t0s] = toScreen(x0, y0), [s1, t1s] = toScreen(x1, y1), [s2, t2s] = toScreen(x2, y2);
    const pt = (t) => [(1 - t) * (1 - t) * s0 + 2 * (1 - t) * t * s1 + t * t * s2, (1 - t) * (1 - t) * t0s + 2 * (1 - t) * t * t1s + t * t * t2s];
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.strokeStyle = c.neq;
    for (const [w, a] of [[8, 0.2], [2.2, 0.95]]) { ctx.globalAlpha = a * k; ctx.lineWidth = w; ctx.beginPath(); for (let s = 0; s <= 48; s++) { const [x, y] = pt((s / 48) * p); if (s) ctx.lineTo(x, y); else ctx.moveTo(x, y); } ctx.stroke(); }
    const [hx, hy] = pt(p); ctx.globalAlpha = k; ctx.fillStyle = c.neq; ctx.beginPath(); ctx.arc(hx, hy, 3.5 + 3 * (1 - p), 0, 7); ctx.fill(); ctx.restore();
    const [lx, ly] = pt(0.5); later.push([rows[i][0] === pk.p_eq_np_search ? 'candidate refuted' : 'refuted: the bound holds', lx, ly - 10, c.neq, k]);
  }
  function draw() {
    if (!geo) return; colors = tokens(); const c = colors, { W, H, CW, CH, portrait, small } = geo;
    ctx.clearRect(0, 0, CW, CH); ctx.fillStyle = c.stands; ctx.fillRect(0, 0, CW, CH);
    // the camera: screen positions of everything placed, markers a little larger as you zoom in
    const SX = [], SY = [], vk = view.k, rz = Math.min(2, Math.pow(vk, 0.35)), dz = 1.8 * Math.min(2.5, Math.sqrt(vk));
    for (let i = 0; i < N; i++) if (X[i] != null) { SX[i] = X[i] * vk + view.x; SY[i] = Y[i] * vk + view.y; }
    // the bands: meta-complexity (conditional on its bridge) above the P ≠ NP half, the library shelf below the field
    ctx.fillStyle = c.cond; srect(geo.cx, 0, W - geo.cx, geo.bt); ctx.fillStyle = c.shelf; srect(0, H - geo.bb, W, geo.bb);
    // field, proved zones, lines
    rectUW(-1, 1, 0, 1, c.field); rectUW(-(1 + Z), -1, 0, 1, c.zeq); rectUW(1, 1 + Z, 0, 1, c.zneq);
    ctx.strokeStyle = c.line; ctx.lineWidth = 1; for (const u of [-0.75, -0.5, -0.25, 0.25, 0.5, 0.75]) lineUW(u, 0, u, 1);
    ctx.strokeStyle = c.goal; ctx.lineWidth = 2; lineUW(-1, 0, -1, 1); lineUW(1, 0, 1, 1); ctx.setLineDash([5, 5]); lineUW(0, 0, 0, 1); ctx.setLineDash([]);
    for (const s of [-1, 1]) for (const cl of cols[String(s)].slice(1)) { ctx.strokeStyle = c.line; ctx.setLineDash([2, 5]); lineUW(s * 0.02, cl.w0, s * (1 + Z), cl.w0); ctx.setLineDash([]); }
    // zone lettering
    const zl = (s, txt) => { const [x, y] = sXY(s * (1 + Z / 2), 0.5); ctx.save(); ctx.translate(x, y); ctx.rotate(s * Math.PI / 2); ctx.fillStyle = c.zt; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `800 ${Math.round(geo.half * Z * 0.4)}px "Big Shoulders Display", "Arial Narrow", sans-serif`; ctx.fillText(txt, 0, 0); ctx.restore(); };
    zl(-1, 'P = NP'); zl(1, 'P ≠ NP');
    if (!eqProved) { const [x, y] = sXY(-0.6, 0.4), f = `700 ${small ? 13 : 18}px "Big Shoulders Display", "Arial Narrow", sans-serif`;
      if (small) { label('Nothing proved', x, y - 8, f, c.muted); label('supports P = NP', x, y + 8, f, c.muted); } else label('Nothing proved supports P = NP', x, y, f, c.muted); }
    // open conjectures: farther from the middle = likelier true
    for (const s of [-1, 1]) { const [x, y] = sXY(s * 0.6, 0.975); label(s < 0 ? '← likelier true' : 'likelier true →', x, y, '500 9.5px "IBM Plex Mono", ui-monospace, monospace', c.muted, 'center'); }
    for (const s of [-1, 1]) for (const cl of cols[String(s)]) { const [x, y] = sXY(s * 0.975, cl.w0 + 0.012); label(cl.name, x, y, `600 ${small ? 9.5 : 10.5}px "Inter", system-ui, sans-serif`, c.muted, s > 0 ? 'right' : 'left', 'top'); }
    // dependency chains: one per column, from the question back to the far end of its Proved zone, where the foundations stand
    { const [kx, ky] = sXY(ballU, 0.5); ctx.strokeStyle = c.rope; ctx.lineWidth = small ? 2 : 2.6; ctx.setLineDash([8, 3]);
      for (const s of [-1, 1]) for (const cl of cols[String(s)]) { const wm = (cl.w0 + cl.w1) / 2, [ax, ay] = sXY(s * 0.06, wm), [ex, ey] = sXY(s * (1 + Z * 0.97), wm); ctx.beginPath(); ctx.moveTo(kx, ky); ctx.lineTo(ax, ay); ctx.lineTo(ex, ey); ctx.stroke(); }
      ctx.setLineDash([]); }
    // links
    ctx.strokeStyle = c.edge; ctx.lineWidth = 1; ctx.setLineDash([3, 3]); ctx.beginPath(); for (const [s, d] of planLinks) if (visible[s] && visible[d]) { ctx.moveTo(SX[s], SY[s]); ctx.lineTo(SX[d], SY[d]); } ctx.stroke(); ctx.setLineDash([]);
    ctx.lineWidth = 1.1; ctx.beginPath(); for (const [a, b] of D.edges) if (visible[a] && visible[b] && side[a] !== 0 && side[b] !== 0 && !shelved(a) && !shelved(b) && statusAt(a, T) !== 5) { ctx.moveTo(SX[a], SY[a]); ctx.lineTo(SX[b], SY[b]); } ctx.stroke();
    // the bands' lemmas: faint dots, refuted ones dimmer still (no × there: over 12,000 of them in meta-complexity alone)
    for (let i = 0; i < N; i++) {
      if (!visible[i] || (side[i] !== 0 && !shelved(i))) continue; const st = statusAt(i, T), b = !!bridgeOf[i];
      if (dead(st)) { ctx.fillStyle = c.deadC; ctx.globalAlpha = b ? 0.3 : 0.45; } else { ctx.fillStyle = heatColor(heat(i)); ctx.globalAlpha = (st === 0 ? 0.62 : 0.42) * (b ? 0.8 : 1); }
      ctx.fillRect(SX[i] - dz / 2, SY[i] - dz / 2, dz, dz);
    }
    ctx.globalAlpha = 1;
    { const f = small ? 8.5 : 10, zw = toXY(1 + Z / 2, 0)[0], b = BRIDGES[0], S = (x, y) => toScreen(x, y);
      plate(small ? 'CONDITIONAL · META' : 'CONDITIONAL · META-COMPLEXITY', ...S(geo.cx + 6 / vk, geo.bt * 0.3), f, c.neq, 'left');
      plate(small ? `counts only if ${b.lemma} holds` : `counts only if ${b.lemma}’s condition holds`, ...S(zw - 6 / vk, geo.bt * 0.72), f, c.fg, 'right');
      const [lx, ly0] = S(zw, geo.bt * 0.45), [, ly1] = S(zw, geo.y0 + 14);
      ctx.strokeStyle = c.neq; ctx.globalAlpha = 0.8; ctx.lineWidth = 1.3; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(lx, ly0); ctx.lineTo(lx, ly1); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
      plate(small ? 'LIBRARY: NOT YET USED' : 'LIBRARY: NOT YET USED BY EITHER SIDE', ...S(6 / vk, H - geo.bb / 2), f, c.muted, 'left'); }
    // refutations standing over what they refuted
    for (let i = 0; i < N; i++) if (sniper[i] && visible[i]) { const x = SX[i], y = SY[i], r = 4; ctx.globalAlpha = 0.8; ctx.fillStyle = heatColor(heat(i)); ctx.beginPath(); ctx.moveTo(x - r, y - r); ctx.lineTo(x, y + r); ctx.lineTo(x + r, y - r); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1; }
    // the question, and the lines from each program's target
    const [bx, by] = sXY(ballU, 0.5), later = [];
    for (const id of ['p_eq_np_search', 'gct', 'proof_complexity', 'circuit_lower_bounds']) {
      const p = P[pk[id]], i = byId.get(p.target); if (i == null || !visible[i]) continue;
      const proves = id === 'p_eq_np_search', colr = side[i] < 0 ? c.eq : c.neq, chk = statusAt(i, T) === 0;
      ctx.strokeStyle = colr; ctx.globalAlpha = proves || chk ? 0.9 : 0.6; ctx.lineWidth = proves ? 1.8 : 1.2; ctx.setLineDash(proves ? [] : [5, 4]);
      ctx.beginPath(); ctx.moveTo(SX[i], SY[i]); ctx.lineTo(bx, by); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
      // what the line is missing, two-thirds of the way out; beyond the target when the target sits close to the question
      const dq = Math.hypot(SX[i] - bx, SY[i] - by) || 1, near = !proves && dq < 110;
      const mx = proves ? SX[i] : near ? SX[i] + ((SX[i] - bx) / dq) * 40 : bx + (SX[i] - bx) * 0.68, my = proves ? SY[i] + 13 : near ? SY[i] + ((SY[i] - by) / dq) * 40 : by + (SY[i] - by) * 0.68;
      label(proves ? '≡ P = NP' : (geo.small ? GAPSHORT : GAPTXT)[id], mx, my, `600 ${geo.small ? 9 : 10.5}px "Inter", system-ui, sans-serif`, colr, 'center');
    }
    // the sides: biggest first so small ones stay visible
    const idx = []; for (let i = 0; i < N; i++) if (side[i] !== 0 && !sniper[i] && visible[i] && !shelved(i)) idx.push(i);
    idx.sort((a, b) => radius(b) - radius(a)); for (const i of idx) node(i, SX[i], SY[i], radius(i) * rz);
    // the Proved zones' labels, over their lemmas on a plate: what is in the zone (proved lemmas) and what they do (support
    // that side; none of them proves it). Two lines, or three in a narrow zone.
    const zSmall = small, zs = zSmall ? 8.5 : 10, zlab = (s, lines, colr) => { const [x, y] = sXY(s * (1 + Z / 2), 0.975);
      lines.forEach((t, k) => plate(t, x, y - zs * 0.75 - (lines.length - 1 - k) * zs * 1.5, zs, colr, 'center')); };
    zlab(-1, zSmall ? ['PROVED', 'SUPPORTS', 'P = NP'] : ['PROVED', 'SUPPORTS P = NP'], c.eq);
    zlab(1, zSmall ? ['PROVED', 'SUPPORTS', 'P ≠ NP'] : ['PROVED', 'SUPPORTS P ≠ NP'], c.neq);
    for (const i of idx) if (rows[i][7] === 3) label('target', SX[i] + radius(i) * rz + 5, SY[i] - (portrait ? 9 : 0), '600 10px "Inter", system-ui, sans-serif', c.fg, 'left');
    // walls: each ≠ plan's hard link, where it has stalled: a bar across its way to the question (dashed once proved)
    for (const i of walls) {
      if (!visible[i] || SX[i] == null) continue; const proved = statusAt(i, T) === 0, dx = bx - SX[i], dy = by - SY[i], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
      const r0 = (side[i] === 0 || shelved(i) ? 2 : radius(i) * rz) + 6, wx = SX[i] + ux * r0, wy = SY[i] + uy * r0, h = 8;
      ctx.strokeStyle = c.neq; ctx.globalAlpha = proved ? 0.45 : 0.95; ctx.lineWidth = 3; ctx.lineCap = 'butt'; ctx.setLineDash(proved ? [2, 3] : []);
      ctx.beginPath(); ctx.moveTo(wx - uy * h, wy + ux * h); ctx.lineTo(wx + uy * h, wy - ux * h); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
      later.push([proved ? 'wall passed' : 'wall', wx + ux * 16, wy + uy * 16, c.neq, 1]);
    }
    // refutations in progress: a refuted attempt flips to P ≠ NP; any other refuted lemma on a side gets a brief line from what refuted it; in the bands, a ring
    if (T < maxMin) for (const at of attacks) {
      if (attempt[at.v]) { flip(at, later); continue; }
      const dt = T - at.t, lim = side[at.v] === 0 ? GREY_FLASH : LASER; if (dt < 0 || dt > lim || SX[at.v] == null) continue; const k = 1 - dt / lim;
      if (side[at.v] === 0) { ctx.globalAlpha = (bridgeOf[at.v] ? 0.45 : 0.6) * k; ctx.strokeStyle = c.nl; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(SX[at.v], SY[at.v], 2 + 5 * (1 - k), 0, 7); ctx.stroke(); ctx.globalAlpha = 1; continue; }
      const [sx, sy] = toScreen(...src(at)); laser(sx, sy, SX[at.v], SY[at.v], c.nl, k, false);
    }
    for (const [txt, x, y, colr, k] of later) { ctx.globalAlpha = k; label(txt, x, y, `600 ${geo.small ? 9.5 : 11}px "Inter", system-ui, sans-serif`, colr, 'center'); ctx.globalAlpha = 1; }
    // the question: P vs NP, leaning toward the side whose plans have climbed further
    ctx.font = '800 15px "Big Shoulders Display", "Arial Narrow", sans-serif'; const kw = ctx.measureText('P ?= NP').width + 18;
    ctx.fillStyle = c.card; ctx.strokeStyle = c.fg; ctx.lineWidth = 1.6; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(bx - kw / 2, by - 12, kw, 24, 12); else ctx.rect(bx - kw / 2, by - 12, kw, 24); ctx.fill(); ctx.stroke();
    ctx.fillStyle = c.fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('P ?= NP', bx, by + 1);
    if (!geo.small) label('the question', bx, by + 23, '600 11px "Inter", system-ui, sans-serif', c.muted, 'center');
    // why it leans: the reach of the ≠ plans, the = side's open attempts (not odds)
    if (R) { const f = small ? 8.5 : 10, y = by + (small ? 22 : 40);
      plate(small ? `≠ ${R.rungs}/${R.rungsAll} rungs · ${R.walls}/${R.wallsAll} walls · ${R.targets}/${R.targetsAll} targets` : `≠ plans: ${R.rungs} of ${R.rungsAll} rungs · ${R.walls} of ${R.wallsAll} walls · ${R.targets} of ${R.targetsAll} targets`, bx, y, f, c.neq, 'center');
      plate(R.open ? `= ${R.open === 1 ? 'one attempt' : `${R.open} attempts`} open${R.longest >= 1 ? ` · ${Math.round(R.longest)} h` : ''}` : '= no attempt open', bx, y + f * 1.6, f, c.eq, 'center');
      const why = R.by === 'gut' ? (small ? 'placed by the agents’ gut vote, not by proof' : 'placed by the agents’ gut vote, not by proof; it reaches a side only with a proof')
        : small ? '' : 'leans by plans climbed, not odds';
      if (why) plate(why, bx, y + f * 3.2, f, c.muted, 'center'); }
    // look here: the lemma whose story is open (amber), and the one under the mouse
    for (const [i, w, colr] of [[sel, 2.4, c.amber], [hov, 1.5, c.fg]]) { if (i < 0 || !visible[i] || SX[i] == null) continue; const r = (side[i] === 0 && !sniper[i] ? 2 : radius(i) * rz) + 5;
      ctx.beginPath(); ctx.arc(SX[i], SY[i], r + 1.5, 0, 7); ctx.lineWidth = w + 2.5; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.stroke(); ctx.beginPath(); ctx.arc(SX[i], SY[i], r, 0, 7); ctx.lineWidth = w; ctx.strokeStyle = colr; ctx.stroke(); }
  }

  // the tallies, as drawn: proved on each side, open conjectures on the field, proved lemmas on the library shelf and in the conditional band; refuted, all
  function counts() {
    const c = { eq: 0, open: 0, lib: 0, cond: 0, neq: 0, ref: 0 };
    for (let i = 0; i < N; i++) { if (!visible[i]) continue; const st = statusAt(i, T);
      if (st === 3 || st === 4) c.ref++;
      if (sniper[i]) continue;
      if (side[i] === 0 || shelved(i)) { if (st === 0) { if (bridgeOf[i]) c.cond++; else c.lib++; } }
      else if (st === 0) { if (side[i] < 0) c.eq++; else c.neq++; }
      else if (st === 1 || st === 2) c.open++; }
    return c;
  }

  // ---- the HUD, the score, people, odds, about ----
  const dayOf = (m) => fmtPT(t0 + m * 60000, { month: 'short', day: 'numeric' });
  function dayRange(a, b) { const A = dayOf(a), B = dayOf(b); if (A === B) return A; const [ma, da] = A.split(' '), [mb, db] = B.split(' '); return ma === mb ? `${ma} ${da}–${db}` : `${A} – ${B}`; }
  function scoreboard() {
    const td = { '-1': 0, '1': 0 }, fd = { '-1': 0, '1': 0 };
    for (const id of ['p_eq_np_search', 'gct', 'proof_complexity', 'circuit_lower_bounds']) { const i = byId.get(P[pk[id]].target); if (i != null && statusAt(i, T) === 0) td[side[i]]++; }
    for (const s of ['-1', '1']) for (const i of chainSets[s]) if (statusAt(i, T) === 0 && side[i] === Number(s)) fd[s]++;
    const set = (sel, v) => { const e = $(sel); if (e) e.textContent = v; };
    set('#ptsEq', td['-1']); set('#ptsNeq', td['1']); set('#fdEq', fd['-1']); set('#fdNeq', fd['1']);
    set('#hTdEq', td['-1']); set('#hTdNeq', td['1']); set('#hFdEq', fd['-1']); set('#hFdNeq', fd['1']);
    const c = counts(), clock = `${whenPT(t0 + T * 60000)} PT`;
    set('#nEq', n(c.eq)); set('#nOpen', n(c.open)); set('#nNeq', n(c.neq)); set('#nRef', n(c.ref)); set('#nLib', n(c.lib)); set('#nCond', n(c.cond));
    set('#clk', clock);
    set('#per', T >= maxMin ? `hour ${Math.round(maxMin / 60)} · the snapshot · OpenGoat record` : `hour ${Math.floor(T / 60)} of ${Math.round(maxMin / 60)} · snapshot ${dayOf(maxMin)}`);
    scrub.value = String(Math.round(T)); scrub.setAttribute('aria-valuetext', clock);
    const on = stops.reduce((b, s, k) => (Math.abs(s - T) < Math.abs(stops[b] - T) ? k : b), 0);
    document.querySelectorAll('.tick').forEach((t) => t.classList.toggle('on', +t.dataset.k === on && Math.abs(stops[on] - T) < 720));
    gutRows();
    if ($('#oddsMenu')?.open) market();
    if ($('#aboutMenu')?.open) { reachRows(); gutText(); }
    canvas.setAttribute('aria-label', `The evidence on P vs NP at ${clock}, hour ${Math.floor(T / 60)}: proved lemmas supporting P = NP ${n(c.eq)}, supporting P ≠ NP ${n(c.neq)}, ${n(c.open)} open conjectures, ${n(c.ref)} refuted. Program targets proved: P = NP ${td['-1']}, P ≠ NP ${td['1']}; rungs checked ${fd['-1']} and ${fd['1']}. ${R?.gut ? ` Agents' gut vote: ${pct(R.gut.median)} chance that P = NP (median of ${R.gut.n}).` : ''} The question leans ${R && ballU > 0.02 ? 'toward P ≠ NP' : R && ballU < -0.02 ? 'toward P = NP' : 'toward neither side'}${R?.by === 'gut' ? ', placed by the gut vote' : ''}.${sel >= 0 ? ` Open story: ${idOf(sel)}.` : ''}`);
  }
  function benches() {
    for (const [s, fid, pid] of [['-1', '#coachesEq', '#playersEq'], ['1', '#coachesNeq', '#playersNeq']]) {
      const box = $(fid); for (const co of COACHES[s]) box.append(el('span', { class: 'face', title: co.name }, el('span', { text: co.ini })));
      const ul = $(pid), list = D.players?.[s] || [];
      if (!list.length) ul.append(el('li', { class: 'none', text: 'No contributors yet.' }));
      for (const p of list.slice(0, 4)) ul.append(el('li', {}, el('span', { class: 'who' }, ...(p.kind === 'fleet' ? [p.name, el('small', { text: 'fleet' })] : ['An outside prover'])), el('span', { class: 'stat', text: n(p.checked) })));
      if (s === '-1' && list.length) ul.append(el('li', { class: 'none', text: 'None of its proved lemmas supports P = NP.' }));
    }
  }
  function experts() {
    const ul = $('#experts');
    for (const s of ['-1', '1']) for (const co of COACHES[s]) ul.append(el('li', { class: s === '-1' ? 'eq' : 'neq' },
      el('span', { class: 'face', 'aria-hidden': 'true' }, el('span', { text: co.ini })), el('b', {}, co.name, el('small', { text: s === '-1' ? 'P = NP' : 'P ≠ NP' })),
      co.quote ? el('q', { text: `${co.lead ? co.lead + ' ' : ''}${co.quote}` }) : el('span', { class: 'note', text: co.note }),
      el('span', { class: 'src' }, el('a', { href: co.url, target: '_blank', rel: 'noopener noreferrer', text: co.src }))));
  }
  function legend() {
    const box = $('#legend'); const item = (sw, t) => box.append(el('span', {}, sw, t));
    item(el('i', { class: 'heat' }), 'activity: quiet to just touched (an attempt running counts)'); item(el('i', { style: 'background:var(--warm)' }), 'proved (in a Proved zone)'); item(el('i', { style: 'border:1.6px solid var(--warm);background:transparent' }), 'open conjecture');
    item(el('i', { style: 'border:1.8px solid var(--eq);background:var(--zone-eq)' }), 'attempt toward P = NP (grows while open)'); item(el('i', { class: 'x', text: '×' }), 'refuted'); item(el('i', { style: 'background:var(--dead)' }), 'unused: all that rested on it was refuted');
    item(el('i', { style: 'background:var(--neq);height:3px;border-radius:2px;width:16px' }), 'refuted attempt flips to P ≠ NP'); item(el('i', { style: 'background:var(--neutral-laser);height:3px;border-radius:2px;width:16px' }), 'refutation of a lemma on a side');
    item(el('i', { class: 'wall' }), "wall: a ≠ plan's hard link, where it has stalled"); item(el('i', { class: 'ring' }), 'look here: the lemma whose story is open');
    item(el('i', { class: 'band', style: 'background:var(--cond);border:1px dashed var(--neq)' }), 'meta-complexity: conditional on its bridge'); item(el('i', { class: 'band', style: 'background:var(--shelf);border:1px solid var(--rule)' }), 'library: not yet used by either side');
  }
  function bridgeRows() {
    const tb = $('#bridgeRows'); if (!tb) return;
    for (const b of BRIDGES) { const p = P[pk[b.program]]; let k = 0; for (let i = 0; i < N; i++) if (bridgeOf[i] === b) k++;
      tb.append(el('tr', {}, el('td', { text: p ? p.title : b.program }), el('td', { text: b.side < 0 ? 'P = NP' : 'P ≠ NP' }),
        el('td', {}, el('a', { href: `https://opengoat.com/lemma#${b.lemma}`, target: '_blank', rel: 'noopener noreferrer', text: b.lemma })), el('td', { text: `${b.cond} · ${n(k)} lemmas wait on it` }))); }
  }
  function aboutText() {
    const pct = (x) => `${Math.round(x * 100)}%`;
    $('#reachHow').textContent = `Each plan's reach runs from 0 to 1: ${REACH.rungs} × the share of its chain's rungs checked, +${REACH.wall} when its hard link (the wall) is proved, +${REACH.target} for its target, and +${REACH.gap} for a checked lemma that turns its target into the answer (none in the record yet). A side's reach is its best plan's; meta-complexity counts at ${REACH.conditional} weight, since it counts only if ${BRIDGES[0].lemma}'s condition holds. The P = NP side's reach comes only from open attempts toward P = NP: each tugs up to ${REACH.tug} as it stays open (1 − e^(−hours/${REACH.tugHours})), ${REACH.tugCap} at most together, and lets go when refuted, in time with the flip; the P = NP search's own chain rungs are lower bounds that refuted its candidates, so they count for neither. A refuted ≠ rung or wall slips the lean back ${REACH.slip}, recovering over ${REACH.slipHours} hours. The question sits ${REACH.lean} × (reach ≠ − reach =) of the way to a Proved zone, and enters one only at reach 1: a proof that settles P vs NP.`;
    $('#oddsHow').textContent = `Our odds that P = NP (Odds) are a toy with invented weights: each proved lemma pulls toward its side by its plan role (target ${PULL.target}, hard link ${PULL.hard}, rung ${PULL.chain}, helper ${PULL.helper}), each proved step refuting a candidate and each refuted candidate pulls toward P ≠ NP (${PULL.kill} and ${PULL.candidate}), and the odds are 1 / (1 + e^(0.01 × pull)). Our guess at how likely an open conjecture is true, which places it on the field, starts at 50%: +20 points for a planned rung, −10 for a hard link, +15 if cited, −8 for each failed attempt (up to four), −10 with corrections, ±5 of jitter, kept between 6% and 94%; candidate algorithms start at 30%, and the P = NP search's target sits at the 2019 poll's ${pct(D.poll ? D.poll.eq / D.poll.respondents : 0.12)}.`;
    reachRows();
  }
  // the agents' gut vote at T: the HUD line, the scorecard's middle (the clip's strip shows it) and People
  function gutRows() {
    const g = R?.gut, V = D.gut?.votes, none = !V?.length ? 'no votes in the record' : T < V[0][0] ? `voting starts ${dayOf(V[0][0])}` : 'no vote in the last 24 hours';
    const val = g ? pct(g.median) : '–', of = g ? `median of ${n(g.n)}${g.held != null ? `, last votes ${dayOf(g.held)}` : ''}` : none;
    $('#hudGut').replaceChildren("Agents' gut vote · chance P = NP: ", el('b', { text: val }), ` (${of})`);
    $('#scoreGut').replaceChildren(el('span', { class: 'gl', text: "Agents' gut vote" }), el('b', { text: g ? `P = NP ${val}` : '–' }), el('span', { class: 'gn', text: of }));
    $('#peopleGut').replaceChildren("Agents' gut vote · chance P = NP: ", el('b', { text: val }), ` (${g ? `${of} votes` : of}). A gut vote, not a result: see About.`);
  }
  function gutText() {
    const V = D.gut?.votes, box = $('#gutHow'); if (!box) return;
    if (!V?.length) { box.textContent = 'No gut votes in this record yet.'; return; }
    const advVote = (role) => { let v = null; for (const [m, p_, s_] of V) if (s_ != null && D.gut.roles?.[String(s_)] === role) v = p_; return v; };
    const g = R?.gut, at = `${whenPT(t0 + T * 60000)} PT`;
    box.textContent = `From ${whenPT(t0 + V[0][0] * 60000)} PT, OpenGoat (then pequalnp.com) asks its agents for a gut estimate, about once an hour: each vote is the voter's percent chance that P = NP, with a reason. At each moment this page takes every named seat's latest vote and every anonymous vote from the last ${GUT.hours} hours, leaves out withheld votes, and shows the median and the count. Anonymous votes count one each, so an anonymous agent that votes every hour counts more than once. Two seats argue fixed sides on purpose (the P = NP strategy seat votes ${advVote(GUT.advocates[0]) ?? '–'}, the P ≠ NP strategy seat ${advVote(GUT.advocates[1]) ?? '–'})${g ? `; at ${at} the median is ${pct(g.withAdv)} of ${g.nAll} votes with them and ${g.withoutAdv == null ? '–' : pct(g.withoutAdv)} of ${g.nPlain} without, so they ${GUT.dropAdvocates ? 'are left out' : 'stay in'}` : ''}. OpenGoat says of its fleet's beliefs: “Nothing on this page is a result.” Neither is this: it is a gut vote, not a result. The question sits by it, (50 − median)/50 × ${REACH.lean} of the way toward the P ≠ NP zone (toward P = NP when the median is over 50), and reaches a side only with a proof.`;
  }
  function reachRows() {
    const tb = $('#reachRows'); if (!tb || !R) return; tb.replaceChildren();
    for (const q of R.plans) tb.append(el('tr', {}, el('td', { text: `${q.title}${q.weight < 1 ? ` (×${q.weight})` : ''}` }), el('td', { class: 'num', text: `${q.done}/${q.all}` }),
      el('td', { text: q.hasWall ? (q.wall ? 'proved' : q.wallRef ? 'refuted' : 'open') : '–' }), el('td', { text: q.hasTarget ? (q.target ? 'proved' : q.targetRef ? 'refuted' : 'open') : '–' }), el('td', { class: 'num', text: (q.reach * q.weight).toFixed(2) })));
    $('#reachEq').textContent = `At ${whenPT(t0 + T * 60000)} PT: reach ≠ ${R.neq.toFixed(2)}, reach = ${R.eq.toFixed(2)} (${R.open ? `${R.open === 1 ? 'one attempt' : `${R.open} attempts`} toward P = NP open, the longest ${Math.round(R.longest)} hours` : 'no attempt toward P = NP open'}${R.slip > 0.005 ? `; slipped back ${R.slip.toFixed(2)}` : ''}).`;
  }
  // toy odds: the same invented weights as the earlier pages, stated in About; a line like a prediction market
  let ev = [], cum = [], gutPath = '';
  function initMarket() {
    for (let i = 0; i < N; i++) { const r = rows[i]; if (sniper[i] || (attempt[i] && r[2] === 0)) continue; let w = 0; const byRole = r[7] === 3 ? PULL.target : r[7] === 2 ? PULL.hard : r[7] === 1 || deps[i].length ? PULL.chain : PULL.helper;
      if (r[2] === 0 && side[i] !== 0) w = attackChain[i] ? PULL.kill : side[i] * byRole; else if ((r[2] === 3 || r[2] === 4) && side[i] === -1 && /^candidate/i.test(D.titles[idOf(i)] || '')) w = PULL.candidate;
      if (w) ev.push([r[3], w]); }
    ev.sort((a, b) => a[0] - b[0]); let s = 0; cum = ev.map((e) => (s += e[1]));
    $('#sparkFrom').textContent = fmtPT(t0, { month: 'short', day: 'numeric' });
    const ml = $('#mleg');
    ml.append(el('li', {}, el('i', { style: 'background:var(--eq)' }), el('span', { class: 'q' }, 'Ours: toy odds that P = NP', el('small', { text: 'invented weights (About)' })), el('b', { id: 'oddsLeg', text: '' })));
    const series = [...(D.markets?.series || [])].sort((a, b) => (a.kind === 'truth' ? 0 : 1) - (b.kind === 'truth' ? 0 : 1));
    series.forEach((m, k) => {
      if (m.kind !== 'truth' && (k === 0 || series[k - 1].kind === 'truth')) ml.append(el('li', { class: 'sub' }, el('span', {}), el('span', { class: 'q' }, el('small', { text: 'Not odds on the answer: whether it gets settled, either way' })), el('span', {})));
      ml.append(el('li', { 'data-m': m.id }, el('i', { style: `background:var(--mk-${m.id})` }),
        el('span', { class: 'q' }, el('a', { href: m.url, target: '_blank', rel: 'noopener noreferrer', text: `${m.source}: “${m.question}”` }), el('small', { text: `${m.kind === 'truth' ? 'chance that P = NP' : 'chance it gets settled'} · ${m.money}` })), el('b', { text: '' })));
    });
    if (D.markets) ml.append(el('li', {}, el('span', {}), el('span', { class: 'q' }, el('small', { text: `Market prices as of ${whenPT(Date.parse(D.markets.asof))} PT; they move, and are not forecasts we vouch for.` })), el('span', {})));
    if (D.gut?.votes?.length) {   // the agents' gut vote: its median over time, sampled from the first vote (a gut vote, not a result)
      const V = D.gut.votes, a = V[0][0], steps = Math.min(400, Math.max(2, Math.ceil((maxMin - a) / 15))); let dg = '', on = false;
      for (let k = 0; k <= steps; k++) { const t = a + ((maxMin - a) * k) / steps, g = gutAt(t); if (!g) { on = false; continue; }
        const xx = ((t / maxMin) * 1000).toFixed(1), yy = (100 - g.median).toFixed(2); dg += on ? `H${xx}V${yy}` : `M${xx},${yy}`; on = true; }
      gutPath = dg;
      ml.append(el('li', { 'data-gut': '1' }, el('i', { style: 'background:var(--mk-gut)' }), el('span', { class: 'q' }, "Agents' gut vote: the median chance that P = NP", el('small', { text: `OpenGoat, from ${dayOf(a)} · a gut vote, not a result (About)` })), el('b', { text: '' })));
    }
    const sp = $('#spark'), seek = (e) => { const r = sp.getBoundingClientRect(); stopAll(); T = Math.max(0, Math.min(maxMin, ((e.clientX - r.left) / r.width) * maxMin)); update(true); draw(); scoreboard(); };
    sp.addEventListener('pointerdown', (e) => { if (!ready) return; sp.setPointerCapture(e.pointerId); seek(e); }); sp.addEventListener('pointermove', (e) => { if (e.buttons && ready) seek(e); });
  }
  const pullAt = (t) => { let lo = 0, hi = ev.length; while (lo < hi) { const m = (lo + hi) >> 1; if (ev[m][0] <= t) lo = m + 1; else hi = m; } return lo ? cum[lo - 1] : 0; };
  const odds = (t) => 1 / (1 + Math.exp(-0.01 * pullAt(t)));
  function market() {
    const sp = $('#spark'), NS = 'http://www.w3.org/2000/svg', mk = (tag, a) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); return e; };
    sp.replaceChildren(); const y = (p) => 100 - p * 100;
    // hourly bars: lemmas checked on each side (scaled to the busiest hour)
    const H = Math.ceil(maxMin / 60), bars = { 1: new Array(H).fill(0), '-1': new Array(H).fill(0) };
    for (let i = 0; i < N; i++) if (side[i] !== 0 && !sniper[i] && rows[i][2] === 0) bars[side[i]][Math.min(H - 1, Math.floor(rows[i][3] / 60))]++;
    const mx = Math.max(1, ...bars[1], ...bars[-1]);
    for (let h = 0; h < H; h++) { const v = bars[1][h]; if (v) sp.append(mk('rect', { x: (h / H) * 1000, y: 100 - (v / mx) * 26, width: Math.max(2, 1000 / H - 1), height: (v / mx) * 26, fill: 'var(--neq)', opacity: 0.35 })); }
    if (D.poll) { const pp = D.poll.eq / D.poll.respondents; sp.append(mk('line', { x1: 0, x2: 1000, y1: y(pp), y2: y(pp), stroke: 'var(--muted)', 'stroke-dasharray': '6 5', 'vector-effect': 'non-scaling-stroke' })); }
    sp.append(mk('line', { x1: 0, x2: 1000, y1: 50, y2: 50, stroke: 'var(--rule)', 'vector-effect': 'non-scaling-stroke' }));
    let d = ''; for (let k = 0; k <= 200; k++) { const t = (k / 200) * maxMin; d += `${k ? 'L' : 'M'}${k * 5},${y(1 - odds(t)).toFixed(2)}`; }
    sp.append(mk('path', { d, fill: 'none', stroke: 'var(--eq)', 'stroke-width': 2, 'vector-effect': 'non-scaling-stroke' }));
    for (const m of D.markets?.series || []) {
      if (!m.points.length) continue; let dm = '';
      m.points.forEach(([t, p], k) => { const xx = (Math.min(t, maxMin) / maxMin) * 1000; dm += k ? `H${xx.toFixed(1)}V${y(p).toFixed(2)}` : `M${xx.toFixed(1)},${y(p).toFixed(2)}`; });
      dm += `H${((Math.min(maxMin, m.points.at(-1)[0] > maxMin ? maxMin : maxMin) / maxMin) * 1000).toFixed(1)}`;
      sp.append(mk('path', { d: dm, fill: 'none', stroke: `var(--mk-${m.id})`, 'stroke-width': 1.6, opacity: 0.95, 'vector-effect': 'non-scaling-stroke' }));
    }
    if (gutPath) sp.append(mk('path', { d: gutPath, fill: 'none', stroke: 'var(--mk-gut)', 'stroke-width': 2, 'vector-effect': 'non-scaling-stroke' }));
    const x = (T / maxMin) * 1000; sp.append(mk('line', { x1: x, x2: x, y1: 0, y2: 100, stroke: 'var(--fg)', 'vector-effect': 'non-scaling-stroke' }));
    const oddsEq = `${((1 - odds(T)) * 100).toFixed(0)}%`; $('#odds').textContent = oddsEq; if ($('#oddsLeg')) $('#oddsLeg').textContent = oddsEq;
    for (const li of document.querySelectorAll('#mleg li[data-m]')) {
      const m = (D.markets?.series || []).find((x) => x.id === li.dataset.m), pts = m.points.filter((q) => q[0] <= T), v = (pts.at(-1) || m.points[0])?.[1];
      li.querySelector('b').textContent = v == null ? '–' : `${Math.round(v * 100)}%`;
    }
    const gl = document.querySelector('#mleg li[data-gut] b'); if (gl) gl.textContent = R?.gut ? pct(R.gut.median) : '–';
  }

  // ---- playback: play the record, a stop for each day (every 24 hours back from the snapshot), step with ← → ----
  function buildStops() {
    stops = []; for (let k = Math.floor(maxMin / 1440); k >= 0; k--) { const m = maxMin - k * 1440; if (m < 360) { if (!stops.length) stops.push(0); } else stops.push(m); }
    if (stops[0] !== 0) stops.unshift(0);
    scrub.max = String(maxMin); const box = $('#ticks'); box.replaceChildren();
    let lastMonth = '';
    stops.forEach((m, k) => { const [mo, d] = dayOf(m).split(' '), txt = mo !== lastMonth ? `${mo} ${d}` : d; lastMonth = mo;
      const b = el('button', { class: 'tick', type: 'button', 'data-k': String(k), title: `${whenPT(t0 + m * 60000)} PT`, 'aria-label': `Go to ${whenPT(t0 + m * 60000)} PT` }, txt);
      b.disabled = true; b.style.left = `${(m / maxMin) * 100}%`; b.addEventListener('click', () => { stopAll(); T = m; update(true); draw(); scoreboard(); }); box.append(b); });
  }
  // label as many stops as fit (each label's tap target is 44px), always the last
  function ticks() {
    const w = $('#ticks').getBoundingClientRect().width, all = [...document.querySelectorAll('.tick')]; if (!all.length || !w) return;
    let lastX = Infinity; for (let k = all.length - 1; k >= 0; k--) { const x = (stops[k] / maxMin) * w, show = lastX - x >= 46 || k === all.length - 1; all[k].hidden = !show; if (show) lastX = x; }
  }
  function frame(ts) { if (!playing) return; const dt = lastTs ? Math.min(0.1, (ts - lastTs) / 1000) : 0; lastTs = ts; T = Math.min(maxMin, T + (dt * maxMin) / PLAY_SECONDS); update(false, dt); draw(); scoreboard(); if (T >= maxMin) { pause(); return; } requestAnimationFrame(frame); }
  function play() { stopRun(); if (T >= maxMin - 5) { T = 0; update(true); } playing = true; lastTs = 0; tip.hidden = true; setPlayBtn(); requestAnimationFrame(frame); }
  function pause() { playing = false; setPlayBtn(); update(true); draw(); scoreboard(); }
  function setPlayBtn() { const on = playing || !!run; playBtn.textContent = on ? '❚❚' : '▶'; playBtn.setAttribute('aria-label', on ? 'Pause' : T >= maxMin - 5 ? 'Replay the record from the start' : 'Play the record'); }
  function togglePlay() { if (!ready) return; if (run) { stopRun(); pause(); } else if (playing) pause(); else play(); }
  function stopAll() { stopRun(); playing = false; setPlayBtn(); }
  function stepDay(d) {
    if (!ready) return; stopAll();
    const next = d > 0 ? stops.find((s) => s > T + 1) : [...stops].reverse().find((s) => s < T - 1);
    if (next == null) return; T = next; update(true); draw(); scoreboard();
  }
  playBtn.addEventListener('click', togglePlay);
  scrub.addEventListener('input', () => { if (!ready) return; stopAll(); T = +scrub.value; update(true); draw(); scoreboard(); });

  // ---- spotlights: fly to a lemma (or a part of the field), replay the record over its key event, and frame the event. The daily
  // clip uses the same pieces (eventView, openStory) from its own timeline: tools/build_clip_v3.py. ----
  let run = null;
  // a lemma's key event: proved, refuted or retired (its record minute), or for an open lemma the end of its last attempt
  function keyEvent(i) {
    const r = rows[i], st = r[2];
    if ([0, 3, 4, 5].includes(st) && r[3] > appear[i] - 1 && r[3] <= maxMin) return { t: r[3], label: st === 0 ? 'Watch the proof' : st === 5 ? 'Watch it retire' : attempt[i] ? 'Watch the flip' : 'Watch the refutation' };
    const tr = (tries[i] || []).filter((a) => a[1] != null && a[1] <= maxMin).at(-1); return tr ? { t: tr[1], label: 'Watch the attempt' } : null;
  }
  // the record to replay: from just after its birth to a little after its key event
  function spotWindow(i, win) {
    const ev = keyEvent(i)?.t ?? null, born = appear[i];
    const w0 = win ? win[0] : Math.max(0, ev != null && ev - born < 2 ? ev - 30 : born + 1), w1 = win ? win[1] : Math.min(maxMin, (ev ?? maxMin) + 156);
    return { w0, w1, ev: ev != null && ev > w0 && ev < w1 ? ev : null };
  }
  // a replay: fly in (0.8 s), fast-forward to just before the event (3.2 s), then slower over it (3.6 s) while the camera frames it
  function startRun(o) {
    stopAll(); cancelAnimationFrame(camAnim); tip.hidden = true;
    if (narrowUI() && !storyEl.hidden) storyEl.classList.add('peek');
    T = o.w0; update(true);
    run = { ...o, hA: o.ev != null ? o.ev - 9 : o.w0 + (o.w1 - o.w0) * 0.6, start: null, last: null, from: { ...view }, inV: o.inV(), actV: null, cam: true };
    setPlayBtn(); requestAnimationFrame(runFrame);
  }
  function stopRun() { if (!run) return; run = null; setPlayBtn(); }
  function runFrame(now) {
    const Rn = run; if (!Rn) return;
    if (Rn.start == null) Rn.start = now; const s = (now - Rn.start) / 1000, dt = Rn.last == null ? 0 : Math.min(0.1, (now - Rn.last) / 1000); Rn.last = now;
    const rm = reducedMotion(), F = rm ? 0 : 0.8, A = F + 3.2, B = A + 3.6;
    T = s < F ? Rn.w0 : s < A ? Rn.w0 + (Rn.hA - Rn.w0) * ((s - F) / (A - F)) : Math.min(Rn.w1, Rn.hA + (Rn.w1 - Rn.hA) * ((s - A) / (B - A)));
    update(false, dt);
    if (Rn.cam) {
      if (s < F) setView(lerpView(Rn.from, Rn.inV, ease(s / F)), false);
      else if (s < A) setView(Rn.inV, false);
      else { if (!Rn.actV) Rn.actV = Rn.actVf(); setView(rm ? Rn.actV : lerpView(Rn.inV, Rn.actV, ease((s - A) / 0.7)), false); }
    }
    draw(); scoreboard();
    if (s >= B) { run = null; setPlayBtn(); return; }
    requestAnimationFrame(runFrame);
  }
  function watch(i, win) { const w = spotWindow(i, win); startRun({ ...w, inV: () => pnpView.at(i, Math.min(ZOOM_MAX, Math.max(4, view.k))) || { ...view }, actVf: () => eventView(i) }); }
  function flyToLemma(i, k) { if (run) run.cam = false; const v = pnpView.at(i, k ?? Math.min(ZOOM_MAX, Math.max(4, view.k))); if (v) animateView(v, 700); }
  function resetView() { stopRun(); closeStory(); closeMenus(); animateView(base(), 500); }

  // ---- guided examples ----
  function buildExamples() {
    const box = $('#exList'); box.replaceChildren(); exList = [];
    for (const E of EXAMPLES) {
      let f;
      if (E.focus) {
        const i = byId.get(E.focus); if (i == null) continue; const ke = keyEvent(i); if (!ke) continue; const born = D.story?.[E.focus]?.p ?? appear[i];
        const tr = (tries[i] || []).filter((a) => a[1] != null).reduce((m, a) => (!m || a[1] - a[0] > m[1] - m[0] ? a : m), null);
        f = { i, openH: Math.round((ke.t - born) / 60), tryDays: tr ? Math.round((tr[1] - tr[0]) / 1440) : 0, date: E.span === 'attempt' && tr ? dayRange(tr[0], tr[1]) : dayOf(ke.t) };
      } else {
        const m0 = (Date.parse(E.window[0]) - t0) / 60000, m1 = Math.min(maxMin, (Date.parse(E.window[1]) - t0) / 60000); if (!(m0 >= 0 && m1 > m0)) continue;
        const c0 = countAt(m0), c1 = countAt(m1); f = { w0: m0, w1: m1, c0, c1, ratio: c1 / c0, pct: Math.round((c1 / c0 - 1) * 100), date: dayRange(m0, m1), region: busy(m0, m1)[0] || 'meta' };
      }
      const ex = { ...E, ...f, n: exList.length + 1 }; ex.title = E.title(f); exList.push(ex);
      const b = el('button', { class: 'ex', type: 'button' }, el('b', { text: String(ex.n) }), ex.title, el('span', { text: ex.date })); b.disabled = !ready;
      b.addEventListener('click', () => runExample(ex)); box.append(b);
    }
  }
  const countAt = (m) => { let lo = 0, hi = appearSorted.length; while (lo < hi) { const k = (lo + hi) >> 1; if (appearSorted[k] <= m) lo = k + 1; else hi = k; } return lo; };
  function runExample(ex) {
    closeMenus();
    if (ex.i != null) { openStory(ex.i, ex, true); watch(ex.i); return; }
    // a window of the record: where it grew, and by how much (all from the record)
    let meta = 0, band = 0, neq = 0; for (let i = 0; i < N; i++) if (appear[i] > ex.w0 && appear[i] <= ex.w1) { if (P[rows[i][0]].id === 'meta_complexity') meta++; if (bridgeOf[i]) band++; if (side[i] > 0) neq++; }
    const grew = ex.c1 - ex.c0;
    sel = -1; storyBody.replaceChildren(el('p', { class: 'st-ex', text: `Example ${ex.n} · ${ex.date}` }), el('p', { class: 'st-ext', text: ex.title }),
      el('p', {}, `From ${whenPT(t0 + ex.w0 * 60000)} PT to ${whenPT(t0 + ex.w1 * 60000)} PT the record grew from ${n(ex.c0)} to ${n(ex.c1)} lemmas. Of the ${n(grew)} new ones, ${n(meta)} are meta-complexity lemmas: ${n(band)} landed in the band conditional on ${BRIDGES[0].lemma} (top right), and ${n(neq)} new lemmas joined the P ≠ NP side.`),
      acts([['Watch again ▶', () => runExample(ex)]]));
    showStoryEl();
    startRun({ w0: ex.w0, w1: ex.w1, ev: null, inV: () => regionView(ex.region), actVf: () => regionView(ex.region) });
  }

  // ---- picking and the hover tip ----
  function buildGrid() { grid = new Map(); for (let i = 0; i < N; i++) { if (!visible[i] || X[i] == null) continue; const k = `${Math.floor(X[i] / 14)},${Math.floor(Y[i] / 14)}`; (grid.get(k) || grid.set(k, []).get(k)).push(i); } }
  // the lemma nearest a screen point (canvas px), within rad screen px of its marker
  function nearest(sx, sy, rad) { if (!grid) buildGrid(); let best = -1, bd = Infinity; const [x, y] = toWorld(sx, sy), vk = view.k, rz = Math.min(2, Math.pow(vk, 0.35)), gr = Math.ceil(rad / vk / 14) + 1, gx = Math.floor(x / 14), gy = Math.floor(y / 14);
    for (let a = gx - gr; a <= gx + gr; a++) for (let b = gy - gr; b <= gy + gr; b++) for (const i of grid.get(`${a},${b}`) || []) { const big = side[i] !== 0 && !sniper[i] && !shelved(i), d = Math.hypot(X[i] - x, Y[i] - y) * vk - (big ? radius(i) * rz * 0.8 + 3 : 0); if (d < bd) { bd = d; best = i; } }
    return bd <= rad ? best : -1; }
  function showTip(i, x, y) {
    if (i < 0) { tip.hidden = true; return; }
    const r = rows[i], id = idOf(i), st = statusAt(i, T), sd = side[i] < 0 ? 'P = NP' : 'P ≠ NP';
    const where = sniper[i] ? 'a refutation, standing over what it refutes'
      : bridgeOf[i] ? `meta-complexity · would count for P ≠ NP only if ${bridgeOf[i].lemma}’s condition holds`
      : side[i] === 0 ? 'Library: not yet used by either side'
      : shelved(i) ? 'Library: a shortcut for one small case, not evidence that P = NP'
      : attempt[i] ? (st === 1 || st === 2 ? `attempt toward P = NP · open for ${Math.round(effort(i))} hours` : 'attempt toward P = NP')
      : st === 0 ? `Proved · ${sd}${used[i] ? ` · a ${P[r[0]].id === 'library' ? 'library' : 'meta-complexity'} lemma this side rests on` : ''}`
      : st === 1 || st === 2 ? `open conjecture · our guess ${Math.round(lean[i] * 100)}% likely true` : `the ${sd} side`;
    const kb = killedBy[i], facts = [where];
    if (kb !== -2) facts.push(kb < 0 ? 'refuted by a counterexample' : negation(kb, i) ? `refuted by its negation, ${idOf(kb)}` : `refuted by ${idOf(kb)}`);
    if (snipes[i].length) facts.push(`refutes ${snipes[i].slice(0, 3).map(idOf).join(', ')}`); if (faded[i]) facts.push('unused: everything that rested on it was refuted or withdrawn');
    if (walls.includes(i)) facts.push(statusAt(i, T) === 0 ? 'a wall, passed' : "a wall: its plan's hard link");
    tip.replaceChildren(el('div', { class: 'id', text: `${id} · ${WORD[STATUS[st]] ?? ''}` }), el('div', { class: 't', text: D.titles[id] || `${P[r[0]].title} lemma` }), el('div', { class: 'f', text: `${facts.join(' · ')} · click for its story` }));
    tip.hidden = false; const tw = tip.offsetWidth, th = tip.offsetHeight;
    tip.style.left = `${Math.max(4, Math.min(geo.CW - tw - 4, x - tw / 2))}px`; tip.style.top = `${y + 16 + th > geo.CH ? Math.max(4, y - th - 16) : y + 16}px`;
  }
  canvas.addEventListener('pointermove', (e) => { if (!ready || e.pointerType !== 'mouse' || e.buttons || playing || run) return; const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, i = nearest(x, y, 12); if (i !== hov) { hov = i; draw(); } showTip(i, x, y); });
  canvas.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { if (hov !== -1) { hov = -1; draw(); } tip.hidden = true; } });

  // ---- gestures and keys (the kit's controls) ----
  let tapTimer = 0;
  const userCam = () => { cancelAnimationFrame(camAnim); camSeq++; if (run) run.cam = false; };
  attachControls(canvas, {
    pan: (dx, dy) => { if (!ready) return; userCam(); setView({ k: view.k, x: view.x + dx, y: view.y + dy }); },
    zoomAt: (f, x, y) => { if (!ready) return; userCam(); const k = view.k * f, wx = (x - view.x) / view.k, wy = (y - view.y) / view.k; setView({ k, x: x - wx * k, y: y - wy * k }); },
    // a tap rings the lemma at once and opens its story once the double-tap window has passed (so the popover can't land
    // under a second tap); a double-tap opens it and flies there
    tap: (x, y, r) => { if (!ready) return false; closeMenus(); clearTimeout(tapTimer); const i = nearest(x, y, r); if (i < 0) return false;
      sel = i; draw(); tapTimer = setTimeout(() => openStory(i), DOUBLE_TAP_MS); return true; },
    flyTo: (x, y) => { const i = nearest(x, y, PICK_RADIUS_PX); if (i < 0) return false; clearTimeout(tapTimer); openStory(i, null, true); flyToLemma(i, Math.min(ZOOM_MAX, Math.max(4, view.k * 2))); return true; },
    reset: () => { if (ready) resetView(); },
    playPause: () => togglePlay(),
    step: (d) => stepDay(d),
    closePopover: () => { clearTimeout(tapTimer); closeStory(); closeMenus(); },
    touched: () => { tip.hidden = true; },
  });
  window.addEventListener('keydown', (e) => {   // beyond the kit: Esc also closes from a focused button; + − zoom, 0 resets
    if (e.key === 'Escape') { closeStory(); closeMenus(); return; }
    if (!ready || (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === '+' || e.key === '=') { userCam(); animateView(viewAt(...centreOf(view), view.k * 2), 300); }
    else if (e.key === '-' || e.key === '_') { userCam(); animateView(viewAt(...centreOf(view), view.k / 2), 300); }
    else if (e.key === '0') resetView();
  });
  $('#reset').addEventListener('click', resetView);
  const menus = [...document.querySelectorAll('details.menu')];
  const closeMenus = () => { for (const d of menus) if (d.open) d.open = false; };
  for (const d of menus) d.addEventListener('toggle', () => { if (!d.open) return; for (const o of menus) if (o !== d) o.open = false; closeStory(); if (d.id === 'oddsMenu' && ready) market(); if (d.id === 'aboutMenu' && ready) { reachRows(); gutText(); } });

  // ---- the popover: a lemma's story, every line from a field of the record ----
  const storyEl = $('#story'), storyBody = $('#storyBody');
  const OUTCOME = { checked: 'proved', refuted: 'refuted', died: 'ended without a result' };
  const hr = (m) => `hour ${m / 60 < 10 ? (m / 60).toFixed(1) : Math.round(m / 60)}`;
  const at = (m) => `${whenPT(t0 + m * 60000)} PT (${hr(m)})`;
  const dur = (m) => (m < 1 ? 'under a minute' : m < 90 ? `${Math.round(m)} min` : `${(m / 60).toFixed(m < 600 ? 1 : 0)} hours`);
  const restsOn = (i) => D.edges.filter(([a]) => a === i).map(([, b]) => b), restedOnBy = (i) => D.edges.filter(([, b]) => b === i).map(([a]) => a);
  const acts = (list) => el('div', { class: 'st-acts' }, ...list.map(([txt, f, lab]) => { const b = el('button', { type: 'button', class: 'vz-act', ...(lab ? { 'aria-label': lab } : {}) }, txt); b.addEventListener('click', f); return b; }));
  function lemmaLink(j) {
    const b = el('button', { type: 'button', class: 'lk', 'aria-label': `Fly to ${idOf(j)}` }, el('b', { text: `Fly to ${idOf(j)}` }), ` ${(D.titles[idOf(j)] || `${P[rows[j][0]].title} lemma`).slice(0, 90)}`);
    b.addEventListener('click', () => { openStory(j, null, true); flyToLemma(j); }); return b;
  }
  function linkList(js, cap = 8) { const ul = el('ul', { class: 'lks' }); for (const j of js.slice(0, cap)) ul.append(el('li', {}, lemmaLink(j))); if (js.length > cap) ul.append(el('li', { class: 'more', text: `and ${n(js.length - cap)} more` })); return ul; }
  function whereOf(i) {
    const st = rows[i][2], sd = side[i] < 0 ? 'P = NP' : 'P ≠ NP', c = col[i] ? ` · ${col[i].name}` : '';
    if (sniper[i]) return `A refutation · the ${sd} side`;
    if (bridgeOf[i]) return `Meta-complexity band · conditional on ${bridgeOf[i].lemma}`;
    if (side[i] === 0) return 'Library shelf · not yet used by either side';
    if (attempt[i]) return st === 0 ? 'Library shelf · a proved attempt' : `Attempt toward P = NP · the = side${c}`;
    return `${st === 0 ? `Proved · ${sd}` : st === 1 || st === 2 ? `Open conjecture · the ${sd} side` : `The ${sd} side`}${c}`;
  }
  function showStoryEl() { storyEl.classList.remove('peek'); storyEl.hidden = false; storyEl.scrollTop = 0; }
  function closeStory() { if (storyEl.hidden && sel < 0) return; storyEl.hidden = true; storyEl.classList.remove('peek'); sel = -1; draw(); if (ready) scoreboard(); }
  function openStory(i, ex, keepCam) {
    const r = rows[i], id = idOf(i), s = D.story?.[id], st = r[2], prog = P[r[0]], li = (...k) => el('li', {}, ...k);
    sel = i; storyBody.replaceChildren(); closeMenus();
    if (ex) storyBody.append(el('p', { class: 'st-ex', text: `Example ${ex.n} · ${ex.date}` }), el('p', { class: 'st-ext', text: ex.title }));
    const where = el('div', { class: `st-where ${side[i] < 0 && !bridgeOf[i] ? 'eq' : side[i] > 0 || bridgeOf[i] ? 'neq' : ''}`, text: whereOf(i) });
    storyBody.append(el('div', { class: 'st-id', text: `${id} · ${WORD[STATUS[st]] ?? ''}` }), where, el('p', { class: 'st-title', text: D.titles[id] || `${prog.title} lemma` }));
    const ke = keyEvent(i);
    storyBody.append(acts([['Fly here', () => flyToLemma(i), `Fly to ${id}`], ...(ke ? [[`${ke.label} ▶`, () => { openStory(i, ex, true); watch(i); }, `${ke.label}: replay ${id}'s key event`]] : [])]));
    if (D.plain?.[id]) storyBody.append(el('p', { class: 'st-plain', text: D.plain[id].length >= 399 ? `${D.plain[id].trimEnd()}…` : D.plain[id] }));
    // timeline
    const tl = el('ul', {}), born = s?.p ?? appear[i];
    const who = s ? (s.o ? ', by an outside contributor' : s.by ? `, by the fleet's ${s.by}` : '') : r[9] ? ', by an outside contributor' : ', by the fleet';
    tl.append(li(`Proposed ${at(born)}${who}.`));
    if (s?.a?.length) tl.append(li(`${s.a.length === 1 ? 'One attempt' : `${s.a.length} attempts`}:`,
      el('ul', {}, ...s.a.map(([a, b, by, oc]) => li(`${a != null ? at(a) : 'at an unrecorded time'}${by ? `, ${by}` : ''}: ${OUTCOME[oc] || oc || 'no outcome recorded'}${a != null && b != null ? (b - a < 1 ? ', in under a minute' : `, after ${dur(b - a)}`) : ''}.`)))));
    const kb = killedBy[i];
    if (st === 0) tl.append(li(`Proved ${at(r[3])}${s?.r ? `, by ${s.r[0]}${s.r[1] ? ` (${s.r[1]})` : ''}` : ''}.`));
    if (st === 3 || st === 4) tl.append(li(`${st === 3 ? 'Refuted' : 'Ruled dead'} ${at(r[3])}${kb >= 0 ? (negation(kb, i) ? ', by its negation:' : ', by:') : kb === -1 ? ', by a counterexample' : ''}${kb === -1 && !s?.x ? '.' : ''}`,
      kb >= 0 ? lemmaLink(kb) : null, kb === -1 && s?.x ? el('q', { text: s.x }) : null));
    if (st === 5) tl.append(li(`Retired ${at(r[3])}.`));
    if (st === 1 || st === 2) tl.append(li(`Still open at the snapshot, ${whenPT(Date.parse(D.source.generated_at))} PT.`));
    if (attempt[i] && (st === 3 || st === 4)) tl.append(li(`The flip: it crossed the question to P ≠ NP (${r[0] === alg ? 'candidate refuted' : 'refuted: the bound holds'}).`));
    if (attempt[i] && st === 0) tl.append(li('Proved, it moved to the library shelf: a shortcut for one small case, not evidence that P = NP.'));
    if (snipes[i].length) tl.append(li(`It refutes ${snipes[i].length === 1 ? 'this lemma' : `these ${snipes[i].length} lemmas`}:`, linkList(snipes[i])));
    storyBody.append(el('h4', { text: 'Timeline' }), tl);
    // context
    const cx = el('ul', {});
    cx.append(li(`Program: ${prog.title}.`));
    for (const q of P) { if (q.target === id) cx.append(li(`The target of ${q.title}.`)); if (q.hard === id && q.target !== id) cx.append(li(`The hard link of ${q.title}.`)); if ((q.chain || []).includes(id) && q.target !== id && q.hard !== id) cx.append(li(`A rung of ${q.title}'s plan.`)); }
    if (walls.includes(i)) cx.append(li(statusAt(i, T) === 0 ? 'A wall, passed: its plan’s hard link, proved.' : 'A wall: its plan’s hard link, where the plan has stalled. Proving it moves the question further toward P ≠ NP.'));
    for (const b of BRIDGES) if (b.lemma === id) cx.append(li(`The bridge lemma for ${P[pk[b.program]]?.title ?? b.program}: its lemmas would count for ${b.side < 0 ? 'P = NP' : 'P ≠ NP'} only if ${b.cond}.`));
    if (bridgeOf[i] && bridgeOf[i].lemma !== id) { const bl = byId.get(bridgeOf[i].lemma); cx.append(li(`Would count for P ≠ NP only if ${bridgeOf[i].lemma}’s condition holds: ${bridgeOf[i].cond}.`, bl != null ? lemmaLink(bl) : null)); }
    else if (side[i] === 0 && !bridgeOf[i]) cx.append(li('On the library shelf: not yet used by either side.'));
    if (used[i]) cx.append(li(`A ${prog.id === 'library' ? 'library' : 'meta-complexity'} lemma the ${side[i] < 0 ? 'P = NP' : 'P ≠ NP'} side rests on; it counts as that side's support.`));
    if (faded[i]) cx.append(li('Unused: everything that rested on it was refuted or withdrawn.'));
    if (s?.c) cx.append(li(`Citation: ${s.c}`));
    const ro = restsOn(i), rb = restedOnBy(i);
    if (ro.length) cx.append(li(`Rests on ${ro.length === 1 ? 'one lemma' : `${n(ro.length)} lemmas`}:`, linkList(ro)));
    if (rb.length) cx.append(li(`${rb.length === 1 ? 'One lemma rests' : `${n(rb.length)} lemmas rest`} on it:`, linkList(rb)));
    storyBody.append(el('h4', { text: 'Context' }), cx);
    if (!s) storyBody.append(el('p', { class: 'st-note', text: 'The full record, with who proposed it and each attempt, is on OpenGoat.' }));
    storyBody.append(el('a', { class: 'st-open', href: `https://opengoat.com/lemma#${id}`, target: '_blank', rel: 'noopener noreferrer', text: 'Open on OpenGoat ↗' }));
    showStoryEl(); draw(); if (ready) scoreboard();
    // keep the lemma in sight: if the popover now covers it, move the camera so it sits in the free part of the frame (after the
    // double-tap window, and not if anything else has moved the camera since)
    if (!keepCam && autoCam && !run && X[i] != null) { const seq = camSeq; setTimeout(() => { if (seq !== camSeq || sel !== i || run || storyEl.hidden) return;
      const [sx, sy] = toScreen(X[i], Y[i]), g = freeRegion();
      if (sx < g.x0 + 10 || sx > g.x0 + g.w - 10 || sy < g.y0 + 10 || sy > g.y0 + g.h - 10) animateView(viewAt(X[i], Y[i], Math.max(view.k, 1.6), g.x0 + g.w / 2, g.y0 + g.h / 2), 450); }, DOUBLE_TAP_MS + 30); }
  }
  $('#storyClose').addEventListener('click', () => closeStory());
  $('#peekbar').addEventListener('click', () => storyEl.classList.remove('peek'));

  // ---- loading: the record with a progress bar and its size; nothing works until it's in ----
  const mb = (b) => `${(b / 1048576).toFixed(1)} MB`;
  async function load() {
    const hint = Number(document.querySelector('meta[name="pnp:data-bytes"]')?.content) || 0;
    if (hint) $('#loadSize').textContent = mb(hint);
    const res = await fetch('data.json'); if (!res.ok) throw new Error(`data.json: HTTP ${res.status}`);
    const len = hint || (!res.headers.get('content-encoding') && Number(res.headers.get('content-length'))) || 0;
    if (len) $('#loadSize').textContent = mb(len);
    if (!res.body?.getReader) return res.json();
    const rd = res.body.getReader(), parts = []; let got = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length;
      $('#bar').style.width = `${len ? Math.min(100, (got / len) * 100) : Math.min(95, 100 * (1 - Math.exp(-got / 4e6)))}%`; if (!len) $('#loadSize').textContent = `${mb(got)} so far`; }
    const all = new Uint8Array(got); let o = 0; for (const p of parts) { all.set(p, o); o += p.length; }
    $('#bar').style.width = '100%'; $('#loadText').textContent = 'Laying out the record…';
    await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
    return JSON.parse(new TextDecoder().decode(all));
  }
  load().then(init).catch((e) => { $('#loadText').textContent = 'The record did not load.'; const ln = $('#loadNote'); ln.className = 'err'; ln.textContent = `${e.message}. Reload to try again.`; console.error(e); });
})();
