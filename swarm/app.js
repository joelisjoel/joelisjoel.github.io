// The studio as a swarm (/swarm/): who makes the videos on this site and who
// talks to whom, from the studio's own roster (_data/swarm.yml, which the page
// carries as a JSON data block, #swarm-data: one line there adds a team).
// The look follows Daemon Swarm (github.com/tangemicioglu/daemon-swarm, MIT),
// a map of a computer's processes: round nodes coloured by family, a ring for
// how busy each one is, dashed for what isn't running, gold diamonds for
// shared places, arrows for which way things flow, and the same views. No
// code is taken from it; this file draws the studio with plain SVG.
// Views: Families, Channels, Traffic, All, and Growth, the studio growing
// from its first team to the roster's date, each team appearing on the day it
// started (Dec 30, after Joel's desk note; with reduced motion it shows today).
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
  const FAM = {};
  for (const [k, f] of Object.entries(DATA.families || {})) FAM[k] = { name: String(f.name), color: /^#[0-9a-f]{6}$/i.test(f.color) ? f.color : '#eef0ff', role: f.role };
  const NODES = (DATA.nodes || []).filter((r) => r && r.id && FAM[r.fam]).map((r) => ({
    id: String(r.id), fam: r.fam, kind: r.kind === 'person' || r.kind === 'place' ? r.kind : undefined,
    label: Array.isArray(r.label) && r.label.length ? r.label.map(String) : [String(r.name || r.id)],
    name: String(r.name || r.id), paused: r.paused === true, since: ymd(r.since),
    role: String(r.role || (FAM[r.fam].role || '').replace('{name}', r.name || r.id)),
    href: typeof r.href === 'string' && r.href.startsWith('/') && !r.href.startsWith('//') ? r.href : undefined,
  }));
  const ids = new Set(NODES.map((n) => n.id));
  const has = (id) => ids.has(id);
  // The flows: [from, to, both ways?], from the families, so a new team needs no
  // change here. Every running team works with Operations both ways; the craft
  // teams feed every project; Visual's own site changes and every project's go
  // through Quality to the site; projects send videos to Distribution, which
  // makes Joel's post kits.
  const ofFam = (f) => NODES.filter((n) => n.fam === f && !n.paused && !n.kind).map((n) => n.id);
  const PROJECTS = ofFam('project'), CRAFTS = ofFam('craft');
  const TEAMS = NODES.filter((n) => !n.kind && !n.paused && n.id !== 'ops').map((n) => n.id);
  const PAUSED = NODES.filter((n) => !n.kind && n.paused).map((n) => n.id);
  const EDGES = [
    ['joel', 'desk', true], ['desk', 'ops', true],
    ...TEAMS.map((t) => ['ops', t, true]), ...PAUSED.map((t) => ['ops', t, true, 'paused']),
    ...CRAFTS.flatMap((c) => PROJECTS.map((p) => [c, p, false])),
    ['visual', 'quality', false],
    ...PROJECTS.map((p) => [p, 'quality', false]), ['quality', 'site', false], ['site', 'joel', false],
    ...PROJECTS.map((p) => [p, 'dist', false]), ['dist', 'posts', false], ['joel', 'posts', false],
  ].filter(([a, b]) => has(a) && has(b) && a !== b).map(([a, b, both, note]) => ({ a, b, both, paused: note === 'paused' }));

  const byId = Object.fromEntries(NODES.map((n) => [n.id, n]));
  for (const n of NODES) { n.nb = new Set(); }
  for (const e of EDGES) { byId[e.a].nb.add(e.b); byId[e.b].nb.add(e.a); }
  for (const n of NODES) {
    n.degree = n.nb.size;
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
  const defs = el('defs', {}, svg);
  const glow = el('filter', { id: 'glow', x: '-60%', y: '-60%', width: '220%', height: '220%' }, defs);
  el('feGaussianBlur', { stdDeviation: '4', result: 'b' }, glow);
  const merge = el('feMerge', {}, glow);
  el('feMergeNode', { in: 'b' }, merge); el('feMergeNode', { in: 'SourceGraphic' }, merge);
  const marker = (id, color) => {
    const m = el('marker', { id, viewBox: '0 0 10 10', refX: '9', refY: '5', markerWidth: '7', markerHeight: '7', orient: 'auto-start-reverse' }, defs);
    el('path', { d: 'M0,0 L10,5 L0,10 z', fill: color }, m);
  };
  marker('ah', 'rgba(238,240,255,0.55)');
  for (const [k, f] of Object.entries(FAM)) marker(`ah-${k}`, f.color);

  const gHull = el('g', { class: 'hulls' }, svg);
  const gEdge = el('g', { class: 'edges' }, svg);
  const gDots = el('g', { class: 'dots' }, svg);
  const gNode = el('g', { class: 'nodes' }, svg);

  // Sizes follow the screen a little, so a phone's map isn't all circles.
  const box0 = svg.getBoundingClientRect();
  const S = Math.max(0.74, Math.min(1, Math.min(box0.width || 360, box0.height || 560) / 620));
  const radius = (n) => S * (n.kind === 'place' ? 13 : n.paused ? 12 : 8 + 4 * Math.sqrt(n.degree));
  const hulls = {};
  for (const f of ['hub', 'craft', 'project']) {
    const g = el('g', { class: 'hull', opacity: '0.13' }, gHull);
    hulls[f] = el('path', { fill: FAM[f].color, stroke: FAM[f].color, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, g);
  }
  for (const e of EDGES) {
    e.line = el('line', { class: 'edge' + (e.paused ? ' paused' : '') }, gEdge);
    e.dots = [];
  }
  for (const n of NODES) {
    n.r = radius(n);
    const c = FAM[n.fam].color;
    const g = n.g = el('g', { class: `node ${n.kind || 'agent'}${n.paused ? ' paused' : ''}`, tabindex: '0', role: 'button' }, gNode);
    g.setAttribute('aria-label', `${n.label.join(' ')}: ${n.role}`);
    el('circle', { class: 'hit', r: String(Math.max(22, n.r + 8)) }, g);   // 44 px to tap, at least
    if (n.kind === 'place') {
      const s = n.r;
      el('path', { class: 'body', d: `M0,${-s} L${s},0 L0,${s} L${-s},0 z`, fill: c, filter: 'url(#glow)' }, g);
    } else if (n.paused) {
      el('circle', { class: 'body', r: String(n.r), fill: 'none', stroke: c, 'stroke-width': '1.6', 'stroke-dasharray': '3 3' }, g);
    } else {
      el('circle', { class: 'body', r: String(n.r), fill: c, 'fill-opacity': n.kind === 'person' ? '1' : '0.9', filter: 'url(#glow)' }, g);
      if (n.since) {
        const rr = n.r + 4.5, len = 2 * Math.PI * rr;
        el('circle', { class: 'track', r: String(rr) }, g);
        n.ring = el('circle', { class: 'ring', r: String(rr), stroke: c, 'stroke-dasharray': `${len * n.days / WINDOW} ${len}`, transform: 'rotate(-90)' }, g);
        n.ringLen = len;
      }
    }
    const t = el('text', { class: 'label', 'text-anchor': 'middle' }, g);
    n.label.forEach((line, i) => { const s = el('tspan', { x: '0', dy: i ? '1.15em' : '0' }, t); s.textContent = line; });
    n.labelY = n.r + (n.days ? 20 : 16);
    t.setAttribute('y', String(n.labelY));
  }
  // Each node's footprint for the layout: its circle and ring, and its label
  // as a row of small circles, so no label lands on another node or label.
  for (const n of NODES) {
    const b = n.g.querySelector('.label').getBBox();
    const h = Math.max(10, b.height), k = Math.max(1, Math.ceil(b.width / h));
    n.foot = [[0, 0, n.r + (n.days ? 7 : 4)]];
    for (let i = 0; i < k; i++) n.foot.push([b.x + (i + 0.5) * (b.width / k), b.y + h / 2, h / 2 + 2]);
    n.halfW = Math.max(n.r + 8, b.width / 2 + 2); n.bottom = b.y + h + 2; n.top = n.r + (n.days ? 8 : 4);
  }

  // ---- layout: a small force simulation, seeded so it settles the same way ----
  let W = Math.max(300, Math.round(box0.width || 360)), H = Math.max(420, Math.round(box0.height || 560));
  let seed = 7;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const famOrder = ['joel', 'place', 'hub', 'craft', 'project', 'out'];
  function place0() {
    const cx = W / 2, cy = H / 2;
    NODES.forEach((n, i) => {
      const a = (famOrder.indexOf(n.fam) / famOrder.length) * 2 * Math.PI + rand() * 0.9;
      const d = Math.min(W, H) * (0.18 + 0.22 * rand());
      n.x = cx + Math.cos(a) * d * (W / Math.min(W, H)) * 0.8;
      n.y = cy + Math.sin(a) * d * (H / Math.min(W, H)) * 0.8;
      n.vx = 0; n.vy = 0;
    });
    byId.ops.x = cx; byId.ops.y = cy;
  }
  const pairs = EDGES.map((e) => [byId[e.a], byId[e.b]]);
  function tick(alpha) {
    const L = Math.sqrt((W * H) / NODES.length) * 0.8, REP = L * L * 0.9;
    for (let i = 0; i < NODES.length; i++) {
      const p = NODES[i];
      for (let j = i + 1; j < NODES.length; j++) {
        const q = NODES[j];
        let dx = q.x - p.x, dy = q.y - p.y; let d2 = dx * dx + dy * dy;
        if (d2 < 1) { dx = rand() - 0.5; dy = rand() - 0.5; d2 = 1; }
        const d = Math.sqrt(d2);
        let f = REP / d2;
        const fx = (dx / d) * f, fy = (dy / d) * f;
        p.vx -= fx; p.vy -= fy; q.vx += fx; q.vy += fy;
      }
    }
    for (const [p, q] of pairs) {
      const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1;
      const k = (d - L) * 0.05, fx = (dx / d) * k, fy = (dy / d) * k;
      p.vx += fx; p.vy += fy; q.vx -= fx; q.vy -= fy;
    }
    const cent = {};
    for (const n of NODES) { const c = cent[n.fam] ||= { x: 0, y: 0, k: 0 }; c.x += n.x; c.y += n.y; c.k++; }
    for (const n of NODES) {
      const c = cent[n.fam];
      if (c.k > 1 && !n.paused) { n.vx += (c.x / c.k - n.x) * 0.03; n.vy += (c.y / c.k - n.y) * 0.03; }
      n.vx += (W / 2 - n.x) * 0.012; n.vy += (H / 2 - n.y) * 0.012 * (W / H);
    }
    for (const n of NODES) {
      if (n.fixed) { n.vx = n.vy = 0; continue; }
      n.vx *= 0.55; n.vy *= 0.55;
      n.x += n.vx * alpha; n.y += n.vy * alpha;
    }
    separate();
  }
  // Pushes footprints apart until none overlap (a few passes a tick), then
  // keeps every node and its label inside the map.
  function separate() {
    const GAP = 3;
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < NODES.length; i++) {
        const p = NODES[i];
        for (let j = i + 1; j < NODES.length; j++) {
          const q = NODES[j];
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
      for (const n of NODES) {
        n.x = Math.max(n.halfW + 4, Math.min(W - n.halfW - 4, n.x));
        n.y = Math.max(n.top + 4, Math.min(H - n.bottom - 4, n.y));
      }
    }
  }
  function settle(steps) { for (let s = 0; s < steps; s++) tick(1 - (s / steps) * 0.9); fit(); }
  // Stretches the settled map to fill its frame (the stamp keeps the top-left
  // corner), then clears any overlap the stretch made.
  function fit() {
    const xs = NODES.map((n) => n.x), ys = NODES.map((n) => n.y);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const hw = Math.max(...NODES.map((n) => n.halfW)), tp = Math.max(...NODES.map((n) => n.top)), bt = Math.max(...NODES.map((n) => n.bottom));
    const lo = { x: hw + 8, y: tp + 24 }, hi = { x: W - hw - 8, y: H - bt - 8 };
    const kx = (hi.x - lo.x) / Math.max(x1 - x0, 1), ky = (hi.y - lo.y) / Math.max(y1 - y0, 1);
    for (const n of NODES) { n.x = lo.x + (n.x - x0) * kx; n.y = lo.y + (n.y - y0) * ky; }
    separate();
    home();
  }
  const home = () => { for (const n of NODES) { n.hx = n.x; n.hy = n.y; } };
  // While a circle is dragged: its neighbours lean after it, everyone else
  // eases back to their place, and nothing overlaps.
  function dragTick(dragged) {
    for (const n of NODES) {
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
  function draw() {
    for (const n of NODES) n.g.setAttribute('transform', `translate(${n.x.toFixed(1)},${n.y.toFixed(1)})`);
    for (const e of EDGES) {
      const p = byId[e.a], q = byId[e.b];
      const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
      const pa = p.r + (p.days ? 8 : 4), qa = q.r + (q.days ? 9 : 5);
      e.x1 = p.x + ux * pa; e.y1 = p.y + uy * pa; e.x2 = q.x - ux * qa; e.y2 = q.y - uy * qa;
      e.line.setAttribute('x1', e.x1.toFixed(1)); e.line.setAttribute('y1', e.y1.toFixed(1));
      e.line.setAttribute('x2', e.x2.toFixed(1)); e.line.setAttribute('y2', e.y2.toFixed(1));
    }
    for (const f of Object.keys(hulls)) {
      const ns = NODES.filter((n) => n.fam === f && !n.paused && !n.unborn);
      if (!ns.length) { hulls[f].setAttribute('d', ''); continue; }
      const pad = Math.max(...ns.map((n) => n.r)) + 16;
      hulls[f].setAttribute('d', hullPath(ns.map((n) => [n.x, n.y])));
      hulls[f].setAttribute('stroke-width', String(pad * 2));
    }
  }

  // ---- views (as Daemon Swarm's: one map, several ways to read it) -------------
  const VIEWS = ['families', 'channels', 'traffic', 'growth', 'all'];
  let view = 'all', selected = null;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  function apply() {
    svg.dataset.view = view;
    if (view !== 'growth') grow(null);
    const showEdges = view !== 'families', arrows = view === 'traffic' || view === 'all' || view === 'growth';
    const sel = selected && byId[selected];
    for (const e of EDGES) {
      const on = !sel || e.a === selected || e.b === selected;
      const fam = sel ? FAM[sel.fam] && sel.fam : null;
      e.line.style.display = showEdges && !e.unborn ? '' : 'none';
      e.line.classList.toggle('dim', !on);
      e.line.classList.toggle('hot', !!sel && on);
      if (sel && on) e.line.style.stroke = FAM[fam].color; else e.line.style.stroke = '';
      const m = arrows ? `url(#${sel && on ? `ah-${fam}` : 'ah'})` : '';
      if (m) { e.line.setAttribute('marker-end', m); if (e.both) e.line.setAttribute('marker-start', m); else e.line.removeAttribute('marker-start'); }
      else { e.line.removeAttribute('marker-end'); e.line.removeAttribute('marker-start'); }
    }
    for (const n of NODES) n.g.classList.toggle('dim', !!sel && n.id !== selected && !sel.nb.has(n.id));
    gHull.style.opacity = view === 'channels' || view === 'traffic' ? '0.35' : '1';
    for (const b of document.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed', String(b.dataset.view === view));
    dotsOn = arrows && !reduce.matches;
    gDots.style.display = dotsOn ? '' : 'none';
    if (view === 'growth' && !sel) growCard(); else card(sel);
  }
  const cardEl = document.getElementById('card');
  function card(n) {
    if (!cardEl) return;
    cardEl.replaceChildren();
    const h = document.createElement('p'); h.className = 'card-title';
    const p = document.createElement('p'); p.className = 'card-role';
    if (!n) {
      h.textContent = 'Tap a circle';
      p.textContent = 'to see what that agent does and who it works with. Drag one to move it.';
      cardEl.append(h, p); return;
    }
    const dot = document.createElement('span'); dot.className = 'swatch'; dot.style.background = FAM[n.fam].color;
    h.append(dot, document.createTextNode(n.label.join(' ')));
    p.textContent = n.role;
    cardEl.append(h, p);
    const meta = document.createElement('p'); meta.className = 'card-meta';
    const bits = [FAM[n.fam].name];
    if (n.since) bits.push(n.days >= WINDOW ? `running all ${WINDOW} days` : n.days < 1 ? 'started today' : n.days === 1 ? `running 1 of the ${WINDOW} days` : `running ${n.days} of the ${WINDOW} days`);
    if (n.paused) bits.push('paused');
    bits.push(`works with ${[...n.nb].map((id) => byId[id].label.join(' ')).join(', ')}`);
    meta.textContent = bits.join(' · ');
    cardEl.append(meta);
    if (n.href) {
      const a = document.createElement('a'); a.href = n.href; a.textContent = n.id === 'site' ? 'Home page ›' : 'See the project ›';
      const q = document.createElement('p'); q.append(a); cardEl.append(q);
    }
  }
  for (const b of document.querySelectorAll('[data-view]')) {
    b.addEventListener('click', () => {
      if (!VIEWS.includes(b.dataset.view)) return;
      view = b.dataset.view;
      if (view === 'growth') { selected = null; grow(0, toMap()); }
      apply();
    });
  }

  // ---- Growth: the studio from its first team to the roster's date --------------
  // Each team appears on the day it started, its ring filling as its days go by,
  // and a link lights up once both its ends are there. The places, Joel and a
  // paused agent are there from the start (the paused one with Operations).
  const stamp = document.querySelector('.stamp');
  const stamp0 = stamp ? stamp.textContent : '';
  const starts = NODES.filter((n) => n.start).map((n) => n.start);
  const G0 = Math.min(...starts, WINDOW_END) - DAY, G1 = WINDOW_END, GROW_MS = 8000;
  const born = (n, t) => (n.start ? n.start <= t : !n.paused || !byId.ops || !byId.ops.start || byId.ops.start <= t);
  let growT = null, growFrom = 0, growDay = null;
  const fmt = (t) => new Date(t).toISOString().slice(0, 10);
  const nice = (t) => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  function show(t) {   // the map as it was on day t
    let changed = false;
    for (const n of NODES) {
      const u = !born(n, t);
      if (u !== !!n.unborn) { n.unborn = u; n.g.classList.toggle('unborn', u); n.g.setAttribute('tabindex', u ? '-1' : '0'); changed = true; }
      if (n.ring) {
        const d = n.start ? Math.max(0, Math.min(WINDOW, (t - n.start) / DAY)) : 0;
        n.ring.setAttribute('stroke-dasharray', `${n.ringLen * d / WINDOW} ${n.ringLen}`);
      }
    }
    for (const e of EDGES) {
      const u = !!(byId[e.a].unborn || byId[e.b].unborn);
      if (u !== !!e.unborn) { e.unborn = u; e.line.style.display = u ? 'none' : ''; }
    }
    if (changed) draw();
    const day = Math.floor(t / DAY);
    if (day !== growDay) { growDay = day; if (stamp) stamp.textContent = `#DataArts · ${fmt(t)}`; growCard(); }
  }
  // On a phone the buttons sit below the map, so Growth first brings the
  // map's top into view (the stamp in its corner shows the date as it plays)
  // and waits for the scroll to settle. Returns the wait in ms.
  function toMap() {
    if (reduce.matches) return 0;
    const r = svg.getBoundingClientRect();
    if (r.top >= 0 && r.bottom <= innerHeight + 2) return 0;
    svg.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return 600;
  }
  // grow(0) starts the time-lapse (after `wait` ms); grow(null) puts today's map back
  function grow(p, wait = 0) {
    if (p === null) {
      if (growT === null && !NODES.some((n) => n.unborn)) return;
      growT = null; growDay = null;
      for (const n of NODES) { n.unborn = false; n.g.classList.remove('unborn'); n.g.setAttribute('tabindex', '0'); if (n.ring) n.ring.setAttribute('stroke-dasharray', `${n.ringLen * n.days / WINDOW} ${n.ringLen}`); }
      for (const e of EDGES) e.unborn = false;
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
    show(G0 + (G1 - G0) * p);
    if (p >= 1) { growT = null; growCard(); }
  }
  function growCard() {
    if (!cardEl || view !== 'growth' || selected) return;
    const t = growDay === null ? G1 : Math.min(G1, growDay * DAY);
    const live = NODES.filter((n) => !n.kind && !n.paused && !n.unborn);
    const h = document.createElement('p'); h.className = 'card-title'; h.textContent = nice(t);
    const p = document.createElement('p'); p.className = 'card-role';
    p.textContent = !live.length ? 'No agents yet.' : live.length === 1 ? '1 agent running.' : `${live.length} agents running.`;
    const q = document.createElement('p'); q.className = 'card-meta';
    const today = t >= G1 && growT === null;
    const newest = live.filter((n) => n.start && Math.floor(n.start / DAY) === Math.floor(t / DAY)).map((n) => n.name);
    q.textContent = today ? 'Today. Tap Growth again to replay.' : newest.length ? `New: ${newest.join(', ')}.` : 'The studio as it was that day.';
    cardEl.replaceChildren(h, p, q);
  }

  // ---- traffic dots: one per direction, moving the way the work flows ----------
  let dotsOn = false;
  for (const e of EDGES) {
    if (e.paused) continue;
    const dirs = e.both ? [1, -1] : [1];
    for (const dir of dirs) {
      const c = el('circle', { r: '2.2', class: 'dot', fill: FAM[byId[dir > 0 ? e.a : e.b].fam].color }, gDots);
      e.dots.push({ c, dir, phase: rand() });
    }
  }
  function moveDots(t) {
    for (const e of EDGES) {
      const on = (!selected || e.a === selected || e.b === selected) && !e.unborn;
      for (const d of e.dots) {
        const len = Math.hypot(e.x2 - e.x1, e.y2 - e.y1);
        const p = ((t / 1000) * (60 / Math.max(len, 1)) + d.phase) % 1;
        const u = d.dir > 0 ? p : 1 - p;
        d.c.setAttribute('cx', (e.x1 + (e.x2 - e.x1) * u).toFixed(1));
        d.c.setAttribute('cy', (e.y1 + (e.y2 - e.y1) * u).toFixed(1));
        d.c.style.opacity = on ? String(Math.sin(Math.PI * p) * 0.95) : '0';
      }
    }
  }

  // ---- size, drag, tap --------------------------------------------------------
  function resize(first) {
    const box = svg.getBoundingClientRect();
    const nw = Math.max(300, Math.round(box.width)), nh = Math.max(420, Math.round(box.height));
    if (!first && nw === W && nh === H) return;
    const sx = nw / W, sy = nh / H;
    W = nw; H = nh;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    if (first) { place0(); settle(500); }
    else { for (const n of NODES) { n.x *= sx; n.y *= sy; } settle(160); }
    draw();
  }
  let drag = null, heat = 0, hot = null;
  const toSvg = (ev) => { const m = svg.getScreenCTM().inverse(); return { x: ev.clientX * m.a + ev.clientY * m.c + m.e, y: ev.clientX * m.b + ev.clientY * m.d + m.f }; };
  for (const n of NODES) {
    n.g.addEventListener('pointerdown', (ev) => {
      ev.preventDefault(); n.g.setPointerCapture(ev.pointerId);
      const p = toSvg(ev); drag = { n, ox: n.x - p.x, oy: n.y - p.y, sx: ev.clientX, sy: ev.clientY, moved: false };
    });
    n.g.addEventListener('pointermove', (ev) => {
      if (!drag || drag.n !== n) return;
      if (Math.hypot(ev.clientX - drag.sx, ev.clientY - drag.sy) > 6) drag.moved = true;
      if (!drag.moved) return;
      const p = toSvg(ev); n.fixed = true;
      n.x = Math.max(n.halfW + 4, Math.min(W - n.halfW - 4, p.x + drag.ox)); n.y = Math.max(n.top + 4, Math.min(H - n.bottom - 4, p.y + drag.oy));
      heat = 40; hot = n;
    });
    const end = () => {
      if (!drag || drag.n !== n) return;
      if (!drag.moved) { selected = selected === n.id ? null : n.id; apply(); }
      else { n.hx = n.x; n.hy = n.y; heat = 60; hot = null; }   // it stays where it's dropped
      n.fixed = false; drag = null;
    };
    n.g.addEventListener('pointerup', end); n.g.addEventListener('pointercancel', end);
    n.g.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); selected = selected === n.id ? null : n.id; apply(); }
      if (ev.key === 'Escape') { selected = null; apply(); }
    });
  }
  svg.addEventListener('pointerdown', (ev) => { if (ev.target === svg) { selected = null; apply(); } });

  function frame(t) {
    if (heat > 0) { dragTick(hot); draw(); heat--; }
    growTick(t);
    if (dotsOn) moveDots(t);
    requestAnimationFrame(frame);
  }
  let rt = 0;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => resize(false), 150); });
  reduce.addEventListener?.('change', apply);
  resize(true);
  apply();
  if (dotsOn) moveDots(0);
  document.documentElement.classList.add('js');
  requestAnimationFrame(frame);
})();
