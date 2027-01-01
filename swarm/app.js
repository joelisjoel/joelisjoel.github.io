// The studio as a swarm (/swarm/): who makes the videos on this site and who
// talks to whom, from the studio's own roster (_data/swarm.yml, which the page
// carries as a JSON data block, #swarm-data: one line there adds a team).
// The look follows Daemon Swarm (github.com/tangemicioglu/daemon-swarm, MIT),
// a map of a computer's processes: its palette on a light page, inputs as bars
// across the top with thin lines fanning down, round nodes coloured by family
// whose area is a measured amount, a ring, hollow where there's no count,
// dashed for what isn't running, and the same views. No code is taken from
// it; this file draws the studio with plain SVG.
// Redrawn Dec 30 from Joel's desk notes: inputs on top (Joel and the desk),
// outputs at the bottom (the site and Joel's posts); each link a bundle of
// thin lines, one per so many messages, in the sender's colour; no moving
// dots; circle area from each agent's share of the studio's tokens; the
// wiring follows a dragged circle; the map fits a phone's screen.
// The only lines are measured messages: no plan arrows (at Joel's request,
// Dec 31). Views: Families, Traffic, All, and Growth, the studio growing
// from its first team to the roster's date, each team appearing on the day it
// started (with reduced motion it shows today).
// Safety: everything drawn comes from the page's own data block (built from
// the site's repo, never from the address or a request) and the rules below;
// text is set with textContent, never innerHTML; no requests leave the page.
(() => {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.getElementById('map');
  if (!svg || !svg.getScreenCTM) return;

  // The roster: _data/swarm.yml, built into the page. `since` is the day each
  // agent started; the window is the `window_days` (30) before `as_of`.
  let DATA;
  try { DATA = JSON.parse(document.getElementById('swarm-data').textContent); } catch (err) { return; }
  const ymd = (s) => (/^\d{4}-\d{2}-\d{2}$/.test(s || '') ? s.split('-').map(Number) : null);
  const utc = (d) => Date.UTC(d[0], d[1] - 1, d[2]);
  const END = ymd(DATA.as_of); if (!END) return;
  const WINDOW_END = utc(END), DAY = 864e5, WINDOW = Number(DATA.window_days) || 30;
  const UNIT = Math.max(1, Math.round(Number(DATA.message_unit) || 10));
  const FAM = {};
  for (const [k, f] of Object.entries(DATA.families || {})) FAM[k] = { name: String(f.name), color: /^#[0-9a-f]{6}$/i.test(f.color) ? f.color : '#5f6672', member: typeof f.member === 'string' ? f.member : '', about: typeof f.about === 'string' ? f.about : '' };
  const NODES = (DATA.nodes || []).filter((r) => r && r.id && FAM[r.fam]).map((r) => {
    const kind = r.kind === 'person' || r.kind === 'place' ? r.kind : undefined;
    const tk = Number(r.tokens);
    return {
      id: String(r.id), fam: r.fam, kind, bar: !!kind, row: kind ? (r.row === 'bottom' ? 'bottom' : 'top') : undefined,
      label: Array.isArray(r.label) && r.label.length ? r.label.map(String) : [String(r.name || r.id)],
      name: String(r.name || r.id), paused: r.paused === true, since: ymd(r.since),
      tokens: !kind && Number.isFinite(tk) && tk > 0 ? Math.min(100, tk) : null,
      // A card's first line is its family, never its job (at Joel's request, Dec 31)
      role: kind ? (r.row === 'bottom' ? 'An output, across the bottom.' : 'An input, across the top.') : `${FAM[r.fam].member || FAM[r.fam].name}${r.paused === true ? ' Paused.' : ''}`,
      href: typeof r.href === 'string' && r.href.startsWith('/') && !r.href.startsWith('//') ? r.href : undefined,
    };
  });
  const ids = new Set(NODES.map((n) => n.id));
  const has = (id) => ids.has(id);
  const byId = Object.fromEntries(NODES.map((n) => [n.id, n]));
  // The traffic (Traffic): messages each agent counted sending to another,
  // one bundle per pair, a thin line for every UNIT messages (rounded up)
  // in the sender's colour.
  const PAIRS = {};
  for (const m of DATA.messages || []) {
    const [f, t, k] = Array.isArray(m) ? m : [m && m.from, m && m.to, m && m.n];
    const n = Math.round(Number(k));
    if (!has(f) || !has(t) || f === t || !(n > 0) || byId[f].bar || byId[t].bar) continue;
    const [a, b] = [f, t].sort(), key = `${a}|${b}`;
    const p = PAIRS[key] ||= { a, b, ab: 0, ba: 0 };
    if (f === a) p.ab += n; else p.ba += n;
  }
  // Playback (at Joel's request, Dec 31): each pair's messages day by day,
  // `daily:` in the roster: [from, to, [one count per Pacific day]], counted
  // by the sender. A count is null on a day the sender's record doesn't
  // cover: that day is left out of every sum and drawn as a gap. Without
  // `daily:` there's no playback strip, and the bundles show the hours above.
  const DAILY = (() => {
    const d = DATA.daily;
    if (!d || typeof d !== 'object') return null;
    const from = ymd(d.from), days = Math.round(Number(d.days));
    if (!from || !(days >= 2 && days <= 62)) return null;
    const msgs = [];
    for (const m of Array.isArray(d.messages) ? d.messages : []) {
      if (!Array.isArray(m) || m.length < 3 || !Array.isArray(m[2]) || m[2].length !== days) continue;
      const [f, t, v] = m;
      if (!has(f) || !has(t) || f === t || byId[f].bar || byId[t].bar) continue;
      msgs.push([f, t, v.map((x) => (x === null || x === undefined ? null : Math.max(0, Math.round(Number(x)) || 0)))]);
    }
    if (!msgs.length) return null;
    // each day's messages across the studio (null: no record that day), and
    // the days each sender's own record misses (every one of its counts null)
    const total = Array(days).fill(null), gap = {}, rows = {};
    for (const [f, , v] of msgs) {
      v.forEach((x, i) => { if (x !== null) total[i] = (total[i] || 0) + x; });
      (rows[f] ||= []).push(v);
    }
    for (const [f, vs] of Object.entries(rows)) gap[f] = new Set([...Array(days).keys()].filter((i) => vs.every((v) => v[i] === null)));
    return { from: utc(from), days, msgs, total, gap };
  })();
  if (DAILY) for (const [f, t] of DAILY.msgs) { const [a, b] = [f, t].sort(); PAIRS[`${a}|${b}`] ||= { a, b, ab: 0, ba: 0 }; }
  const BUNDLES = Object.values(PAIRS);
  // Agents whose own count hasn't come in: their bundles show only what the
  // others sent them, and their card says so.
  const PENDING = new Set((DATA.messages_pending || []).map(String));
  for (const n of NODES) n.nb = new Set();
  for (const p of BUNDLES) { byId[p.a].nb.add(p.b); byId[p.b].nb.add(p.a); }
  function tally() {   // each agent's messages sent and received, and who it talks to most
    for (const n of NODES) { n.sentN = 0; n.gotN = 0; n.talk = {}; }
    for (const p of BUNDLES) {
      if (!(p.ab + p.ba)) continue;
      byId[p.a].talk[p.b] = p.ab + p.ba; byId[p.b].talk[p.a] = p.ab + p.ba;
      byId[p.a].sentN += p.ab; byId[p.b].gotN += p.ab; byId[p.b].sentN += p.ba; byId[p.a].gotN += p.ba;
    }
  }
  tally();
  // The links a tap can open (Joel, Dec 31: links are clickable): one per
  // pair that sent messages, holding its bundle.
  const LINKS = {};
  const linkKey = (a, b) => [a, b].sort().join('|');
  const linkOf = (a, b) => { const k = linkKey(a, b); return LINKS[k] ||= { key: k, a: k.split('|')[0], b: k.split('|')[1], bundle: null }; };
  for (const p of BUNDLES) linkOf(p.a, p.b).bundle = p;
  const LINKLIST = Object.values(LINKS);
  for (const n of NODES) {
    if (n.since) {
      n.start = utc(n.since);
      n.days = Math.max(0, Math.min(WINDOW, Math.round((WINDOW_END - n.start) / DAY)));
    }
  }

  // ---- drawing -------------------------------------------------------------
  const el = (tag, attrs = {}, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    if (parent) parent.appendChild(e);
    return e;
  };

  const gHull = el('g', { class: 'hulls' }, svg);
  const gBund = el('g', { class: 'bundles' }, svg);
  const gHit = el('g', { class: 'hits' }, svg);   // the lines' tap targets, under the circles
  const gNode = el('g', { class: 'nodes' }, svg);

  // Sizes follow the screen a little, so a phone's map isn't all circles.
  const box0 = svg.getBoundingClientRect();
  let S = 1;
  const scaleFor = (w, h) => Math.max(0.7, Math.min(1, Math.min(w || 360, (h || 560) * 1.25) / 620));
  S = scaleFor(box0.width, box0.height);
  // Area is the agent's share of the tokens written, and nothing else: no
  // minimum, so area stays in proportion to the number (the house rule; a
  // fixed 6 made Music's circle three times too big, Dec 30), as
  // Daemon Swarm's area is memory. With no count, a hollow circle at one fixed
  // size that the key says stands for nothing. A small circle keeps a 44 px
  // tap target (its hit circle) and its name goes under it.
  const radius = (n) => S * (n.tokens == null ? 8 : 27 * Math.sqrt(n.tokens / 100));
  const hulls = {};
  // Families: a soft shape around the craft teams and one around the
  // projects (the hub's two sit at opposite ends now, so it has none)
  for (const f of ['craft', 'project']) {
    const g = el('g', { class: 'hull', opacity: '0.08' }, gHull);
    hulls[f] = el('path', { fill: FAM[f].color, stroke: FAM[f].color, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, g);
  }
  function buildLines(p) {   // one thin line per UNIT messages each way (rounded up)
    p.kab = Math.ceil(p.ab / UNIT); p.kba = Math.ceil(p.ba / UNIT);
    p.g.replaceChildren(); p.lines = [];
    for (let i = 0; i < p.kab; i++) p.lines.push(el('path', { class: 'msg', fill: 'none', stroke: FAM[byId[p.a].fam].color }, p.g));
    for (let i = 0; i < p.kba; i++) p.lines.push(el('path', { class: 'msg', fill: 'none', stroke: FAM[byId[p.b].fam].color }, p.g));
  }
  for (const p of BUNDLES) { p.ab0 = p.ab; p.ba0 = p.ba; p.g = el('g', { class: 'bundle' }, gBund); buildLines(p); }
  // A line is 1 px: its tap target is a clear band along it, 16 px wide.
  for (const l of LINKLIST) l.hit = el('path', { class: 'hit-line', fill: 'none' }, gHit);
  const BAR_H = 7;
  for (const n of NODES) {
    const c = FAM[n.fam].color;
    const g = n.g = el('g', { class: `node ${n.bar ? 'bar' : 'agent'}${n.paused ? ' paused' : ''}${!n.bar && n.tokens == null ? ' nocount' : ''}`, tabindex: '0', role: 'button' }, gNode);
    g.setAttribute('aria-label', `${n.label.join(' ')}: ${n.role}`);
    const t = el('text', { class: 'label' }, g);
    // A space between the lines, so a screen reader hears "Tree of Math", not "Tree ofMath"
    n.label.forEach((line, i) => { if (i) t.append(' '); const s = el('tspan', { x: '0', dy: i ? '1.15em' : '0' }, t); s.textContent = line; });
    if (n.bar) {
      n.bw = Math.round(S * 44); n.r = 0;
      el('rect', { class: 'hit', x: String(-6), y: String(-18), width: String(n.bw + 12), height: '36' }, g);
      el('rect', { class: 'body', x: '0', y: String(-BAR_H / 2), width: String(n.bw), height: String(BAR_H), fill: c }, g);
      t.setAttribute('x', String(n.bw + 6)); t.setAttribute('y', '4.5');
      for (const s of t.querySelectorAll('tspan')) s.setAttribute('x', String(n.bw + 6));
      const b = t.getBBox();
      n.halfW = 0; n.w = n.bw + 6 + b.width;
      continue;
    }
    n.r = radius(n);
    el('circle', { class: 'hit', r: String(Math.max(22, n.r + 6)) }, g);   // 44 px to tap, at least
    if (n.paused || n.tokens == null) {
      el('circle', { class: 'body', r: String(n.r), fill: '#fff', stroke: c, 'stroke-width': '1.6', 'stroke-dasharray': n.paused ? '3 3' : '' }, g);
    } else {
      el('circle', { class: 'body', r: String(n.r), fill: c }, g);
    }
    n.ringR = 0;
    if (n.since && !n.paused) {
      const rr = n.r + 3.5, len = 2 * Math.PI * rr;
      el('circle', { class: 'track', r: String(rr) }, g);
      n.ring = el('circle', { class: 'ring', r: String(rr), stroke: c, 'stroke-dasharray': `${len * n.days / WINDOW} ${len}`, transform: 'rotate(-90)' }, g);
      n.ringLen = len; n.ringR = rr + 1.2;
    }
    // The name goes inside a circle it fits in (white), else under it
    g.appendChild(t);   // drawn over the circle
    t.setAttribute('text-anchor', 'middle');
    const b = t.getBBox();
    const lines = n.label.length;
    n.inside = n.tokens != null && b.width + 8 <= 2 * n.r && lines * 14 <= 1.5 * n.r;
    if (n.inside) {
      g.classList.add('inside');
      t.setAttribute('y', String(4.5 - (lines - 1) * 7.5));
    } else {
      t.setAttribute('y', String((n.ringR || n.r) + 14));
    }
  }
  // Each node's footprint for the layout: its circle and ring, and its label
  // as a row of small circles, so no label lands on another node or label.
  for (const n of NODES) {
    if (n.bar) continue;
    const b = n.g.querySelector('.label').getBBox();
    const R = (n.ringR || n.r) + 2;
    n.foot = [[0, 0, R]];
    if (!n.inside) {
      const h = Math.max(10, b.height), k = Math.max(1, Math.ceil(b.width / h));
      for (let i = 0; i < k; i++) n.foot.push([b.x + (i + 0.5) * (b.width / k), b.y + h / 2, h / 2 + 2]);
      n.halfW = Math.max(R, b.width / 2 + 2); n.bottom = b.y + b.height + 2;
    } else { n.halfW = R; n.bottom = R; }
    n.top = R;
  }
  const AGENTS = NODES.filter((n) => !n.bar);
  const BARS = NODES.filter((n) => n.bar);

  // ---- layout: inputs on top, outputs at the bottom, the agents between -------
  let W = Math.max(300, Math.round(box0.width || 360)), H = Math.max(360, Math.round(box0.height || 560));
  let seed = 7;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const TOP_Y = 22, BOT_GAP = 22;
  // Where each agent sits between the bars, from the top (the layout of
  // Dec 30).
  const RANK = (n) => (n.id === 'quality' ? 0.94 : n.fam === 'out' ? 0.94 : n.fam === 'hub' ? 0.06 : n.fam === 'craft' ? 0.32 : n.fam === 'project' ? 0.64 : 0.5);
  const band = () => ({ y0: TOP_Y + 34, y1: H - BOT_GAP - 34 });
  function placeBars() {
    for (const row of ['top', 'bottom']) {
      const bs = BARS.filter((n) => n.row === row);
      const y = row === 'top' ? TOP_Y : H - BOT_GAP;
      const slot = (W - 24) / Math.max(1, bs.length);
      bs.forEach((n, i) => { n.x = 12 + slot * i + Math.max(4, (slot - n.w) * 0.2); n.y = y; n.fixed = true; });
    }
  }
  function place0() {
    placeBars();
    const { y0, y1 } = band();
    AGENTS.forEach((n) => {
      n.x = W * (0.15 + 0.7 * rand());
      n.y = y0 + (y1 - y0) * RANK(n) + (rand() - 0.5) * 20;
      n.vx = 0; n.vy = 0;
    });
    if (byId.ops) byId.ops.x = W / 2;
  }
  const pairs = BUNDLES.map((p) => [byId[p.a], byId[p.b]]);
  function tick(alpha) {
    const { y0, y1 } = band();
    const L = Math.sqrt((W * (y1 - y0)) / AGENTS.length) * 0.8, REP = L * L * 0.9;
    for (let i = 0; i < AGENTS.length; i++) {
      const p = AGENTS[i];
      for (let j = i + 1; j < AGENTS.length; j++) {
        const q = AGENTS[j];
        let dx = q.x - p.x, dy = q.y - p.y; let d2 = dx * dx + dy * dy;
        if (d2 < 1) { dx = rand() - 0.5; dy = rand() - 0.5; d2 = 1; }
        const d = Math.sqrt(d2), f = REP / d2;
        const fx = (dx / d) * f, fy = (dy / d) * f;
        p.vx -= fx; p.vy -= fy; q.vx += fx; q.vy += fy;
      }
    }
    for (const [p, q] of pairs) {
      const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1;
      const k = (d - L) * 0.02, fx = (dx / d) * k, fy = (dy / d) * k;
      p.vx += fx; q.vx -= fx; p.vy += fy * 0.3; q.vy -= fy * 0.3;
    }
    for (const n of AGENTS) {
      n.vy += (y0 + (y1 - y0) * RANK(n) - n.y) * 0.08;
      n.vx += (W / 2 - n.x) * 0.01;
    }
    for (const n of AGENTS) {
      if (n.fixed) { n.vx = n.vy = 0; continue; }
      n.vx *= 0.55; n.vy *= 0.55;
      n.x += n.vx * alpha; n.y += n.vy * alpha;
    }
    separate();
  }
  // Pushes footprints apart until none overlap (a few passes a tick), then
  // keeps every node and its label between the bars.
  function separate() {
    const GAP = 3, { y0, y1 } = band();
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < AGENTS.length; i++) {
        const p = AGENTS[i];
        for (let j = i + 1; j < AGENTS.length; j++) {
          const q = AGENTS[j];
          if (Math.abs(p.x - q.x) > p.halfW + q.halfW + 4 || Math.abs(p.y - q.y) > Math.max(p.bottom, p.top) + Math.max(q.bottom, q.top) + 4) continue;
          for (const a of p.foot) for (const c of q.foot) {
            const ax = p.x + a[0], ay = p.y + a[1], cx = q.x + c[0], cy = q.y + c[1];
            let dx = cx - ax, dy = cy - ay, d = Math.hypot(dx, dy);
            const min = a[2] + c[2] + GAP;
            if (d >= min) continue;
            if (d < 0.01) { dx = 0.5 - rand(); dy = 0.5 - rand(); d = Math.hypot(dx, dy); }
            const push = (min - d), ux = dx / d, uy = dy / d;
            const wp = p.fixed ? 0 : q.fixed ? 1 : 0.5, wq = 1 - wp;
            p.x -= ux * push * wp; p.y -= uy * push * wp; q.x += ux * push * wq; q.y += uy * push * wq;
          }
        }
      }
      for (const n of AGENTS) {
        n.x = Math.max(n.halfW + 4, Math.min(W - n.halfW - 4, n.x));
        n.y = Math.max(y0 - 12 + n.top, Math.min(y1 + 12 - n.bottom, n.y));
      }
    }
  }
  function settle(steps) { for (let s = 0; s < steps; s++) tick(1 - (s / steps) * 0.9); fit(); }
  // Stretches the settled agents sideways to fill the frame, then clears any
  // overlap the stretch made.
  function fit() {
    const xs = AGENTS.map((n) => n.x);
    const x0 = Math.min(...xs), x1 = Math.max(...xs);
    const hw = Math.max(...AGENTS.map((n) => n.halfW));
    const lo = hw + 8, hi = W - hw - 8;
    const kx = (hi - lo) / Math.max(x1 - x0, 1);
    for (const n of AGENTS) n.x = lo + (n.x - x0) * kx;
    separate();
    home();
  }
  const home = () => { for (const n of AGENTS) { n.hx = n.x; n.hy = n.y; } };
  // While a circle is dragged: the agents it talks to lean after it,
  // everyone else eases back to their place, nothing overlaps, and every
  // line to it follows.
  function dragTick(dragged) {
    for (const n of AGENTS) {
      if (n.fixed) continue;
      let tx = n.hx, ty = n.hy;
      if (dragged && dragged.nb.has(n.id)) { tx += (dragged.x - dragged.hx) * 0.25; ty += (dragged.y - dragged.hy) * 0.25; }
      n.x += (tx - n.x) * 0.12; n.y += (ty - n.y) * 0.12;
    }
    separate();
  }

  // ---- rendering positions ----------------------------------------------------
  function hullPath(pts) {
    if (pts.length < 2) return '';
    pts = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], up = [];
    for (const p of pts) { while (lo.length >= 2 && cross(lo.at(-2), lo.at(-1), p) <= 0) lo.pop(); lo.push(p); }
    for (const p of pts.slice().reverse()) { while (up.length >= 2 && cross(up.at(-2), up.at(-1), p) <= 0) up.pop(); up.push(p); }
    const h = lo.slice(0, -1).concat(up.slice(0, -1));
    return 'M' + h.map((p) => p.map((v) => v.toFixed(1)).join(',')).join('L') + 'Z';
  }
  const f1 = (v) => v.toFixed(1);
  // A bundle: its lines run side by side, a gap apart, gathering at each
  // circle and spreading between, on a gentle curve.
  function bundlePaths(p) {
    const A = byId[p.a], B = byId[p.b];
    const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d, nx = -uy, ny = ux;
    const k = p.lines.length, gap = 1.6 * S, half = ((k - 1) / 2) * gap;
    const rA = (A.ringR || A.r) + 2, rB = (B.ringR || B.r) + 4;
    const sA = Math.min(1, (rA * 0.8) / (half + 0.01)), sB = Math.min(1, (rB * 0.8) / (half + 0.01));
    const bow = d * 0.08;
    p.lines.forEach((ln, i) => {
      const o = (i - (k - 1) / 2) * gap;
      const ax = A.x + ux * rA + nx * o * sA, ay = A.y + uy * rA + ny * o * sA;
      const bx = B.x - ux * rB + nx * o * sB, by = B.y - uy * rB + ny * o * sB;
      const cx = (A.x + B.x) / 2 + nx * (bow + o * 2), cy = (A.y + B.y) / 2 + ny * (bow + o * 2);
      ln.setAttribute('d', `M${f1(ax)},${f1(ay)} Q${f1(cx)},${f1(cy)} ${f1(bx)},${f1(by)}`);
    });
  }
  function midPath(p) {   // a bundle's middle line, centre to centre
    const A = byId[p.a], B = byId[p.b];
    const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d, bow = d * 0.08;
    return `M${f1(A.x)},${f1(A.y)} Q${f1((A.x + B.x) / 2 + nx * bow)},${f1((A.y + B.y) / 2 + ny * bow)} ${f1(B.x)},${f1(B.y)}`;
  }
  function draw() {
    for (const n of NODES) n.g.setAttribute('transform', `translate(${f1(n.x)},${f1(n.y)})`);
    for (const p of BUNDLES) bundlePaths(p);
    for (const l of LINKLIST) l.hit.setAttribute('d', midPath(l.bundle));
    for (const f of Object.keys(hulls)) {
      const ns = AGENTS.filter((n) => n.fam === f && !n.paused && !n.unborn);
      if (!ns.length) { hulls[f].setAttribute('d', ''); continue; }
      const pad = Math.max(...ns.map((n) => n.r)) + 14;
      hulls[f].setAttribute('d', hullPath(ns.map((n) => [n.x, n.y])));
      hulls[f].setAttribute('stroke-width', String(pad * 2));
    }
  }

  // ---- views (as Daemon Swarm's: one map, several ways to read it) -------------
  const VIEWS = ['families', 'traffic', 'growth', 'all'];
  let view = 'all', selected = null, selLink = null;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  function apply() {
    svg.dataset.view = view;
    if (view !== 'growth' && !PLAY) grow(null);   // with playback, the strip owns the day
    const msgsOn = view === 'traffic' || view === 'all' || view === 'growth';
    const sel = selected && byId[selected];
    const lk = selLink && LINKS[selLink];
    const any = !!(sel || lk);
    for (const p of BUNDLES) {
      const on = sel ? p.a === selected || p.b === selected : lk ? lk.bundle === p : true;
      p.g.style.display = msgsOn && !p.unborn && p.lines.length ? '' : 'none';
      p.g.classList.toggle('dim', !on);
      p.g.classList.toggle('hot', any && on);
    }
    for (const l of LINKLIST) {
      const shown = msgsOn && !l.bundle.unborn && l.bundle.lines.length;
      l.hit.style.display = shown ? '' : 'none';
    }
    for (const n of NODES) n.g.classList.toggle('dim', sel ? n.id !== selected && !sel.nb.has(n.id) : lk ? n.id !== lk.a && n.id !== lk.b : false);
    gHull.style.display = view === 'families' || view === 'all' ? '' : 'none';
    for (const b of document.querySelectorAll('button[data-view]')) b.setAttribute('aria-pressed', String(b.dataset.view === view));
    if (PLAY && PLAY.timer && any) stopPlay();   // a card holds still while it's read
    if (lk) linkCard(lk);
    else if (view === 'growth' && !sel) growCard(); else card(sel);
  }

  // ---- the card: what a tap opens, in a corner of the map ----------------------
  // At Joel's request, Dec 31: a card for whatever was tapped, a circle or a
  // line, with its units, its hours and what its colour means, and its links
  // work. It sits in the corner away from what was
  // tapped (on a phone, across the top or the bottom), so that stays in view.
  // Every number on it is already on the page: shares relative to the
  // busiest, and the messages each agent counted. No totals, costs or times.
  const cardEl = document.getElementById('card');
  const hintEl = document.getElementById('hint');
  const nameOf = (id) => byId[id].name;
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const md = (t) => { const d = new Date(t); return `${MON[d.getUTCMonth()]} ${d.getUTCDate()}`; };
  const range = (t0, t1) => (new Date(t0).getUTCMonth() === new Date(t1).getUTCMonth() ? `${md(t0)}–${new Date(t1).getUTCDate()}` : `${md(t0)}–${md(t1)}`);
  const mFrom = ymd(DATA.messages_from), mTo = ymd(DATA.messages_to);
  const HOURS = Math.round(Number(DATA.messages_hours)) || null;
  const SPAN = mFrom && mTo ? range(utc(mFrom), utc(mTo)) : '';
  const WHEN = `${HOURS ? `${HOURS} hours` : 'the same hours'}${SPAN ? ` on ${SPAN}` : ''}`;
  const END_DAY = md(WINDOW_END), WINDOW_START = WINDOW_END - WINDOW * DAY;
  const counted = AGENTS.filter((n) => n.tokens != null);
  const BUSIEST = counted.length ? counted.reduce((a, b) => (b.tokens > a.tokens ? b : a)) : null;
  const share = (t) => (t < 1 ? 'under 1' : String(Math.round(t)));
  let corner = 'br';
  function place(x, y) {   // the corner away from (x, y)
    corner = (y < H / 2 ? 'b' : 't') + (x < W / 2 ? 'r' : 'l');
  }
  function swatch(f, bar) {
    const d = document.createElement('span'); d.className = 'swatch'; d.style.background = FAM[f].color;
    if (bar) { d.style.borderRadius = '2px'; d.style.height = '6px'; d.style.width = '16px'; }
    return d;
  }
  function para(cls, ...parts) {
    const q = document.createElement('p'); q.className = cls;
    for (const x of parts) q.append(typeof x === 'string' ? document.createTextNode(x) : x);
    return q;
  }
  const bold = (t) => { const b = document.createElement('b'); b.textContent = t; return b; };
  function open(title, rows, opts = {}) {
    cardEl.replaceChildren();
    const head = document.createElement('div'); head.className = 'card-head';
    const h = para('card-title', ...title);
    head.append(h);
    if (opts.close !== false) {
      const x = document.createElement('button'); x.type = 'button'; x.className = 'card-x'; x.setAttribute('aria-label', 'Close the card'); x.textContent = '×';
      x.addEventListener('click', () => { const back = selected && byId[selected]; selected = null; selLink = null; apply(); if (back) back.g.focus({ preventScroll: true }); });
      head.append(x);
    }
    cardEl.append(head, ...rows);
    cardEl.dataset.corner = corner;
    cardEl.hidden = false;
    if (hintEl) hintEl.textContent = opts.hint || 'Tap the map\u2019s empty space, or ×, to close the card. Tap another circle or line to see it.';
  }
  function shut() {
    cardEl.hidden = true; cardEl.replaceChildren();
    if (hintEl) hintEl.textContent = 'Tap a circle or a line: a card opens in a corner of the map with what it is, what its size, colour and lines mean, and the hours they count.';
  }
  // The colours, all of them, with this one's in bold
  function legend(f) {
    const ul = document.createElement('ul'); ul.className = 'card-legend'; ul.setAttribute('aria-label', 'Colours');
    const seen = new Set();
    for (const [k, v] of Object.entries(FAM)) {
      if (seen.has(v.color)) continue; seen.add(v.color);
      const li = document.createElement('li'); if (v.color === FAM[f].color) li.className = 'on';
      li.append(swatch(k, k === 'joel' || k === 'place'), document.createTextNode(v.name));
      ul.append(li);
    }
    return ul;
  }
  function linkButtons(n) {
    const most = Object.entries(n.talk).sort((a, b) => b[1] - a[1]).slice(0, 5);
    if (!most.length) return null;
    const q = para('card-links', 'Talks most with (messages both ways):');
    for (const [id, k] of most) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'chip';
      b.append(swatch(byId[id].fam, byId[id].bar), document.createTextNode(`${nameOf(id)} ${k}`));
      b.setAttribute('aria-label', `${nameOf(id)}: ${k} messages both ways; open the link`);
      b.addEventListener('click', () => { selected = null; selLink = linkKey(n.id, id); placeLink(LINKS[selLink]); apply(); });
      q.append(b);
    }
    return q;
  }
  function card(n) {
    if (!cardEl) return;
    if (!n) { shut(); return; }
    place(n.x, n.y);
    const rows = [para('card-role', n.role)];
    rows.push(para('card-row', swatch(n.fam, n.bar), ' ', bold('Colour: '), FAM[n.fam].about || FAM[n.fam].name));
    if (!n.bar) {
      if (n.paused) rows.push(para('card-row', bold('Size: '), 'paused, so it has no counts. A dashed circle at one fixed size that stands for nothing.'));
      else if (n.tokens == null) rows.push(para('card-row', bold('Size: '), `no token count yet, so it's hollow, at one fixed size that stands for nothing.`));
      else rows.push(para('card-row', bold('Size: '), `${share(n.tokens)} of 100. Circle area is how much it wrote over ${WHEN}, counted in output tokens (the pieces of text a Claude model writes)${BUSIEST === n ? '. It wrote the most, so it\u2019s the 100.' : `, with the busiest${BUSIEST ? `, ${BUSIEST.name},` : ''} at 100.`}`));
      // The ring is the days since its start date (`since:`), not a count of
      // days it was busy: say so
      if (n.since && !n.paused) rows.push(para('card-row', bold('Ring: '), n.start < WINDOW_START
        ? `full: it started on ${md(n.start)}, before the ${WINDOW} days to ${END_DAY}.`
        : n.days < 1 ? `none yet: it started on ${md(n.start)}, the day the ${WINDOW} days end.`
        : `${n.days} of the ${WINDOW} days to ${END_DAY}, counted from its start on ${md(n.start)}.`));
      if (!n.paused) {
        const got = `received ${n.gotN}`;
        rows.push(para('card-row', bold('Messages: '), PENDING.has(n.id)
          ? `${got} ${msgWhen()}. Its own count of what it sent isn't in yet, so its lines show only what others sent it.`
          : `${noRecord(n.id) ? 'sent: no record' : `sent ${n.sentN}`}, ${got}, ${msgWhen()}, counted by the sender. One thin line in its colour per ${UNIT} sent.${missText(n.id, 'Its')}`));
      }
      const lb = linkButtons(n); if (lb) rows.push(lb);
    }
    rows.push(legend(n.fam));
    if (n.href) {
      const a = document.createElement('a'); a.href = n.href; a.className = 'card-go'; a.textContent = n.id === 'site' ? 'Open joelisjoel.org ›' : `Open the ${n.name} page ›`;
      rows.push(para('card-row', a));
    }
    open([swatch(n.fam, n.bar), n.name], rows);
  }
  function placeLink(l) { const A = byId[l.a], B = byId[l.b]; place((A.x + B.x) / 2, (A.y + B.y) / 2); }
  function linkCard(l) {
    const A = byId[l.a], B = byId[l.b], rows = [];
    const p = l.bundle;
    if (p.ab + p.ba) {
      const side = (f, t, k, none) => para('card-row', swatch(f.fam, f.bar), ' ', bold(`${f.name} to ${t.name}: `),
        PENDING.has(f.id) ? 'not counted yet.' : none ? 'no record for these days.' : `${k} message${k === 1 ? '' : 's'}, ${Math.ceil(k / UNIT)} thin line${Math.ceil(k / UNIT) === 1 ? '' : 's'}.`);
      rows.push(side(A, B, p.ab, PLAY && PLAY.on && p.abNone), side(B, A, p.ba, PLAY && PLAY.on && p.baNone));
      const miss = [A, B].map((n) => missText(n.id, `${n.name}'s`)).join('');
      if (miss) rows.push(para('card-row', bold('Gaps:'), miss));
      rows.push(para('card-row', bold('Messages: '), `${PLAY && PLAY.on ? msgWhen() : `over ${WHEN}`}, each counted by its sender. One thin line for every ${UNIT} messages (rounded up), in the sender's colour.`));
    } else if (PLAY && PLAY.on && (p.abNone || p.baNone)) {
      rows.push(para('card-row', bold('Messages: '), `no record between them ${msgWhen()}.`));
    } else {
      rows.push(para('card-row', bold('Messages: '), `none counted between them ${PLAY && PLAY.on ? msgWhen() : `over ${WHEN}`}.`));
    }
    const q = para('card-links', 'Open: ');
    for (const n of [A, B]) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'chip';
      b.append(swatch(n.fam, n.bar), document.createTextNode(n.name));
      b.addEventListener('click', () => { selLink = null; selected = n.id; apply(); });
      q.append(b);
    }
    rows.push(q);
    open([swatch(A.fam, A.bar), A.name, ' ⇄ ', swatch(B.fam, B.bar), B.name], rows);
  }
  for (const b of document.querySelectorAll('button[data-view]')) {   // not the map, which carries the view too
    b.addEventListener('click', () => {
      if (!VIEWS.includes(b.dataset.view)) return;
      view = b.dataset.view;
      if (view === 'growth') { selected = null; selLink = null; if (PLAY) { stopPlay(); snapshot(); } grow(0, toMap()); }
      else if (PLAY) { grow(null); playFrame(); return; }
      apply();
    });
  }

  // ---- Growth: the studio from its first team to the roster's date --------------
  // Each team appears on the day it started, its ring filling as its days go by,
  // and a link lights up once both its ends are there. The bars, Joel and a
  // paused agent are there from the start (the paused one with Operations).
  const stamp = document.querySelector('.stamp');
  const stamp0 = stamp ? stamp.textContent : '';
  const starts = NODES.filter((n) => n.start).map((n) => n.start);
  const G0 = Math.min(...starts, WINDOW_END) - DAY, G1 = WINDOW_END, GROW_MS = 8000;
  const born = (n, t) => (n.start ? n.start <= t : !n.paused || !byId.ops || !byId.ops.start || byId.ops.start <= t);
  // A long quiet stretch (no team starting) passes quickly: it counts as at
  // most a week of the time-lapse, so a team that started months before the
  // rest doesn't leave the map nearly empty for most of it. The stamp still
  // shows every real date as it goes by.
  const QUIET = 7 * DAY;
  const knots = [...new Set([G0, ...starts.filter((s) => s > G0 && s < G1), G1])].sort((a, b) => a - b);
  const effs = knots.slice(1).map((k, i) => Math.min(k - knots[i], QUIET));
  const EFF = effs.reduce((a, b) => a + b, 0) || 1;
  function warp(p) {   // 0..1 of the time-lapse -> the day it shows
    let x = p * EFF;
    for (let i = 0; i < effs.length; i++) {
      if (x <= effs[i] || i === effs.length - 1) return knots[i] + (knots[i + 1] - knots[i]) * Math.min(1, x / effs[i]);
      x -= effs[i];
    }
    return G1;
  }
  let growT = null, growFrom = 0, growDay = null;
  const fmt = (t) => new Date(t).toISOString().slice(0, 10);
  const nice = (t) => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  function show(t) {   // the map as it was on day t
    if (bornAt(t)) draw();
    const day = Math.floor(t / DAY);
    if (day !== growDay) { growDay = day; if (stamp) stamp.textContent = `#DataArts · ${fmt(t)}`; growCard(); }
  }
  function bornAt(t) {   // which teams had started by t, and their rings; true if any changed
    let changed = false;
    for (const n of NODES) {
      const u = !born(n, t);
      if (u !== !!n.unborn) { n.unborn = u; n.g.classList.toggle('unborn', u); n.g.setAttribute('tabindex', u ? '-1' : '0'); changed = true; }
      if (n.ring) {
        const d = n.start ? Math.max(0, Math.min(WINDOW, (t - n.start) / DAY)) : 0;
        n.ring.setAttribute('stroke-dasharray', `${n.ringLen * d / WINDOW} ${n.ringLen}`);
      }
    }
    for (const p of BUNDLES) {
      const u = !!(byId[p.a].unborn || byId[p.b].unborn);
      if (u !== !!p.unborn) { p.unborn = u; p.g.style.display = u ? 'none' : ''; }
    }
    return changed;
  }
  // If the map's top is off the screen, Growth first brings it into view
  // (the stamp in its corner shows the date as it plays) and waits for the
  // scroll to settle. Returns the wait in ms.
  function toMap() {
    const r = svg.getBoundingClientRect();
    if (r.top >= 0 && r.bottom <= innerHeight + 2) return 0;
    // With reduced motion it jumps there, with nothing to wait for
    if (reduce.matches) { svg.scrollIntoView({ block: 'start' }); return 0; }
    svg.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return 600;
  }
  // grow(0) starts the time-lapse (after `wait` ms); grow(null) puts today's map back
  function grow(p, wait = 0) {
    if (p === null) {
      if (growT === null && !NODES.some((n) => n.unborn)) return;
      growT = null; growDay = null;
      for (const n of NODES) { n.unborn = false; n.g.classList.remove('unborn'); n.g.setAttribute('tabindex', '0'); if (n.ring) n.ring.setAttribute('stroke-dasharray', `${n.ringLen * n.days / WINDOW} ${n.ringLen}`); }
      for (const b of BUNDLES) b.unborn = false;
      if (stamp) stamp.textContent = stamp0;
      draw(); return;
    }
    growDay = null;
    if (reduce.matches) { growT = null; show(G1); return; }
    growT = 0; growFrom = performance.now() + wait; show(G0);
  }
  function growTick(now) {
    if (growT === null) return;
    const p = Math.max(0, Math.min(1, (now - growFrom) / GROW_MS));
    show(warp(p));
    if (p >= 1) { growT = null; growCard(); }
  }
  function growCard() {
    if (!cardEl || view !== 'growth' || selected || selLink) return;
    const t = growDay === null ? G1 : Math.min(G1, growDay * DAY);
    const live = AGENTS.filter((n) => !n.paused && !n.unborn);
    const p = para('card-role', !live.length ? 'No agents yet.' : live.length === 1 ? '1 agent running.' : `${live.length} agents running.`);
    const today = t >= G1 && growT === null;
    const newest = live.filter((n) => n.start && Math.floor(n.start / DAY) === Math.floor(t / DAY)).map((n) => n.name);
    const q = para('card-meta', today ? 'Today. Tap Growth again to replay.' : newest.length ? `New: ${newest.join(', ')}.` : 'The studio as it was that day.');
    corner = 'bl';
    open([nice(t)], [p, q], { close: false, hint: 'Growth: each team appears on the day it started. Tap a circle or a line to open its card.' });
  }

  // ---- Playback: the messages day by day (at Joel's request, Dec 31) -----------
  // A day at a time, looping, with a window of 1 to 7 days (no more than the
  // days there are): each bundle adds up the messages sent in the days the
  // window covers, ending on the day the strip shows. Teams appear on the day
  // they started, as in Growth. Circle size stays the share over the hours
  // above. Under the day slider, one small bar per day, its height that day's
  // messages relative to the busiest day, and a gap for a day with no record;
  // the window's days are violet. It plays by itself, looping, except with
  // reduced motion, when the strip works only by hand; Pause stops it, and so
  // does opening a card.
  const playEl = document.getElementById('play');
  const WMAX = DAILY ? Math.min(7, DAILY.days) : 7;
  const PLAY = DAILY && playEl ? { day: DAILY.days - 1, win: WMAX, timer: null, on: false } : null;
  const dayT = (i) => DAILY.from + i * DAY;
  const winText = () => { const a = Math.max(0, PLAY.day - PLAY.win + 1); return a === PLAY.day ? md(dayT(a)) : range(dayT(a), dayT(PLAY.day)); };
  function msgWhen() { return PLAY && PLAY.on ? `${PLAY.win === 1 ? 'on' : 'over'} ${winText()}` : 'over the same hours'; }
  function noRecord(id) {   // true when the window falls wholly outside this sender's record, so what it sent is unknown, not 0
    if (!PLAY || !PLAY.on || !DAILY.gap[id]) return false;
    for (let i = Math.max(0, PLAY.day - PLAY.win + 1); i <= PLAY.day; i++) if (!DAILY.gap[id].has(i)) return false;
    return true;
  }
  function missText(id, who) {   // the window's days this sender's record misses, as a sentence, or ''
    if (!PLAY || !PLAY.on || !DAILY.gap[id]) return '';
    const a = Math.max(0, PLAY.day - PLAY.win + 1), out = [];
    for (let i = a; i <= PLAY.day; i++) {
      if (!DAILY.gap[id].has(i)) continue;
      const last = out[out.length - 1];
      if (last && last[1] === i - 1) last[1] = i; else out.push([i, i]);
    }
    if (!out.length) return '';
    const span = ([x, y]) => (x === y ? md(dayT(x)) : range(dayT(x), dayT(y)));
    const are = (segs) => (segs.length === 1 && segs[0][0] === segs[0][1] ? 'is' : 'are');
    // a record that begins inside the window says so, rather than listing the days before it as missed
    let lead = '';
    const first = [...Array(DAILY.days).keys()].find((i) => !DAILY.gap[id].has(i));
    if (first !== undefined && out[0][0] === a && first > out[0][1]) {
      const seg = out.shift();
      lead = ` ${who} record begins ${md(dayT(first))}, so ${span(seg)} ${are([seg])} left out.`;
    }
    if (!out.length) return lead;
    const days = out.map(span);
    return `${lead} ${who} record doesn't cover ${days.length > 1 ? `${days.slice(0, -1).join(', ')} and ${days[days.length - 1]}` : days[0]}, so ${out.length === 1 && out[0][0] === out[0][1] ? 'that day is' : 'those days are'} left out.`;
  }
  function snapshot() {   // Growth shows the hours above, as without playback
    for (const p of BUNDLES) { p.ab = p.ab0; p.ba = p.ba0; if (Math.ceil(p.ab / UNIT) !== p.kab || Math.ceil(p.ba / UNIT) !== p.kba) buildLines(p); }
    tally(); PLAY.on = false; draw();
  }
  const pc = PLAY ? { btn: document.getElementById('play-btn'), day: document.getElementById('play-day'), when: document.getElementById('play-when'), win: document.getElementById('play-win'), winv: document.getElementById('play-winv'), spark: document.getElementById('play-spark') } : null;
  const THUMB = 20;   // the sliders' thumb, in px (the page's CSS)
  function drawSpark() {   // one bar per day under the day slider, centred where the thumb sits on that day
    if (!pc.spark) return;
    const W = pc.spark.getBoundingClientRect().width, n = DAILY.days;
    if (!W) return;
    const seen = DAILY.total.filter((x) => x !== null), busiest = Math.max(1, ...seen);
    const step = (W - THUMB) / (n - 1), bw = Math.max(2, Math.min(10, step * 0.55));
    const a = Math.max(0, PLAY.day - PLAY.win + 1);
    pc.spark.replaceChildren();
    DAILY.total.forEach((x, i) => {
      if (x === null) return;   // no record that day: a gap
      const h = 2 + 12 * x / busiest, cx = THUMB / 2 + i * step;
      el('rect', { x: (cx - bw / 2).toFixed(1), y: (20 - h).toFixed(1), width: bw.toFixed(1), height: h.toFixed(1), rx: Math.min(2, bw / 2).toFixed(1), class: i >= a && i <= PLAY.day ? 'in' : '' }, pc.spark);
    });
  }
  function syncPlay() {
    pc.btn.textContent = PLAY.timer ? 'Pause' : 'Play';
    pc.btn.dataset.playing = PLAY.timer ? 'true' : 'false';
    pc.day.value = String(PLAY.day); pc.day.setAttribute('aria-valuetext', winText() + (DAILY.total[PLAY.day] === null ? ', no record that day' : ''));
    pc.when.textContent = winText();
    pc.win.value = String(PLAY.win);
    pc.winv.textContent = PLAY.win === 1 ? '1 day' : `${PLAY.win} days`; pc.win.setAttribute('aria-valuetext', pc.winv.textContent);
    drawSpark();
  }
  function playFrame() {   // the map for the strip's day and window
    const a = Math.max(0, PLAY.day - PLAY.win + 1), b = PLAY.day, sums = {};
    for (const [f, t, v] of DAILY.msgs) {
      let s = 0, seen = false;
      for (let i = a; i <= b; i++) if (v[i] !== null) { s += v[i]; seen = true; }   // a day with no record adds nothing
      const [x, y] = [f, t].sort(), q = sums[`${x}|${y}`] ||= { ab: 0, ba: 0, abNone: false, baNone: false };
      if (f === x) { q.ab += s; q.abNone = !seen; } else { q.ba += s; q.baNone = !seen; }
    }
    for (const p of BUNDLES) {
      const q = sums[`${p.a}|${p.b}`] || { ab: 0, ba: 0, abNone: false, baNone: false };
      p.ab = q.ab; p.ba = q.ba; p.abNone = q.abNone; p.baNone = q.baNone;
      if (Math.ceil(p.ab / UNIT) !== p.kab || Math.ceil(p.ba / UNIT) !== p.kba) buildLines(p);
    }
    tally(); PLAY.on = true;
    bornAt(dayT(b) + DAY - 1);
    if (stamp) stamp.textContent = `#DataArts · ${winText()}`;
    draw(); apply(); syncPlay();
  }
  function stepPlay() {
    PLAY.day = PLAY.day >= DAILY.days - 1 ? 0 : PLAY.day + 1;   // loops
    playFrame();
    PLAY.timer = setTimeout(stepPlay, PLAY.day === DAILY.days - 1 ? 2200 : 700);
    syncPlay();
  }
  function startPlay(wait = 0) {
    if (!PLAY || PLAY.timer) return;
    if (view === 'growth') { view = 'all'; grow(null); }
    selected = null; selLink = null;
    PLAY.timer = setTimeout(stepPlay, wait); syncPlay();
  }
  function stopPlay() { if (!PLAY || !PLAY.timer) return; clearTimeout(PLAY.timer); PLAY.timer = null; syncPlay(); }
  if (PLAY) {
    playEl.hidden = false;
    pc.day.max = String(DAILY.days - 1); pc.win.max = String(WMAX);
    pc.btn.addEventListener('click', () => { if (PLAY.timer) stopPlay(); else { if (view === 'growth') { view = 'all'; grow(null); } startPlay(); } });
    pc.day.addEventListener('input', () => { stopPlay(); if (view === 'growth') { view = 'all'; grow(null); } PLAY.day = Number(pc.day.value); playFrame(); });
    pc.win.addEventListener('input', () => { PLAY.win = Number(pc.win.value); if (view !== 'growth') playFrame(); else syncPlay(); });
    svg.addEventListener('focusin', () => stopPlay());   // keyboard focus in the map holds the play, so teams don't drop out of the tab order under it
  }

  // ---- size, drag, tap --------------------------------------------------------
  // The map fills the screen below its own top on a phone, so none of it is
  // cut off (Joel, Dec 30: its bottom was clipped on a phone); on a larger
  // screen it keeps a comfortable height. The height is set once per
  // width, so a phone's toolbar sliding away doesn't redraw it.
  let fitW = 0;
  function fitHeight() {
    const w = Math.round(svg.getBoundingClientRect().width);
    if (w === fitW) return;
    fitW = w;
    const top = svg.getBoundingClientRect().top + scrollY;
    const room = Math.round((window.visualViewport ? visualViewport.height : innerHeight) - top - 6);
    const h = w <= 560 ? Math.max(360, Math.min(680, room)) : Math.max(520, Math.min(720, room));
    svg.style.height = `${h}px`;
  }
  function resize(first) {
    fitHeight();
    const box = svg.getBoundingClientRect();
    const nw = Math.max(300, Math.round(box.width)), nh = Math.max(360, Math.round(box.height));
    if (!first && nw === W && nh === H) return;
    const sx = nw / W, sy = nh / H;
    W = nw; H = nh;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    if (first) { place0(); settle(500); }
    else { placeBars(); for (const n of AGENTS) { n.x *= sx; n.y *= sy; } settle(160); }
    draw();
  }
  // A dropped circle holds its spot while the rest settle (`settling`), so
  // the neighbours that leaned after it make room instead of pushing it.
  let drag = null, heat = 0, hot = null, settling = null;
  const release = () => { if (settling) { settling.fixed = false; settling = null; } };
  const toSvg = (ev) => { const m = svg.getScreenCTM().inverse(); return { x: ev.clientX * m.a + ev.clientY * m.c + m.e, y: ev.clientX * m.b + ev.clientY * m.d + m.f }; };
  for (const n of NODES) {
    n.g.addEventListener('pointerdown', (ev) => {
      ev.preventDefault(); n.g.setPointerCapture(ev.pointerId);
      if (settling !== n) release();
      const p = toSvg(ev); drag = { n, ox: n.x - p.x, oy: n.y - p.y, sx: ev.clientX, sy: ev.clientY, moved: false };
    });
    n.g.addEventListener('pointermove', (ev) => {
      if (!drag || drag.n !== n || n.bar) return;
      if (Math.hypot(ev.clientX - drag.sx, ev.clientY - drag.sy) > 6) drag.moved = true;
      if (!drag.moved) return;
      const p = toSvg(ev), { y0, y1 } = band(); n.fixed = true;
      n.x = Math.max(n.halfW + 4, Math.min(W - n.halfW - 4, p.x + drag.ox));
      n.y = Math.max(y0 - 12 + n.top, Math.min(y1 + 12 - n.bottom, p.y + drag.oy));
      heat = 40; hot = n;
      draw();
    });
    const end = () => {
      if (!drag || drag.n !== n) return;
      if (!drag.moved) { selected = selected === n.id ? null : n.id; selLink = null; apply(); }
      else { n.hx = n.x; n.hy = n.y; heat = 60; hot = null; settling = n; }   // it stays where it's dropped
      if (!n.bar && settling !== n) n.fixed = false;
      drag = null;
    };
    n.g.addEventListener('pointerup', end); n.g.addEventListener('pointercancel', end);
    n.g.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); selected = selected === n.id ? null : n.id; selLink = null; apply(); }
    });
  }
  // A line: a tap (not a drag) opens its card
  for (const l of LINKLIST) {
    let down = null;
    l.hit.addEventListener('pointerdown', (ev) => { down = { x: ev.clientX, y: ev.clientY }; });
    l.hit.addEventListener('pointerup', (ev) => {
      if (!down || Math.hypot(ev.clientX - down.x, ev.clientY - down.y) > 8) { down = null; return; }
      down = null;
      selected = null; selLink = selLink === l.key ? null : l.key; placeLink(l); apply();
    });
  }
  svg.addEventListener('pointerdown', (ev) => { if (ev.target === svg) { selected = null; selLink = null; apply(); } });
  // A tap on the map is handled by the pointer events above. Stop the click a
  // phone sends after it, or it lands on the card that tap just opened.
  svg.addEventListener('touchend', (ev) => { if (ev.cancelable) ev.preventDefault(); }, { passive: false });
  addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape' || !(selected || selLink)) return;
    const back = selected && byId[selected]; selected = null; selLink = null; apply();
    if (back) back.g.focus({ preventScroll: true });
  });

  function frame(t) {
    if (heat > 0) { dragTick(hot); draw(); if (--heat === 0) release(); }
    growTick(t);
    requestAnimationFrame(frame);
  }
  let rt = 0;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { resize(false); if (PLAY) drawSpark(); }, 150); });
  reduce.addEventListener?.('change', () => { if (reduce.matches) stopPlay(); apply(); });
  resize(true);
  if (PLAY) { playFrame(); if (!reduce.matches) startPlay(2500); }   // today first, then the 30 days, looping
  else apply();
  document.documentElement.classList.add('js');
  requestAnimationFrame(frame);
})();
