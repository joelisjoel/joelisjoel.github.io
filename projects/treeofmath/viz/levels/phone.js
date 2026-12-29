// copy of style/viz/20261229b/phone/phone.js in joelisjoel/Saga @ 3760ccf (private repo); don't edit here
// Viz phone view · 20261229b (style/viz/20261229b/phone/phone.js)
//
// A tree, one level on screen at a time, for phones. Joel, Dec 28, on Left to
// Solve's tree: thin lines aren't natural tap targets, he expects a round node
// for each entity, the pop-up should show the nesting, and "navigating these
// complex visualizations on a phone is taxing and difficult". The rules are in
// README.md, "Phone-first".
//
// Lifted from Left to Solve's phone draft of the tree of math (Dec 28, staging
// 10d2ce3), with its data taken out: the arch of up to eight nodes, "+N more",
// the path, the rows, Find, an address per level and the bar by the thumb.
//
// A plain ES module with no build step: copy it next to the page and say where
// it came from in its first line. The page owns its data and its words; it
// hands this module its tree through a few small functions (see phoneView).
// Text goes into the page with textContent only, never innerHTML. No
// third-party code, no network requests: it works under default-src 'self'.

const NS = 'http://www.w3.org/2000/svg';
const W = 390, PX = W / 2, PY = 322, MOST = 8, SHOW = 6;   // up to eight nodes on a level; past that, six and "+N more"
const GROUND = '#0a0e20', BG = '#000103';
const css = (name, fallback) => (getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback);

/**
 * The house's five review states, with a shape as well as a colour, so no state
 * rests on colour alone (Visual and Left to Solve, Dec 28): flagged is hollow,
 * vetted has a light rim. Colours come from viz-kit.css's --vz-state-* when
 * the page has them.
 * @returns {{id: string, label: string, color: string, mark: 'fill'|'hollow'|'rim'}[]}
 */
export function reviewStates() {
  return [
    { id: 'open', label: 'open', color: css('--vz-state-open', '#e8b35a'), mark: 'fill' },
    { id: 'flag', label: 'flagged', color: css('--vz-state-flag', '#ff5f64'), mark: 'hollow' },
    { id: 'proved', label: 'proved, not vetted', color: css('--vz-state-proved', '#7fe0a6'), mark: 'fill' },
    { id: 'vetted', label: 'proved and vetted', color: css('--vz-state-vetted', '#1f8f57'), mark: 'rim' },
    { id: 'known', label: 'known before', color: css('--vz-state-known', '#b3c4ff'), mark: 'fill' },
  ];
}
const rim = () => css('--vz-state-rim', '#c8f5d8');

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const svg = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v)); if (parent) parent.append(e); return e; };
const fmt = (n) => n.toLocaleString('en-US');
/** 940, 9.4k, 94k: a count short enough for the inside of a node. */
export const brief = (n) => (n < 1000 ? String(n) : n < 9950 ? (n / 1000).toFixed(1).replace('.0', '') + 'k' : Math.round(n / 1000) + 'k');

function words(s, max, lines) {                  // a label in at most so many lines
  const out = [''];
  for (const w of String(s).split(/\s+/)) {
    const l = out[out.length - 1];
    if (!l) out[out.length - 1] = w; else if ((l + ' ' + w).length <= max) out[out.length - 1] = l + ' ' + w; else out.push(w);
  }
  const cut = out.slice(0, lines).map((l) => (l.length > max + 2 ? l.slice(0, max + 1) + '…' : l));
  if (out.length > lines && !cut[lines - 1].endsWith('…')) cut[lines - 1] = cut[lines - 1].slice(0, max) + '…';
  return cut;
}
function label(g, x, y, s, size, max, lines, cls) {
  words(s, max, lines).forEach((l, i) => { const t = svg('text', { x: x.toFixed(1), y: (y + i * size * 1.18).toFixed(1), 'font-size': size, 'text-anchor': 'middle' }, g); if (cls) t.setAttribute('class', cls); t.textContent = l; });
}
const arcD = (x, y, r, u0, u1) => {
  const a = (u) => [x + r * Math.sin(u * 2 * Math.PI), y - r * Math.cos(u * 2 * Math.PI)], [p, q] = [a(u0), a(u1)];
  return `M${p[0].toFixed(1)} ${p[1].toFixed(1)}A${r} ${r} 0 ${u1 - u0 > 0.5 ? 1 : 0} 1 ${q[0].toFixed(1)} ${q[1].toFixed(1)}`;
};

/** A ring round a node: one arc per state, as long as its share; flagged hollow, vetted rimmed. */
export function ring(g, x, y, r, tally, states, w) {
  const n = tally.reduce((a, b) => a + b, 0);
  if (!n) return;
  let u = 0;
  tally.forEach((s, q) => {
    if (!s) return;
    const u0 = u; u += s / n;
    const one = (col, sw) => svg(s === n ? 'circle' : 'path', s === n ? { cx: x, cy: y, r, fill: 'none', stroke: col, 'stroke-width': sw } : { d: arcD(x, y, r, u0, u), fill: 'none', stroke: col, 'stroke-width': sw }, g);
    const st = states[q];
    if (st.mark === 'rim') { one(rim(), w); one(st.color, w * 0.5); }   // every arc as wide as the rest: only its length speaks (20261229b, Left to Solve)
    else if (st.mark === 'hollow') { one(st.color, w); one(GROUND, Math.max(1, w - 3)); }
    else one(st.color, w);
  });
}
/** A dot for one thing in one state. */
export function dot(g, x, y, r, st) {
  if (st.mark === 'hollow') { const sw = Math.min(3, r * 0.4); return svg('circle', { cx: x, cy: y, r: r - sw / 2, fill: BG, stroke: st.color, 'stroke-width': sw }, g); }   // the stroke scales, so a small key mark stays hollow (20261229b, Left to Solve)
  if (st.mark === 'rim') return svg('circle', { cx: x, cy: y, r, fill: st.color, stroke: rim(), 'stroke-width': 2 }, g);
  return svg('circle', { cx: x, cy: y, r, fill: st.color }, g);
}

function arch(m) {                              // m places, evenly spaced along a tall arch over the node they grow from
  if (m === 1) return [[PX, PY - 180]];
  const H = m < 4 ? 190 : 262, pts = Array.from({ length: 201 }, (_, i) => { const a = Math.PI * (0.965 - 0.93 * i / 200); return [PX + 156 * Math.cos(a), PY - 14 - H * Math.sin(a)]; });
  const run = [0]; for (let i = 1; i < pts.length; i++) run.push(run[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return Array.from({ length: m }, (_, i) => { const want = run[200] * i / (m - 1); return pts[run.findIndex((x) => x >= want - 1e-6)]; });
}

/**
 * The tree, one level at a time.
 * @param {object} o
 * @param {any} o.root  the top of the tree
 * @param {(n: any) => any[] | null} o.kids  a node's children, in the data's order; [] or null for a leaf
 * @param {(n: any) => any | null} o.up  a node's parent (null for the root)
 * @param {(n: any) => string} o.key  a stable address for the node: '' for the root, then lowercase words, digits, "-", "/" and ":"
 * @param {(key: string) => any | null} o.byKey  the node at an address, or null
 * @param {(n: any) => string} o.name  its name, as the data writes it
 * @param {(n: any) => number} o.size  how much it holds (a node's radius grows with its square root)
 * @param {{label: string, color: string, mark: string}[]} o.states  e.g. reviewStates()
 * @param {(n: any) => number[]} o.tally  for a node: how many of its things are in each state
 * @param {(n: any) => number} o.state  for a leaf: its state's index
 * @param {(n: any) => string} [o.kind]  the eyebrow over its name: "Field", "Topic", "Problem"
 * @param {(n: any) => string} [o.line]  one line under its name: "22,199 problems, in 212 parts"
 * @param {(n: any, box: HTMLElement) => void} [o.more]  adds the piece's own lines under the key (links, "grows from")
 * @param {(g: SVGGElement, n: any, at: {x: number, y: number}) => void} [o.leaf]  draws a leaf's own level (its pieces); default: one big dot
 * @param {(g: SVGGElement, n: any, at: {x: number, y: number, r: number}) => void} [o.mark]  draws something more on a leaf's dot in the arch
 *   (a stalk for its recorded work, say); the key must name what it shows (20261229b)
 * @param {(n: any) => string} [o.note]  a leaf row's note on the right ("23,908 pieces"); default: none (20261229b)
 * @param {(q: string) => any[]} [o.search]  Find: nodes whose name holds q, biggest first; default: a walk of the whole tree
 * @param {string} o.title  the piece's name, for the tab's title
 * @param {{stage: SVGSVGElement, path: HTMLElement, about: HTMLElement, find: HTMLInputElement,
 *          rows: HTMLElement, more: HTMLButtonElement, up: HTMLButtonElement, top: HTMLButtonElement,
 *          findButton: HTMLButtonElement}} o.els
 * @returns {{go: (n: any) => void, show: (n: any) => void, readonly cur: any, root: any,
 *            pathOf: (n: any) => any[], kidsOf: (n: any) => any[], byKey: (key: string) => any, key: (n: any) => string}}
 */
export function phoneView(o) {
  const { root, up, key, byKey, name, size, states, els } = o;
  const kidsOf = (n) => o.kids(n) || [];
  const kind = o.kind || (() => '');
  const line = o.line || ((n) => fmt(size(n)));
  const big = new WeakMap();
  const bySize = (n) => { if (!big.has(n)) { const ks = kidsOf(n); big.set(n, ks.map((_, i) => i).sort((a, b) => size(ks[b]) - size(ks[a]) || a - b)); } return big.get(n); };
  const pathOf = (n) => { const out = []; for (; n; n = up(n)) out.unshift(n); return out; };
  const leafy = (n) => !kidsOf(n).length;
  let cur = root, page = 0, shown = 30;

  function stage(from) {
    const S = els.stage, n = cur;
    S.textContent = '';
    const g = svg('g', { class: 'in' }, S);
    if (from) g.style.transformOrigin = `${from[0]}px ${from[1]}px`;
    if (leafy(n)) {
      svg('path', { class: 'twig', d: `M${PX} 372V${PY}`, stroke: 'var(--vz-phone-twig)', 'stroke-width': 5 }, g);
      if (o.leaf) o.leaf(g, n, { x: PX, y: PY }); else dot(g, PX, PY, 24, states[o.state(n)]);
      return;
    }
    const ks = kidsOf(n), order = bySize(n), per = order.length <= MOST ? MOST : SHOW, pages = Math.ceil(order.length / per);
    const pick = order.slice(page * per, page * per + per).sort((a, b) => a - b), m = pick.length + (pages > 1 ? 1 : 0);
    const most = Math.max(...pick.map((i) => size(ks[i])), 1), spots = arch(m);
    svg('path', { class: 'twig', d: `M${PX} 372V${PY}`, stroke: 'var(--vz-state-known)', 'stroke-width': 12 }, g);
    const twigs = svg('g', { class: 'twigs' }, g), tops = svg('g', {}, g);
    spots.forEach(([x, y], i) => {
      const isMore = i === pick.length, c = isMore ? null : ks[pick[i]], leaf = c && leafy(c);
      const r = isMore ? 22 : leaf ? 12 : 15 + 13 * Math.sqrt(size(c) / most);
      const w = isMore ? 1.2 : leaf ? 1.6 : Math.max(1.4, 11 * Math.sqrt(size(c) / Math.max(size(n), 1)));
      const t = svg('path', { class: 'twig', d: `M${PX} ${PY - 20}C${PX} ${PY - 90} ${x} ${y + 95} ${x} ${y}`, fill: 'none', stroke: 'var(--vz-phone-twig)', 'stroke-width': w.toFixed(1) }, twigs);
      const node = svg('g', { class: 'node', tabindex: 0, role: 'button' }, tops);
      svg('circle', { class: 'halo', cx: x, cy: y, r: Math.max(27, r + 5).toFixed(1), fill: 'transparent', stroke: 'transparent', 'stroke-width': 1.5 }, node);
      if (isMore) {
        t.setAttribute('stroke-dasharray', '3 4');
        node.dataset.more = '1';
        node.setAttribute('aria-label', `Show the next ${SHOW}, page ${page + 2 > pages ? 1 : page + 2} of ${pages}`);
        svg('circle', { cx: x, cy: y, r, fill: BG, stroke: 'var(--vz-state-known)', 'stroke-dasharray': '3 4' }, node);
        const tx = svg('text', { x, y: y + 4, 'font-size': 12, 'font-weight': 600, 'text-anchor': 'middle' }, node);
        tx.textContent = '+' + brief(order.length - pick.length);
        label(node, x, y + 38, 'more', 11.5, 13, 1, 'muted');
        return;
      }
      node.dataset.i = String(pick[i]);
      node.setAttribute('aria-label', `${name(c)}, ${leaf ? states[o.state(c)].label : line(c)}`);
      if (leaf) { dot(node, x, y, r, states[o.state(c)]); if (o.mark) o.mark(node, c, { x, y, r }); }
      else {
        svg('circle', { cx: x, cy: y, r: r.toFixed(1), fill: GROUND }, node);
        ring(node, x, y, r, o.tally(c), states, 5);
        const tx = svg('text', { x, y: y + 4.5, 'font-size': r > 21 ? 13 : 11, 'font-weight': 600, 'text-anchor': 'middle' }, node);
        tx.textContent = brief(size(c));
      }
      label(node, Math.min(W - 47, Math.max(47, x)), y + r + 15, name(c), 11.5, 13, 2);
    });
    svg('circle', { cx: PX, cy: PY, r: 27, fill: GROUND }, g);
    ring(g, PX, PY, 27, o.tally(n), states, 5);
    const tx = svg('text', { x: PX, y: PY + 5, 'font-size': 14, 'font-weight': 700, 'text-anchor': 'middle' }, g);
    tx.textContent = brief(size(n));
    for (const t of S.querySelectorAll('text')) {          // a long label moves in from the edge
      const b = t.getBBox(), d = Math.max(3 - b.x, 0) || Math.min(W - 3 - b.x - b.width, 0);
      if (d) t.setAttribute('x', String(+t.getAttribute('x') + d));
    }
  }

  function mini(n) {
    const s = svg('svg', { width: 20, height: 20, viewBox: '0 0 20 20', 'aria-hidden': 'true' });
    if (leafy(n)) dot(s, 10, 10, 6, states[o.state(n)]); else ring(s, 10, 10, 7, o.tally(n), states, 4);
    return s;
  }
  function row(n, where) {
    const li = el('li'), b = el('button');
    b.type = 'button'; b.dataset.key = key(n);
    const txt = el('span', null, name(n));
    if (where) txt.append(el('small', null, where));
    b.append(mini(n), txt, el('em', null, leafy(n) ? (o.note ? o.note(n) : '') : fmt(size(n))));
    li.append(b);
    return li;
  }
  function walk(q) {                               // Find without the piece's own search: every node, breadth first
    const hit = [], todo = [root];
    for (let i = 0; i < todo.length && i < 200000; i++) { const n = todo[i]; if (n !== root && name(n).toLowerCase().includes(q)) hit.push(n); todo.push(...kidsOf(n)); }
    return hit.sort((a, b) => size(b) - size(a));
  }
  function rows() {
    const q = els.find.value.trim().toLowerCase(), R = els.rows, M = els.more;
    R.textContent = '';
    if (q.length > 1) {
      const hit = (o.search || walk)(q);
      if (!hit.length) R.append(el('li', 'line', 'Nothing by that name.'));
      for (const n of hit.slice(0, shown)) R.append(row(n, pathOf(n).slice(1, -1).map(name).join(' › ')));
      M.hidden = hit.length <= shown; M.textContent = `Show more of ${fmt(hit.length)}`;
      return;
    }
    const ks = kidsOf(cur), order = bySize(cur);
    for (const i of order.slice(0, shown)) R.append(row(ks[i]));
    M.hidden = order.length <= shown; M.textContent = `Show more of ${fmt(order.length)}`;
  }
  function about() {
    const n = cur, A = els.about;
    A.textContent = '';
    A.append(el('p', 'kind', kind(n)), el('h1', null, name(n)), el('p', 'line', leafy(n) ? states[o.state(n)].label.replace(/^./, (c) => c.toUpperCase()) : line(n)));
    if (!leafy(n)) {
      const t = o.tally(n), bar = el('div', 'bar'), keys = el('ul', 'key');
      bar.setAttribute('aria-hidden', 'true');
      t.forEach((s, q) => {
        if (!s) return;
        const st = states[q], piece = el('i', st.mark);
        piece.style.flex = String(s); piece.style.setProperty('--c', st.color);
        bar.append(piece);
        const li = el('li'), m = svg('svg', { width: 12, height: 12, viewBox: '0 0 12 12', 'aria-hidden': 'true' });
        dot(m, 6, 6, 4.5, st);
        li.append(m, el('b', null, fmt(s)), document.createTextNode(' ' + st.label));
        keys.append(li);
      });
      A.append(bar, keys);
    }
    if (o.more) o.more(n, A);
  }
  function path() {
    const P = els.path, ps = pathOf(cur);
    P.textContent = '';
    for (const n of ps) {
      const li = el('li');
      const b = n === cur ? el('b') : el('button');
      if (n === cur) b.setAttribute('aria-current', 'page'); else { b.type = 'button'; b.dataset.key = key(n); }
      b.append(el('small', null, kind(n)), document.createTextNode(name(n)));
      li.append(b); P.append(li);
    }
    P.scrollLeft = 1e5;
    const parent = up(cur);
    els.up.hidden = !parent;
    if (parent) els.up.textContent = '‹ ' + name(parent);
    els.top.hidden = !parent || !up(parent);       // one level down, Up already goes to the top
  }
  // was: where this level was left (page, rows shown, Find's words, scroll), so Back returns to the same place (20261229b, Left to Solve)
  function show(n, from, was) {
    const pages = Math.max(1, Math.ceil(kidsOf(n).length / (kidsOf(n).length <= MOST ? MOST : SHOW)));
    cur = n; page = Math.min(was?.page || 0, pages - 1); shown = was?.shown || 30; els.find.value = was?.find || '';
    path(); stage(from); about(); rows();
    scrollTo(0, was?.y || 0);
    document.title = n === root ? o.title : `${name(n)} · ${o.title}`;
  }
  const find = (k) => byKey(k) || root;
  // Each level is an address, so the phone's own back gesture goes up (and a link opens the level)
  const go = (n, from) => {
    history.replaceState({ page, shown, find: els.find.value, y: scrollY }, '');   // remember where this level was left
    history.pushState(null, '', n === root ? location.pathname + location.search : '#' + encodeURI(key(n)));
    show(n, from);
  };
  const fromHash = (e) => { let k = ''; try { k = decodeURI(location.hash.slice(1)); } catch (err) { /* a broken address opens the top */ } show(find(k), null, e && e.state); };
  history.scrollRestoration = 'manual';   // show() puts the scroll back itself
  addEventListener('popstate', fromHash);

  const tap = (e) => {
    const g = e.target.closest('.node');
    if (!g) return;
    if (g.dataset.more) { page = (page + 1) % Math.ceil(kidsOf(cur).length / SHOW); stage(); return; }
    const c = g.querySelector('circle:not(.halo)') || g.querySelector('circle');
    go(kidsOf(cur)[+g.dataset.i], [+c.getAttribute('cx'), +c.getAttribute('cy')]);
  };
  els.stage.addEventListener('click', tap);
  els.stage.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(e); } });
  for (const box of [els.path, els.rows]) box.addEventListener('click', (e) => { const b = e.target.closest('[data-key]'); if (b) go(find(b.dataset.key)); });
  els.up.addEventListener('click', () => { const p = up(cur); if (p) go(p); });
  els.top.addEventListener('click', () => go(root));
  els.findButton.addEventListener('click', () => { els.find.scrollIntoView({ block: 'center' }); els.find.focus({ preventScroll: true }); });
  let wait = 0;
  els.find.addEventListener('input', () => { clearTimeout(wait); shown = 30; wait = setTimeout(rows, 140); });
  els.more.addEventListener('click', () => { shown += 60; rows(); });
  // Leaving the page (a link out, a reload) keeps the place too, for when the visitor comes back
  addEventListener('pagehide', () => history.replaceState({ page, shown, find: els.find.value, y: scrollY }, ''));
  fromHash({ state: history.state });

  return { go, show, get cur() { return cur; }, root, pathOf, kidsOf, byKey, key };
}
