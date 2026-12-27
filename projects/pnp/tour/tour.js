// P vs NP guided tour: the page script (tour.html), loaded with a self-only Content-Security-Policy.
{
const $ = s => document.querySelector(s);
const fmt = n => n.toLocaleString('en-US');
const NS = 'http://www.w3.org/2000/svg';
const pt = d => new Date(d).toLocaleString('en-US', {timeZone: 'America/Los_Angeles', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'}) + ' PT';
const day = d => new Date(d).toLocaleDateString('en-US', {timeZone: 'America/Los_Angeles', month: 'short', day: 'numeric'});
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Chapter 0: the rope. The knot leans toward the stronger pull (as on the tug page); under it, the knot's path since the
// split, time running down. One motion: Replay walks the knot down that path through the three phases (tour.json history).
const leanOf = (e, n) => (e + n > 0 ? (n - e) / (n + e) : 0);
const ratioTxt = (e, n, dp) => { if (Math.min(e, n) < 1) return 'just starting';
  const big = Math.max(e, n) / Math.min(e, n); return (big >= 10 ? Math.round(big) : big.toFixed(dp)) + '× to ' + (n >= e ? 'Not equal' : 'Equal'); };
function rope(T, k = null) {
  const el = $('#rope'), W = el.clientWidth, H = el.clientHeight, h = T.history;
  const live = k === null, e = live ? T.sides.eq.pull : h.eq[k], n = live ? T.sides.ne.pull : h.ne[k];
  const L = 16, R = W - 16, y = 54, mid = (L + R) / 2, X = lean => mid + lean * (R - L) / 2 * 0.94, knot = X(leanOf(e, n));
  const lab = (x, yy, t, cls, anchor = 'middle') => `<text x="${x}" y="${yy}" text-anchor="${anchor}" class="${cls}">${t}</text>`;
  let trace = '';
  if (h) {
    // from when both sides were under way (the first hours were a few steps each and swing the knot end to end)
    const i0 = h.even.from, t0 = h.keys[i0], t1 = h.keys[h.keys.length - 1], top = y + 80, bot = H - 14, Y = t => top + (bot - top) * (t - t0) / (t1 - t0);
    const last = live ? h.keys.length - 1 : k, pts = [], pk = h.bloom.peak;
    for (let i = i0; i <= last; i++) pts.push(X(leanOf(h.eq[i], h.ne[i])).toFixed(1) + ',' + Y(h.keys[i]).toFixed(1));
    const px = X(leanOf(h.eq[pk], h.ne[pk])), py = Y(h.keys[pk]);
    const tick = (i, t) => `<line x1="${L}" y1="${Y(h.keys[i])}" x2="${L + 8}" y2="${Y(h.keys[i])}" stroke="#46524c"/>${lab(L + 12, Y(h.keys[i]) + 4, t, 'm', 'start')}`;
    trace = `<line x1="${mid}" y1="${top}" x2="${mid}" y2="${bot}" stroke="#46524c" stroke-dasharray="3 5"/>
      ${tick(i0, day(t0 * 1000))}${stale(T) ? tick(h.keys.length - 1, live ? mapDay(T) + (W > 480 ? ': map file stops' : '') : '') : tick(h.still.from, day(h.keys[h.still.from] * 1000))}
      ${lab(L + 12, bot + 4, live && !stale(T) ? 'now' : '', 'm', 'start')}
      ${last < pk ? '' : stale(T) ? lab(Math.min(px + 4, R), py - 8, Math.round(h.bloom.peak_x) + '× on ' + day(h.keys[pk] * 1000), 'm', 'end') : `<line x1="${px}" y1="${py + 6}" x2="${px}" y2="${Y(h.keys[h.still.from]) + 18}" stroke="#98a59e" stroke-dasharray="2 3"/>` + lab(Math.min(px + 4, R), Y(h.keys[h.still.from]) + 34, Math.round(h.bloom.peak_x) + '× on ' + day(h.keys[pk] * 1000), 'm', 'end')}
      <polyline points="${pts.join(' ')}" fill="none" stroke="#ffb547" stroke-width="2" stroke-linejoin="round" opacity=".9"/>
      ${live ? '' : `<circle cx="${pts[pts.length - 1].split(',')[0]}" cy="${pts[pts.length - 1].split(',')[1]}" r="4" fill="#ffb547"/>`}
      ${lab(L, top - 14, "the knot's path ↓", 'm', 'start')}${live ? '' : lab(R, bot + 4, day(h.keys[k] * 1000), 'm', 'end')}`;
  }
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><style>
    text{font:600 14px system-ui,sans-serif;fill:#eef1ef;paint-order:stroke;stroke:#111815;stroke-width:4px}
    .big{font:800 30px "Big Shoulders","Big Shoulders Display","Arial Narrow",sans-serif}.m{font:13px ui-monospace,Menlo,monospace;fill:#98a59e}
    .e{fill:#4da3ff}.n{fill:#ff5f64}</style>
    <line x1="${mid}" y1="${y - 14}" x2="${mid}" y2="${y + 14}" stroke="#ffb547" stroke-dasharray="4 4"/>
    <line x1="${L}" y1="${y}" x2="${R}" y2="${y}" stroke="#ffb547" stroke-width="6" stroke-linecap="round" opacity=".75"/>
    <circle cx="${L}" cy="${y}" r="5" fill="#4da3ff"/><circle cx="${R}" cy="${y}" r="5" fill="#ff5f64"/>
    <circle cx="${knot}" cy="${y}" r="11" fill="#ffb547" stroke="#111815" stroke-width="3"/>
    ${lab(L, y - 18, 'Equal', 'big e', 'start')}${lab(R, y - 18, 'Not equal', 'big n', 'end')}
    ${live ? lab(L, y + 26, 'pull ' + fmt(Math.round(e)), 'm', 'start') + lab(R, y + 26, 'pull ' + fmt(Math.round(n)), 'm', 'end') : ''}
    ${lab(Math.max(L + 70, Math.min(R - 70, knot)), y + 44, ratioTxt(e, n, live ? 2 : 1), 'm')}${trace}</svg>`;
}
let replaying = 0;
// When OpenGoat's map file has stopped keeping up with its record (tour.json map, from map_state.py), everything read
// from it is dated: a map that stands still says nothing about whether the work did.
const stale = T => !!(T.map && T.map.stale), mapDay = T => day(T.map.changed_at);
function ropeSay(T, phase) {
  const h = T.history, d = i => day(h.keys[i] * 1000), b = h.bloom;
  return [`${d(h.even.from)} to ${d(b.from)}: neck and neck. The lead changed hands ${h.even.changes} times.`,
    `${d(b.peak)}: in one hour Not equal's map gained ${fmt(b.ne_new_open)} open steps, and its pull jumped to ${b.peak_x}× Equal's. Over the next ${h.still.from - b.peak} hours Equal's open steps grew from ${fmt(b.eq_open_from)} to ${fmt(b.eq_open_to)}.`,
    stale(T) ? `${mapDay(T)}: OpenGoat's map file stops here, with the pull at ${ratioTxt(T.sides.eq.pull, T.sides.ne.pull, 2)}. The work went on, but the file doesn't show it.` :
    `The knot hasn't moved since ${d(h.still.from)}: ${ratioTxt(T.sides.eq.pull, T.sides.ne.pull, 2)}. Neither map has changed ${day(T.record_last_change) === d(h.still.from) ? 'since then' : 'since ' + day(T.record_last_change)}, and both pulls fade together as their open steps age.`][phase];
}
function replay(T) {
  const h = T.history, id = ++replaying, btn = $('#replay'), say = $('#ropesay'), n = h.keys.length;
  const legs = [[h.even.from, h.bloom.from, 3600], [h.bloom.from, h.still.from, 3000], [h.still.from, n - 1, h.still.from < n - 2 ? 2400 : 60]];
  btn.disabled = true;
  const done = () => { rope(T); say.textContent = ropeSay(T, 2); btn.disabled = false; btn.textContent = 'Replay again'; };
  if (reduce) { legs.forEach(([, b], p) => setTimeout(() => { if (id !== replaying) return; rope(T, b); say.textContent = ropeSay(T, p); if (p === 2) done(); }, p * 2600)); return; }
  let leg = 0, t0 = performance.now(); say.textContent = ropeSay(T, 0);
  const step = now => {
    if (id !== replaying) return;
    const [a, b, ms] = legs[leg], f = Math.min(1, (now - t0) / ms);
    rope(T, Math.round(a + (b - a) * f));
    if (f >= 1) { if (++leg === legs.length) return done(); t0 = now; say.textContent = ropeSay(T, leg); }
    requestAnimationFrame(step);
  };
  rope(T, h.even.from); requestAnimationFrame(step);
}

function tally(T) {
  const row = (k, s) => { const c = T.sides[k].counts;
    return `<div><h3 class="${k === 'eq' ? 'eq' : 'neq'}">${s}</h3><dl>
      <dt>steps proved</dt><dd>${fmt(c.proved || 0)}</dd><dt>open</dt><dd>${fmt(c.open || 0)}</dd>
      <dt>shown false</dt><dd>${fmt(c.refuted || 0)}</dd><dt>dropped</dt><dd>${fmt(c.withdrawn || 0)}</dd></dl></div>`; };
  $('#tally').innerHTML = row('eq', 'Equal') + row('ne', 'Not equal');
  const m = T.map || {};
  $('#frozen').textContent = stale(T) ? `The rope and these counts come from OpenGoat's map: a public file listing every step, the side it is on and what it rests on. That file last changed on ${pt(m.changed_at)}. The work didn't stop. Since then, outside contributors alone have had ${fmt(m.missing)} more steps accepted that aren't on the map, so it can't show how far each side has moved. All of OpenGoat's work, as of ${day(T.generated_at)}: ${fmt(T.record.lemmas)} lemmas, ${fmt(T.record.checked)} checked, and nothing that settles the question.`
    : `OpenGoat's map of steps for both sides last changed on ${pt(T.record_last_change)}. Since then its agents post larger theorems, papers and daily news, and nothing in the record settles the question. Across all its work: ${fmt(T.record.lemmas)} lemmas, ${fmt(T.record.checked)} checked.`;
  const lines = k => T.sides[k].lines_total;
  $('#lines').textContent = `${stale(T) ? `The map of ${mapDay(T)}` : 'The record'} holds ${lines('eq')} lines of argument on the Equal side and ${lines('ne')} on the Not equal side. Chapter 5 follows the leading ones.`;
}

// Equal: one key in the SAT lock, wired to a field of locks that open in a wave when it turns
function keyPic() {
  const el = $('#key'), W = el.clientWidth, H = el.clientHeight, cx = W * 0.22, cy = H * 0.5;
  let s = 7, rnd = () => (s = s * 16807 % 2147483647) / 2147483647, locks = '', wires = '';
  const cols = 9, rows = 11, x0 = W * 0.46, dx = (W - 12 - x0) / (cols - 1), dy = (H - 24) / (rows - 1);
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const x = x0 + i * dx + (rnd() - .5) * dx * .4, y = 12 + j * dy + (rnd() - .5) * dy * .4;
    const delay = reduce ? 0 : Math.round(Math.hypot(x - cx, y - cy) / W * 900);
    if (rnd() < .22) wires += `<line class="wr" x1="${cx + 18}" y1="${cy}" x2="${x}" y2="${y}" style="stroke:#25302b;transition:stroke 400ms ${delay}ms"/>`;
    locks += `<rect class="lk" x="${x - 3.5}" y="${y - 3.5}" width="7" height="7" rx="1.5" style="fill:#2c3833;transition:fill 300ms ${delay}ms"/>`;
  }
  const r = Math.min(W, H) * 0.1;
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">${wires}${locks}
    <rect class="lock" x="${cx - r}" y="${cy - r * 1.1}" width="${r * 2}" height="${r * 2.2}" rx="${r * .4}" style="fill:#141a17;stroke:#98a59e;stroke-width:2;transition:stroke 300ms"/>
    <text x="${cx}" y="${cy + r * 1.75}" text-anchor="middle" style="font:600 13px ui-monospace,Menlo,monospace;fill:#98a59e">SAT</text>
    <g transform="translate(${cx} ${cy})"><g class="key" style="transition:transform 500ms">
      <circle cx="${-r * 2.1}" cy="0" r="${r * .7}" fill="none" stroke="#ffb547" stroke-width="4"/>
      <line x1="${-r * 1.4}" y1="0" x2="${r * .5}" y2="0" stroke="#ffb547" stroke-width="4" stroke-linecap="round"/>
      <path d="M${r * .1} 0v${r * .35}M${r * .4} 0v${r * .25}" stroke="#ffb547" stroke-width="4" stroke-linecap="round"/></g></g></svg>`;
  setKey(false);
  requestAnimationFrame(() => setKey(open));
}
function setKey(on) {
  const el = $('#key');
  el.querySelectorAll('.wr').forEach(w => w.style.stroke = on ? 'rgba(77,163,255,.55)' : '#25302b');
  el.querySelectorAll('.lk').forEach(l => l.style.fill = on ? '#4da3ff' : '#2c3833');
  const lk = el.querySelector('.lock'); if (lk) lk.style.stroke = on ? '#4da3ff' : '#98a59e';
  const k = el.querySelector('.key'); if (k) k.style.transform = on ? 'rotate(90deg)' : 'none';
  el.setAttribute('aria-label', on ? 'The key has turned: every wired lock is open' : 'A key in the SAT lock, wired to many other locks');
}

// Not equal: a wall, with keys of every shape stopped against it; the faint ones are methods nobody has found
function wallPic() {
  const el = $('#wall'), W = el.clientWidth, H = el.clientHeight, wx = W * 0.68;
  let s = 11, rnd = () => (s = s * 16807 % 2147483647) / 2147483647, keys = '', bricks = '';
  const bh = H / 12;
  for (let j = 0; j < 12; j++) for (let k = 0; k < 3; k++) {
    const off = j % 2 ? bh * .9 : 0;
    bricks += `<rect x="${wx + k * bh * 1.8 - off}" y="${j * bh + 1}" width="${bh * 1.7}" height="${bh - 2}" rx="2" fill="#2a1416" stroke="#ff5f64" stroke-opacity=".55"/>`;
  }
  for (let i = 0; i < 16; i++) {
    const faint = i > 9, y = 10 + rnd() * (H - 20), len = 30 + rnd() * 40, x = wx - 6 - len - (faint ? W * (.12 + rnd() * .3) : 0);
    keys += `<g opacity="${faint ? .45 : .9}"><circle cx="${x - 6}" cy="${y}" r="6" fill="none" stroke="${faint ? '#98a59e' : '#ffb547'}" stroke-width="2" ${faint ? 'stroke-dasharray="2 3"' : ''}/><line x1="${x}" y1="${y}" x2="${x + len}" y2="${y}" stroke="${faint ? '#98a59e' : '#ffb547'}" stroke-width="2" ${faint ? 'stroke-dasharray="2 3"' : ''}/></g>`;
  }
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><defs><clipPath id="wc"><rect x="${wx}" y="0" width="${W - wx}" height="${H}"/></clipPath></defs>
    ${keys}<g clip-path="url(#wc)">${bricks}</g></svg>`;
}

// Chapter 2: the ladder. Fixed text is in the HTML; the record's numbers are filled in here.
const esc = v => String(v).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
const LADDER = ['ppoly', 'nc1', 'tc0', 'acc', 'ac0p', 'ac0'];
function ladder(T) {
  const R = T.sides.ne.rungs || {}, po = k => (R[k] && R[k].counts) || {};
  const max = Math.max(1, ...Object.keys(R).map(k => (po(k).proved || 0) + (po(k).open || 0)));
  document.querySelectorAll('#neq [data-k] .fleet').forEach(el => {
    const k = el.closest('[data-k]').dataset.k, r = R[k];
    if (!r) { el.innerHTML = '<span class="fl">No lines of the fleet sit here.</span>'; return; }
    const p = po(k).proved || 0, o = po(k).open || 0, top = r.top[0];
    el.innerHTML = `<span class="fbar"><i class="p" style="width:${(p / max * 100).toFixed(2)}%"></i><i class="o" style="width:${(o / max * 100).toFixed(2)}%"></i></span>
      <span class="fl"><em>${fmt(p)}</em> proved · ${fmt(o)} open · ${r.lines} ${r.lines === 1 ? 'line' : 'lines'}${top ? ' · biggest: ' + esc(top.name) : ''}</span>`;
  });
  const on = LADDER.reduce((a, k) => a + ((R[k] && R[k].lines) || 0), 0), tot = T.sides.ne.lines_total;
  const best = LADDER.filter(k => R[k]).sort((a, b) => (po(b).proved || 0) - (po(a).proved || 0))[0];
  const bl = best && R[best].top[0], names = {ppoly: 'general circuits', nc1: 'formulas', tc0: 'threshold circuits', acc: 'ACC⁰', ac0p: 'AC⁰[p]', ac0: 'AC⁰'};
  const big = Object.values(R).flatMap(r => r.top).sort((a, b) => b.open - a.open)[0];
  let t = `Of the Not equal side's ${tot} lines of argument, ${on} sit on the ladder's rungs and ${tot - on} beside it. `;
  if (bl) t += `On the ladder, its most proved work is on ${names[best]} (${fmt(po(best).proved || 0)} steps), led by "${bl.name}"` +
    (/NEXP/.test(bl.name) ? '. NEXP is far bigger than NP (Williams reached it for ACC⁰), so even success there would stop short of P ≠ NP. ' : '. ');
  if (big) t += `Its biggest open job is "${big.name}", with ${fmt(big.open)} steps open.`;
  $('#neqrec').textContent = t;
  $('#neqnews').innerHTML = ((T.news || {}).neq || []).map(n => `<li><time>${esc(day(n.published_at))}</time>${esc(n.title)}. <span>${esc(n.dek)}</span></li>`).join('');
}
const STOPS = [['ac0', 'AC⁰: parity needs huge constant-depth circuits (1981–86).'], ['ac0p', 'AC⁰[p]: add counting mod a prime, still proved (1987).'],
  ['acc', 'ACC⁰: proved in 2011, but only for classes far bigger than NP.'], ['barrier', 'The natural proofs barrier: the usual style of proof stops here.'],
  ['ac0p', 'For NP itself, the highest rung proved is from 1987.']];
function climbTo(k) {
  const row = $(`#ladder [data-k="${k}"]`), c = $('#climber'); if (!row) return;
  const rail = row.querySelector('.rail') || row;
  c.style.top = (row.offsetTop + rail.offsetHeight / 2 - 11) + 'px';
}
let climbing = 0;
function climb() {
  const id = ++climbing, c = $('#climber'), btn = $('#climb');
  btn.disabled = true;
  if (reduce) { climbTo('ac0p'); $('#climbsay').textContent = STOPS[4][1]; btn.disabled = false; return; }
  c.style.transition = 'none'; c.style.top = ($('#ladder').offsetHeight - 10) + 'px'; void c.offsetTop; c.style.transition = '';
  STOPS.forEach(([k, say], i) => setTimeout(() => { if (id !== climbing) return; climbTo(k); $('#climbsay').textContent = say;
    if (i === STOPS.length - 1) { btn.disabled = false; btn.textContent = 'Climb again'; } }, 350 + i * 1300));
}
$('#climb').addEventListener('click', climb);

// Chapter 3: the Equal side's lines as lanes, grouped by how far success would reach (tour/lines.json)
const REACH = {all: ['Aims at all of NP', 'would settle it if it worked on every input'], short: ['Would stop short of P = NP', 'even full success leaves the question open'],
  special: ['Special cases only', 'not known to cover an NP-complete problem'], walls: ['Maps a wall or builds a tool', 'tests what any fast rule must get past']};
const tot = l => Object.values(l.counts).reduce((a, b) => a + b, 0);
function lanes(T) {
  const E = T.sides.eq, N = T.sides.ne, L = E.lines, sizes = L.map(tot).sort((a, b) => b - a), max = (sizes[1] || sizes[0] || 1) * 1.15;
  const lane = l => {
    const c = l.counts, t = tot(l), cut = t > max, sc = cut ? 100 / t : 100 / max, dropped = (c.parked || 0) + (c.withdrawn || 0);
    const seg = (cls, n) => `<i class="${cls}" style="width:${(n * sc).toFixed(2)}%"></i>`;
    const src = Array.isArray(l.src) && l.src.length === 2 ? ` <span class="src"><a href="${esc(l.src[1])}">${esc(l.src[0])}</a></span>` : '';
    return `<div class="lane"><b>${esc(l.name)}</b>
      <div class="track${cut ? ' cut' : ''}">${seg('p', c.proved || 0)}${seg('o', c.open || 0)}${seg('k', dropped)}${seg('x', c.refuted || 0)}</div>
      <div class="fl"><em class="eqc">${fmt(c.proved || 0)}</em> proved · ${fmt(c.open || 0)} open · <span class="${c.refuted ? 'neqc' : ''}">${fmt(c.refuted || 0)} shown false</span> · ${fmt(dropped)} parked or dropped${cut ? ` · bar cut: ${fmt(t)} steps` : ''}</div>
      ${l.why ? `<p class="why">${esc(l.why)}${src}</p>` : ''}</div>`;
  };
  // six lines in view: every line that aims at all of NP, and the biggest of each other kind; the rest fold under their heading
  const fold = (items, n, what) => items.slice(0, n).join('') + (items.length > n ? `<details class="cmore"><summary>${items.length - n} more ${what}${items.length - n === 1 ? '' : 's'}</summary>${items.slice(n).join('')}</details>` : '');
  $('#lanes').innerHTML = Object.keys(REACH).map(r => {
    const g = L.filter(l => (l.reach || 'walls') === r); if (!g.length) return '';
    const p = g.reduce((a, l) => a + (l.counts.proved || 0), 0);
    return `<div class="grp r-${r}"><b>${REACH[r][0]}</b><span>${REACH[r][1]} · ${g.length} ${g.length === 1 ? 'line' : 'lines'} · ${fmt(p)} proved</span></div>` + fold(g.map(lane), r === 'all' ? g.length : 1, 'line');
  }).join('');
  const all = L.filter(l => l.reach === 'all'), big = L.slice().sort((a, b) => tot(b) - tot(a))[0];
  const er = E.counts.refuted || 0, nr = N.counts.refuted || 0, br = (big && big.counts.refuted) || 0;
  let t = `The Equal side has ${E.lines_total} lines of argument. Of the ${L.length} with the most proved steps, ${all.length} aim at all of NP: they would settle the question if they worked on every input, and hold ${fmt(all.reduce((a, l) => a + (l.counts.proved || 0), 0))} proved steps between them. `;
  if (big && big.reach === 'short') t += `The biggest line, "${big.name}" (${fmt(big.counts.proved || 0)} proved), would stop short of P = NP even if it succeeded. `;
  let t2 = '';
  if (nr) t2 = `Equal's steps were shown false ${fmt(er)} times, Not equal's ${fmt(nr)}: ${(er / nr).toFixed(1)} times as often. Most are small checks inside larger lines; the gap fits the two styles and says nothing about which side is right.`;
  $('#eqrec').textContent = t.trim(); $('#eqrec2').textContent = t2;
  $('#deadsay').textContent = big && er ? `Of Equal's ${fmt(er)} steps shown false, ${fmt(br)} (${Math.round(br / er * 100)}%) sit under its biggest line, "${big.name}".` : '';
  const news = ((T.news || {}).eq || []).map(n => `<li><time>${esc(day(n.published_at))}</time>${esc(n.title)}. <span>${esc(n.dek)}</span></li>`);
  $('#eqnews').innerHTML = news.slice(0, 2).join(''); $('#eqnews2').hidden = news.length < 3;
  $('#eqnews2 summary').textContent = `${news.length - 2} older`; $('#eqnews2 ul').innerHTML = news.slice(2).join('');
}
// Chapter 3, the surprises: one map of problems (in P, unsettled, NP-complete behind a wall). One motion: Play runs
// 1971 to 2026, a stop per surprise; problems that looked hard move into P (or near it) and none crosses the wall.
// Story time s runs 0..6, one unit per stop: the cursor moves over the first quarter, that stop's tokens over the next.
const STOPS3 = [[1971, 'In 1971 Cook shows every checkable problem can be turned into one problem, SAT. A fast method for SAT would give one for all of them.'],
  [1972, 'In 1972 Karp shows 21 famous problems are just as hard. Today there are tens of thousands.'],
  [1979, '1979: linear programming moves into P, by Khachiyan\'s ellipsoid method. Slow in practice, but polynomial.'],
  [2002, '2002: Agrawal, Kayal and Saxena put testing whether a number is prime in P.'],
  [2015, '2015–17: Babai puts graph isomorphism in quasi-polynomial time, almost polynomial. An error was found and fixed in 2017.'],
  [2026, 'Oct 2026: AI labs and researchers working with them claim a faster method for 3-SAT. Still exponential, so 3-SAT stays behind the wall.']];
const END3 = 'Each surprise moved a problem from unsettled into P, or close to it. None crossed the wall: no fast method is known for any NP-complete problem.';
// [label, from zone, to zone, stop, row]; zone u = unsettled, p = in P, gi = astride the line between them, n = NP-complete
const TOK3 = [['LINEAR PROGRAMMING', 'u', 'p', 2, 0], ['PRIMES', 'u', 'p', 3, 1], ['GRAPH ISOMORPHISM', 'u', 'gi', 4, 2],
  ['SAT', 'n', 'n', 0, 0], ['3-SAT', 'n', 'n', 1, 1], ['3-COLOURING', 'n', 'n', 1, 2]];
function board(s) {
  const el = $('#board'), W = el.clientWidth, H = el.clientHeight, wide = W >= 520, cw = 6.7, tw = t => t.length * cw + 16;
  const y0 = 1971, y1 = 2026, tl = [16, W - 16], yx = y => tl[0] + (tl[1] - tl[0]) * (y - y0) / (y1 - y0);
  const k = Math.min(5, Math.floor(s)), u = s - Math.floor(s), cur = s >= 6 ? y1 : k === 0 ? y0 : STOPS3[k - 1][0] + (STOPS3[k][0] - STOPS3[k - 1][0]) * Math.min(1, u / 0.25);
  const prog = e => Math.max(0, Math.min(1, (s - e - 0.25) / 0.25)), ease = x => x * x * (3 - 2 * x);
  // zones: columns on a wide panel, bands on a phone
  let Z, at;
  if (wide) {
    const top = 58, p = [8, W * .37], un = [W * .39, W * .65], wall = W * .67, n = [W * .69, W - 8], ry = r => top + 46 + r * 46;
    Z = `<rect x="${p[0]}" y="${top}" width="${p[1] - p[0]}" height="${H - top - 8}" rx="8" fill="rgba(77,163,255,.07)" stroke="rgba(77,163,255,.35)"/>
      <rect x="${un[0]}" y="${top}" width="${un[1] - un[0]}" height="${H - top - 8}" rx="8" fill="#151d1a" stroke="#2b3732"/>
      <rect x="${n[0]}" y="${top}" width="${n[1] - n[0]}" height="${H - top - 8}" rx="8" fill="rgba(255,95,100,.07)" stroke="rgba(255,95,100,.35)"/>
      <line x1="${wall}" y1="${top}" x2="${wall}" y2="${H - 8}" stroke="#ff5f64" stroke-width="5" stroke-dasharray="10 5"/>
      ${lab(p[0] + 12, top + 22, 'In P', 'h e', 'start')}${lab(un[0] + 12, top + 22, 'Unsettled', 'h', 'start')}${lab(n[0] + 12, top + 22, 'NP-complete', 'h n', 'start')}
      ${lab(n[0] + 12, ry(3) + 4, '+ tens of', 'm', 'start')}${lab(n[0] + 12, ry(3) + 20, 'thousands more', 'm', 'start')}
      ${lab(n[0] + 12, H - 18, 'no fast method known', 'm', 'start')}`;
    at = (z, r, w) => z === 'p' ? [p[0] + 12, ry(r)] : z === 'u' ? [un[0] + 12, ry(r)] : z === 'n' ? [n[0] + 12, ry(r)] : [p[1] + (un[0] - p[1]) / 2 - w / 2, ry(r)];
  } else {
    const band = [[56, 150], [176, 270], [294, H - 8]], wall = 282, ry = (b, r) => band[b][0] + 40 + r * 30;
    const row = {p: 0, u: 1, n: 2};
    Z = `${band.map(([a, b], i) => `<rect x="4" y="${a}" width="${W - 8}" height="${b - a}" rx="8" fill="${['rgba(77,163,255,.07)', '#151d1a', 'rgba(255,95,100,.07)'][i]}" stroke="${['rgba(77,163,255,.35)', '#2b3732', 'rgba(255,95,100,.35)'][i]}"/>`).join('')}
      <line x1="4" y1="${wall}" x2="${W - 4}" y2="${wall}" stroke="#ff5f64" stroke-width="5" stroke-dasharray="10 5"/>
      ${lab(14, band[0][0] + 22, 'In P', 'h e', 'start')}${lab(14, band[1][0] + 22, 'Unsettled', 'h', 'start')}${lab(14, band[2][0] + 22, 'NP-complete', 'h n', 'start')}
      ${lab(W - 14, band[2][0] + 22, 'no fast method known', 'm', 'end')}${lab(14, ry(2, 2) + 4, '+ tens of thousands more', 'm', 'start')}`;
    // phone: two tokens share a row where they fit (linear programming and primes; SAT and 3-SAT)
    const R = {'LINEAR PROGRAMMING': [0, 12], 'PRIMES': [0, 12 + tw('LINEAR PROGRAMMING') + 8], 'GRAPH ISOMORPHISM': [1, 12], 'SAT': [0, 12], '3-SAT': [0, 12 + tw('SAT') + 8], '3-COLOURING': [1, 12]};
    at = (z, r, w, name) => { const [rr, x] = R[name]; return z === 'gi' ? [x, (band[0][1] + band[1][0]) / 2] : [x, ry(row[z], rr)]; };
  }
  const tok = ([name, a, b, e, r]) => {
    const w = tw(name), appear = a === 'n' ? Math.max(0, Math.min(1, (s - e) / 0.25)) : 1; if (appear <= 0) return '';
    const f = a === b ? 1 : ease(prog(e)), [ax, ay] = at(a, r, w, name), [bx, by] = at(b, r, w, name), x = ax + (bx - ax) * f, yy = ay + (by - ay) * f;
    const moved = a !== b && f >= 1, col = moved ? '#4da3ff' : a === 'n' ? '#ff5f64' : '#98a59e';
    let extra = '';
    if (name === 'GRAPH ISOMORPHISM' && f >= 1) extra = `<text x="${x + w + 8}" y="${yy + 4}" class="m" style="fill:#4da3ff">almost</text>`;
    if (name === '3-SAT' && s >= 5.5) extra = wide ? `<text x="${x + 4}" y="${yy + 28}" class="m" style="fill:#ffb547">faster, claimed</text>` : `<text x="${x + w + 8}" y="${yy + 4}" class="m" style="fill:#ffb547">faster, claimed</text>`;
    return `<g opacity="${appear}"><rect x="${x}" y="${yy - 13}" width="${w}" height="26" rx="13" fill="#0d1311" stroke="${col}" stroke-width="2"${name === 'GRAPH ISOMORPHISM' && f > 0 ? ' stroke-dasharray="6 4"' : ''}/>
      <text x="${x + w / 2}" y="${yy + 4}" text-anchor="middle" class="t" style="fill:${moved ? '#cfe4ff' : '#eef1ef'}">${name}</text></g>${extra}`;
  };
  function lab(x, y, t, cls, anchor) { return `<text x="${x}" y="${y}" text-anchor="${anchor}" class="${cls}">${t}</text>`; }
  const ticks = STOPS3.map(([y]) => `<line x1="${yx(y)}" y1="18" x2="${yx(y)}" y2="30" stroke="${y <= cur ? '#ffb547' : '#46524c'}"/>`).join('');
  const tlab = [1971, 2002, 2026].concat(wide ? [1979, 2015] : []).map(y => lab(Math.min(tl[1] - 14, Math.max(tl[0] + 14, yx(y))), 46, y, 'm', 'middle')).join('');
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><style>
    text{paint-order:stroke;stroke:#111815;stroke-width:4px}.m{font:12px ui-monospace,Menlo,monospace;fill:#98a59e}
    .t{font:600 11px ui-monospace,Menlo,monospace;stroke-width:0}.h{font:800 19px "Big Shoulders","Big Shoulders Display","Arial Narrow",sans-serif;fill:#eef1ef}
    .e{fill:#4da3ff}.n{fill:#ff5f64}</style>
    <line x1="${tl[0]}" y1="24" x2="${tl[1]}" y2="24" stroke="#46524c" stroke-width="2"/><line x1="${tl[0]}" y1="24" x2="${yx(cur)}" y2="24" stroke="#ffb547" stroke-width="2"/>
    ${ticks}${tlab}<circle cx="${yx(cur)}" cy="24" r="6" fill="#ffb547"/>${Z}${TOK3.map(tok).join('')}</svg>`;
}
let playing = 0, story = 6;
function play() {
  const id = ++playing, btn = $('#play'), say = $('#boardsay'), STEP = 2600;
  btn.disabled = true;
  const done = () => { story = 6; board(6); say.textContent = END3; btn.disabled = false; btn.textContent = 'Play again'; };
  if (reduce) { STOPS3.forEach(([, t], k) => setTimeout(() => { if (id !== playing) return; story = k + 1; board(k + 1); say.textContent = t; }, k * STEP));
    setTimeout(() => { if (id === playing) done(); }, 6 * STEP); return; }
  const t0 = performance.now(); let shown = -1;
  const step = now => {
    if (id !== playing) return;
    story = Math.min(6, (now - t0) / STEP); board(story);
    const k = Math.floor(story); if (k < 6 && k !== shown) { shown = k; say.textContent = STOPS3[k][1]; }
    if (story >= 6) return done();
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
$('#play').addEventListener('click', play);
$('#boardsay').textContent = END3;

$('#dead').addEventListener('click', e => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
  e.currentTarget.setAttribute('aria-pressed', on); e.currentTarget.textContent = on ? 'Show every step' : 'Show only what was shown false'; $('#lanes').classList.toggle('deadonly', on); });

// Chapter 4: the two styles. Equal as one bolt that one bad input breaks, over a heap of its steps shown false
// (one mark per ten); Not equal as a staircase of circuit classes that stops below the natural proofs barrier.
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
let boltAt = null, stairAt = null, dueling = 0;
function boltPic() {
  const s = $('#boltfig'), W = s.clientWidth, H = s.clientHeight; if (!W || !T) return;
  const ref = T.sides.eq.counts.refuted || 0, n = Math.max(1, Math.round(ref / 10));
  const g = H - 26, bx = Math.round(W * 0.3), top = 24, brk = Math.round(H * 0.44), hx = W * 0.68, hw = W * 0.3;
  const zig = (y0, y1) => { let d = '', k = 0; for (let y = y0; y >= y1; y -= 26, k++) d += `${d ? 'L' : 'M'}${(bx + (k % 2 ? 9 : -9)).toFixed(1)} ${y.toFixed(1)}`; return d + `L${bx} ${y1}`; };
  seed = 7; let heap = '';
  for (let i = 0; i < n; i++) {
    const u = rnd() * 2 - 1, x = hx + u * hw, y = g - 2 - rnd() * 28 * (1 - u * u), a = Math.round(rnd() * 180), L = 5 + rnd() * 5;
    heap += `<line x1="${(x - L / 2).toFixed(1)}" y1="${y.toFixed(1)}" x2="${(x + L / 2).toFixed(1)}" y2="${y.toFixed(1)}" transform="rotate(${a} ${x.toFixed(1)} ${y.toFixed(1)})"/>`;
  }
  boltAt = {bx, brk, hx, g};
  s.innerHTML = `<line x1="0" y1="${g}" x2="${W}" y2="${g}" stroke="#5d6a63" stroke-width="2"/>
    <g stroke="var(--neq)" stroke-width="2" stroke-linecap="round" opacity=".9">${heap}</g>
    <path d="${zig(brk - 8, top + 14)}" fill="none" stroke="var(--eq)" stroke-width="2" stroke-dasharray="3 6" opacity=".45"/>
    <path id="boltlow" d="${zig(g, brk + 6)}" fill="none" stroke="var(--eq)" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>
    <circle cx="${bx}" cy="${top}" r="9" fill="none" stroke="var(--eq)" stroke-width="2.5"/>
    <text class="k" x="${bx + 16}" y="${top + 5}">P = NP</text>
    <g id="boltx" stroke="var(--neq)" stroke-width="3.5" stroke-linecap="round"><line x1="${bx - 8}" y1="${brk - 8}" x2="${bx + 8}" y2="${brk + 8}"/><line x1="${bx + 8}" y1="${brk - 8}" x2="${bx - 8}" y2="${brk + 8}"/></g>
    <text x="${bx + 16}" y="${brk + 5}">one bad input</text>
    <line id="boltbit" x1="${bx}" y1="${brk + 10}" x2="${bx}" y2="${brk + 24}" stroke="var(--neq)" stroke-width="3" stroke-linecap="round" opacity="0"/>
    <text x="${Math.min(hx, W - 4)}" y="${g - 38}" text-anchor="middle">${fmt(ref)} shown false</text>
    <text x="${bx}" y="${g + 18}" text-anchor="middle">an attempt</text>`;
}
function stairPic() {
  const s = $('#stairfig'), W = s.clientWidth, H = s.clientHeight; if (!W) return;
  const x0 = 6, sw = (W - 12) * 0.23, g = H - 26, barY = Math.round(H * 0.3), dh = (g - barY - 34) / 3, gx = W - 22, gy = 20;
  const steps = [['AC⁰', '1981–86'], ['AC⁰[p]', '1987'], ['ACC⁰', '2011', 'for NEXP']];
  const tops = steps.map((_, i) => g - (i + 1) * dh);
  const solid = steps.map((st, i) => `<rect x="${(x0 + i * sw).toFixed(1)}" y="${tops[i].toFixed(1)}" width="${(sw - 3).toFixed(1)}" height="${(g - tops[i]).toFixed(1)}" fill="rgba(255,95,100,.16)" stroke="var(--neq)" stroke-width="1.5"/>` +
    st.map((t, j) => `<text${j ? '' : ' class="k"'} x="${(x0 + i * sw + 6).toFixed(1)}" y="${(tops[i] + 17 + j * 15).toFixed(1)}">${t}</text>`).join('')).join('');
  const ux = x0 + 3 * sw, uw = (gx - 14 - ux) / 2, ut = [barY - 16, (barY - 16 + gy + 12) / 2];
  const dashed = ut.map((y, i) => `<path d="M${(ux + i * uw).toFixed(1)} ${(i ? ut[0] : barY - 2).toFixed(1)}V${y.toFixed(1)}H${(ux + (i + 1) * uw).toFixed(1)}" fill="none" stroke="var(--neq)" stroke-width="1.5" stroke-dasharray="4 5" opacity=".5"/>`).join('');
  stairAt = {pts: tops.map((t, i) => [x0 + i * sw + sw / 2, t - 9]), barY};
  const [cx, cy] = stairAt.pts[2];
  s.innerHTML = `<defs><pattern id="hz" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="10" fill="var(--amber)"/></pattern></defs>
    <line x1="0" y1="${g}" x2="${W}" y2="${g}" stroke="#5d6a63" stroke-width="2"/>
    ${solid}${dashed}
    <rect x="0" y="${barY}" width="${W}" height="9" fill="url(#hz)"/>
    <text x="${x0}" y="${barY - 8}" class="k">natural proofs barrier</text>
    <circle cx="${gx}" cy="${gy}" r="9" fill="none" stroke="var(--neq)" stroke-width="2.5"/>
    <text class="k" x="${gx - 16}" y="${gy + 5}" text-anchor="end">P ≠ NP</text>
    <g id="climber4" transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)})"><circle r="7" fill="var(--neq)" stroke="var(--card)" stroke-width="2"/></g>
    <text x="${x0}" y="${g + 18}">an argument</text>`;
}
function styles(T) {
  const E = T.sides.eq.counts, N = T.sides.ne.counts, sum = c => Object.values(c).reduce((a, b) => a + b, 0);
  const rate = c => (c.refuted || 0) / (((c.proved || 0) + (c.refuted || 0)) || 1) * 100, max = Math.max(sum(E), sum(N));
  const er = rate(E).toFixed(1), nr = rate(N).toFixed(1);
  const row = (cls, name, c) => { const w = n => `${(n / max * 100).toFixed(2)}%`, k = (c.parked || 0) + (c.withdrawn || 0);
    return `<div class="frow ${cls}"><b class="${cls === 'e' ? 'eqc' : 'neqc'}">${name}</b><div class="fbar"><i class="p" style="width:${w(c.proved || 0)}"></i><i class="o" style="width:${w(c.open || 0)}"></i><i class="k" style="width:${w(k)}"></i><i class="x" style="width:${w(c.refuted || 0)}"></i></div>
      <div class="fl">${fmt(c.proved || 0)} proved · ${fmt(c.open || 0)} open · ${fmt(k)} parked or dropped · ${fmt(c.refuted || 0)} shown false</div></div>`; };
  $('#fate').innerHTML = row('e', 'Equal', E) + row('n', 'Not equal', N);
  $('#eqcap').innerHTML = `A method you can run. One bad input ends it. <b>${fmt(E.refuted || 0)}</b> of the fleet's Equal steps were shown false: ${er} in every 100 that reached a verdict. One mark per ten.`;
  $('#necap').innerHTML = `An argument about every method. It rarely dies; it stalls. <b>${fmt(N.refuted || 0)}</b> Not equal steps were shown false: ${nr} in every 100.`;
  let t = `Equal has ${fmt(sum(E))} steps and Not equal ${fmt(sum(N))}. Of the steps that reached a verdict, ${er} in 100 were shown false on the Equal side and ${nr} in 100 on the Not equal side. That fits the two styles, though most of these steps are small checks inside larger lines, not whole attempts at the question.`;
  if ((N.open || 0) > (E.open || 0)) t += ` Not equal has more work still open: ${fmt(N.open)} steps to ${fmt(E.open || 0)}.`;
  $('#stylerec').textContent = t;
  const ns = ((T.news || {}).styles || []), cell = $('#vsnews').querySelectorAll('p');
  ns.slice(0, 2).forEach((n, i) => { cell[i].innerHTML = `<time>${esc(day(n.published_at))}</time>${esc(n.title)}.`; });
  if (!ns.length) $('#vsnews').hidden = true;
}
const DONE4 = 'One bad input ended the Equal attempt at once. The Not equal argument climbed to ACC⁰, then stopped below the barrier.';
function duel() {
  const id = ++dueling, btn = $('#duel'); boltPic(); stairPic();
  if (reduce || !boltAt || !stairAt || !Element.prototype.animate) { $('#duelsay').textContent = DONE4; return; }
  btn.disabled = true; $('#duelsay').textContent = 'Testing…';
  const low = $('#boltlow'), L = low.getTotalLength(), x = $('#boltx'), bit = $('#boltbit'), c = $('#climber4');
  low.animate([{strokeDasharray: `${L} ${L}`, strokeDashoffset: L}, {strokeDasharray: `${L} ${L}`, strokeDashoffset: 0}], {duration: 650, easing: 'ease-in'});
  x.animate([{opacity: 0}, {opacity: 0, offset: .99}, {opacity: 1}], {duration: 650});
  x.style.transformBox = 'fill-box'; x.style.transformOrigin = 'center';
  x.animate([{transform: 'scale(1)'}, {transform: 'scale(1.8)'}, {transform: 'scale(1)'}], {duration: 380, delay: 650});
  const dx = boltAt.hx - boltAt.bx, dy = boltAt.g - 14 - boltAt.brk;
  bit.animate([{opacity: 1, transform: 'translate(0,0) rotate(0deg)'}, {opacity: 1, transform: `translate(${dx}px,${dy}px) rotate(250deg)`}],
    {duration: 800, delay: 700, easing: 'cubic-bezier(.45,0,.9,.6)', fill: 'forwards'});
  bit.style.transformBox = 'fill-box'; bit.style.transformOrigin = 'center';
  const P = stairAt.pts, at = (p, lift) => `translate(${p[0].toFixed(1)}px,${(p[1] - lift).toFixed(1)}px)`, fr = [];
  fr.push({transform: `translate(${P[0][0].toFixed(1)}px,${(P[0][1] + 40).toFixed(1)}px)`, opacity: 0, offset: 0}, {transform: at(P[0], 0), opacity: 1, offset: .12});
  for (let i = 1; i < 3; i++) { const m = [(P[i - 1][0] + P[i][0]) / 2, Math.min(P[i - 1][1], P[i][1])]; fr.push({transform: at(m, 26), offset: .12 + (i - .5) * .22}, {transform: at(P[i], 0), offset: .12 + i * .22}); }
  const bump = [P[2][0], stairAt.barY + 16];
  fr.push({transform: at(P[2], 0), offset: .62}, {transform: at(bump, 0), offset: .72}, {transform: at(P[2], 0), offset: .82}, {transform: at(bump, 0), offset: .9}, {transform: at(P[2], 0), offset: 1});
  c.style.transform = at(P[2], 0); c.removeAttribute('transform');
  const a = c.animate(fr, {duration: 3200, easing: 'ease-in-out'});
  a.onfinish = () => { if (id !== dueling) return; btn.disabled = false; btn.textContent = 'Test again'; $('#duelsay').textContent = DONE4; };
}
$('#duel').addEventListener('click', duel);
const duelRO = new ResizeObserver(() => { if (!dueling || !$('#duel').disabled) { boltPic(); stairPic(); } });
['#boltfig', '#stairfig'].forEach(q => duelRO.observe($(q)));
// The chapter strip marks the chapter on screen and keeps it in view (on a phone the strip scrolls sideways).
const navLinks = [...document.querySelectorAll('nav a[href^="#"]')];
const spy = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  navLinks.forEach(a => { const on = a.getAttribute('href') === '#' + e.target.id; if (on) { a.setAttribute('aria-current', 'true'); const ol = a.closest('ol'); ol.scrollTo({left: a.offsetLeft - 16, behavior: reduce ? 'auto' : 'smooth'}); } else a.removeAttribute('aria-current'); });
}), {rootMargin: '-45% 0px -50% 0px'});
navLinks.forEach(a => { const sec = document.querySelector(a.getAttribute('href')); if (sec) spy.observe(sec); });

// Chapter 5: the champion lines as cards; each card's bar is the fleet's work on the lines matched to it (tour.json champions).
// One motion: reorder the cards by the fleet's proved steps, each card gliding to its new place.
let champOrder = 'x';
function champs(T) {
  const C = T.champions || {}, max = Math.max(1, ...Object.values(C).map(c => (c.counts.proved || 0) + (c.counts.open || 0)));
  document.querySelectorAll('#champlist .champ').forEach(li => {
    const c = C[li.dataset.k], f = li.querySelector('.fleet5'); if (!c || !f) return;
    const pr = c.counts.proved || 0, op = c.counts.open || 0;
    if (!c.lines) { f.textContent = 'The fleet has no line of its own here.'; return; }
    let t = `The fleet: <b>${fmt(pr)}</b> proved, ${fmt(op)} open, on ${c.lines} ${c.lines === 1 ? 'line' : 'lines'}. Biggest: "${esc(c.top[0].name)}".`;
    const sp = T.sides[c.side] && T.sides[c.side].pull;
    if (c.pull != null && sp) t += ` Its steps pull ${c.pull >= 1 ? fmt(Math.round(c.pull)) : c.pull > 0 ? 'less than 1' : 0} of ${c.side === 'eq' ? 'Equal' : 'Not equal'}'s ${fmt(Math.round(sp))}${stale(T) ? `, on the map of ${mapDay(T)}` : ' today'}.`;
    if (li.dataset.k === 'fastalg') t += ' Its version is one fast rule for three-colouring, which is as hard as SAT.';
    if (li.dataset.k === 'alg') (T.permanent_eq || []).forEach(L => { t += ` On the Equal side, "${esc(L.name)}" pushes the other way: ${fmt(L.proved)} proved, ${fmt(L.refuted)} shown false.`; });
    f.innerHTML = t;
  });
  $('#glance').innerHTML = [...document.querySelectorAll('#champlist .champ')].map((li, i) => {
    const k = li.dataset.k, c = C[k] || {counts: {}}, pr = c.counts.proved || 0, op = c.counts.open || 0, w = n => `${(n / max * 100).toFixed(2)}%`;
    return `<li class="${li.classList.contains('eqs') ? 'eqs' : ''}" data-k="${k}" data-o="${i}"><a href="#c-${k}"><span class="sd">${li.classList.contains('eqs') ? '=' : '≠'}</span><span class="gn">${esc(li.querySelector('h4').textContent)}</span></a>
      <div class="gb"><i class="p" style="width:${w(pr)}"></i><i class="o" style="width:${w(op)}"></i></div><span class="gv">${c.lines ? fmt(pr) : 'none'}</span></li>`;
  }).join('');
  const ne = Object.entries(C).filter(([, c]) => c.side === 'ne').sort((a, b) => (b[1].counts.proved || 0) - (a[1].counts.proved || 0));
  const nm = {williams: "Williams' method", meta: 'meta-complexity', gct: 'geometric complexity theory', alg: 'algebraic circuits', pcx: 'proof complexity', direct: 'direct circuit and formula bounds'};
  const pv = k => fmt((C[k] && C[k].counts.proved) || 0), zero = ne.filter(([, c]) => !c.lines).map(([k]) => nm[k]);
  let t = ne.length > 1 ? `On the Not equal side, the fleet's work leans on ${nm[ne[0][0]]} (${pv(ne[0][0])} proved steps) and ${nm[ne[1][0]]} (${pv(ne[1][0])}). ` : '';
  if (C.meta) t += `Meta-complexity has ${pv('meta')}. `;
  if (C.gct && !C.gct.lines) t += 'Geometric complexity theory, which its founder expects to be the technique, has no line of its own. ';
  const others = zero.filter(n => n !== nm.gct); if (others.length) t += `${others.join(' and ').replace(/^./, c => c.toUpperCase())}: no line of its own. `;
  if (C.fastalg) t += `On the Equal side, the lines that aim at all of NP hold ${pv('fastalg')} proved steps, and Levin's search ${pv('exist')}.`;
  $('#champrec').textContent = t;
  // Today's pull: how much of each side's pull sits in the lines above (any of them), against its biggest line (chapter 0).
  const sE = T.sides.eq.strands, sN = T.sides.ne.strands;
  if (!sE || sE.champ_share == null || !sN || sN.champ_share == null) { $('.pullnow').hidden = true; return; }
  const pc = x => Math.round(x * 100), mx = Math.max(T.sides.eq.pull, T.sides.ne.pull, 1);
  const pr = (k, n, s) => `<div class="pnrow"><b class="${k === 'eq' ? 'eq' : 'neq'}">${n}</b><div><div class="sbar ${k}" style="width:${(T.sides[k].pull / mx * 100).toFixed(1)}%"><i class="lead" style="width:${(s.champ_share * 100).toFixed(1)}%"></i><i class="rest"></i></div></div><span>${pc(s.champ_share)}%</span></div>`;
  $('#pnbars').innerHTML = pr('ne', 'Not equal', sN) + pr('eq', 'Equal', sE);
  // The Equal side's permanent line is the other side of the question two Not equal cards ask, so say so (C3, C6).
  const twin = (T.permanent_eq || []).some(L => L.name === sE.lead.name);
  let say = `Pull is the strength of a side's open work${stale(T) ? `, here on the map of ${mapDay(T)}` : ' today'}. Solid: the share in that side's own lines above, ${pc(sN.champ_share)}% for Not equal and ${pc(sE.champ_share)}% for Equal.`;
  if (!sN.lead_champ) say += ` Not equal's biggest line, "${sN.lead.name}", is outside them.`;
  say += ' Pull counts open work, not how close a line is to a proof.';
  let two = '';
  if (!sE.lead_champ) two = twin ? `Equal's biggest line, "${sE.lead.name}", is the other side of a question two Not equal lines above ask: geometric complexity theory and algebraic circuits try to show no small determinant exists. If November's VP \u2260 VNP proofs hold, none does.`
    : `Equal's biggest line, "${sE.lead.name}", is outside them.`;
  $('#pnsay').textContent = say;
  $('#pnsay2').innerHTML = esc(two) + (twin && !sE.lead_champ ? ' <span class="src"><a href="https://scottaaronson.blog/?p=10362">Aaronson, Nov 24</a></span>' : '') + ' <a href="#strands">Chapter 0: what each rope is made of</a>';
}
function orderChamps(by) {
  if (by === champOrder || !T) return; champOrder = by;
  const ol = $('#glance'), items = [...ol.children], C = T.champions || {}, first = new Map(items.map(li => [li, li.getBoundingClientRect().top]));
  const key = li => by === 'f' ? -((C[li.dataset.k] || {counts: {}}).counts.proved || 0) : +li.dataset.o;
  items.sort((a, b) => key(a) - key(b)).forEach(li => ol.appendChild(li));
  $('#ordx').setAttribute('aria-pressed', by === 'x'); $('#ordf').setAttribute('aria-pressed', by === 'f');
  const last = items[items.length - 1].dataset.k, gctLast = last === 'gct' && !((C.gct || {}).lines);
  $('#ordsay').textContent = by === 'f' ? `Ordered by the fleet's proved steps.${gctLast ? ' Geometric complexity theory, which its founder expects to be the technique, comes last.' : ''}` : '';
  if (reduce) return;
  items.forEach(li => { const d = first.get(li) - li.getBoundingClientRect().top; if (!d) return;
    li.animate([{transform: `translateY(${d}px)`}, {transform: 'none'}], {duration: 650, easing: 'cubic-bezier(.2,.7,.2,1)'}); });
}
$('#ordx').addEventListener('click', () => orderChamps('x'));
$('#ordf').addEventListener('click', () => orderChamps('f'));

// Chapter 6: the record's own watch rows, from tour.json (breakthrough flag, when the maps last changed, latest news).
const seatName = v => { const m = /^lead-(.+)$/.exec(v || ''), x = (m ? m[1] : (v || 'main')).replace(/-/g, ' '); return x.charAt(0).toUpperCase() + x.slice(1) + (m ? ' lead' : ''); };
function watchRec(T) {
  const gen = new Date(T.generated_at), last = new Date(T.record_last_change), days = Math.floor((gen - last) / 864e5);
  const rows = [], row = (st, h, p, b, t) => `<li data-s="${st}"><span class="lamp" aria-hidden="true"></span><div><h4>${h}</h4><p>${p}</p></div><div class="st"><b>${b}</b>${t}</div></li>`;
  const bt = T.breakthrough;
  rows.push(row(bt ? 'claimed' : 'open', 'The breakthrough flag', `OpenGoat's export carries a field named breakthrough. ${bt ? 'This record fills it.' : 'It has been empty in every saved record since Nov 26.'}`,
    bt ? 'raised' : 'not raised', bt ? esc(typeof bt === 'string' ? bt : JSON.stringify(bt)).slice(0, 200) : `As of ${esc(pt(T.generated_at))}.`));
  if (stale(T)) rows.push(row('open', 'New lines on either side', "Counts: new lines or new steps on OpenGoat's map, the public file that says which side each step is on.",
    'can’t tell yet', `The map file last changed ${esc(mapDay(T))}, while the record kept growing. This row wakes up when the file does.`));
  else rows.push(row('open', 'New lines on either side', "Counts: new lines or new steps on the fleet's Equal and Not equal maps.",
    days > 1 ? `unchanged ${days} days` : 'changing', `Both maps last changed ${esc(day(T.record_last_change))}; the record's other counters keep growing.`));
  const sE = T.sides.eq.strands, sN = T.sides.ne.strands, pc = x => Math.round(x * 100);
  if (sE && sN) rows.push(`<li data-s="open"><span class="lamp" aria-hidden="true"></span><div><h4>Each side's biggest line</h4><p>Most of each side's pull comes from one line. If either one closes, is refuted or is set aside, the knot will swing. That would show where the work moved, not who is right.</p><a class="ln" href="#strands">Chapter 0: what each rope is made of</a></div><div class="st"><b>${pc(sN.lead.share)}% and ${pc(sE.lead.share)}%</b>Not equal: ${esc(sN.lead.name)}, ${pc(sN.lead.share)}% of its pull. Equal: ${esc(sE.lead.name)}, ${pc(sE.lead.share)}%.</div></li>`);
  const n = (T.latest_news || [])[0];
  if (n) rows.push(row('open', "OpenGoat's latest news", esc(n.title) + '.', esc(day(n.published_at)), 'Their own report, not checked by this tour.'));
  if (T.status && T.status.headline) rows.push(row('open', "The fleet's latest status line", esc(T.status.headline) + '.', esc(pt(T.status.at)), `From the fleet's ${esc(seatName(T.status.seat))} seat.`));
  $('#watchrec').innerHTML = rows.join('');
  const C = T.champions || {}, top = Object.entries(C).sort((a, b) => (b[1].counts.proved || 0) - (a[1].counts.proved || 0))[0];
  if (top) $('#recap5').textContent = `Six lines for P ≠ NP and two for P = NP. None has a known route to the end. ${stale(T) ? `By ${mapDay(T)} the fleet had proved the most steps on` : 'The fleet has proved the most steps on'} ${({williams: "Williams' method", direct: 'direct circuit bounds', fastalg: 'faster algorithms', pcx: 'proof complexity', alg: 'algebraic circuits', meta: 'meta-complexity', exist: "Levin's search", gct: 'geometric complexity theory'})[top[0]]}.`;
}

// Chapter 0, closer: what each rope is made of (tour.json sides.*.strands, build_tour_data.py). Each side's bar is as long
// as its pull; the solid part is its biggest line's share. Below, the biggest lines' certified cuts, level by level, on
// one scale, each level centred so the shape of the cutting shows: a fan that widens, or one that narrows.
function strands(T) {
  const S = k => T.sides[k].strands;
  if (!S('eq') || !S('ne')) { $('#strands').hidden = true; return; }
  const pct = x => Math.round(x * 100), P = k => T.sides[k].pull, max = Math.max(P('eq'), P('ne'), 1);
  const cls = k => (k === 'eq' ? 'eq' : 'neq'), NAME = {eq: 'Equal', ne: 'Not equal'};
  const bar = k => { const s = S(k).lead;
    return `<div class="srow"><div class="sh"><b class="${cls(k)}">${NAME[k]}</b><span>pull ${fmt(Math.round(P(k)))}</span></div>
      <div class="sbar ${k}" style="width:${(P(k) / max * 100).toFixed(1)}%"><i class="lead" style="width:${(s.share * 100).toFixed(1)}%"></i><i class="rest"></i></div>
      <p class="fl"><b class="${cls(k)}">${pct(s.share)}%</b> from one line, <b>${esc(s.name)}</b>: ${fmt(s.field)} of the side's ${fmt(s.field_total)} open steps${k === 'ne' ? ', and newer steps pull harder' : ''}. ${esc(s.try)}</p>
      <p class="fl">The other ${pct(1 - s.share)}%: its ${fmt(T.sides[k].lines_total - 1)} other lines and smaller threads.</p></div>`; };
  $('#sbars').innerHTML = bar('eq') + bar('ne');
  $('#recap0').textContent = `Open. No accepted proof either way, and the Clay prize is unclaimed. In OpenGoat's tug of war, most of each side's pull is one line of work: ${pct(S('ne').lead.share)}% of Not equal's, ${pct(S('eq').lead.share)}% of Equal's.`;
  $('#strandsay').textContent = `Look closer and each rope is mostly one strand: ${pct(S('ne').lead.share)}% of Not equal's pull comes from one line of work, and ${pct(S('eq').lead.share)}% of Equal's from another. So the knot's lean mostly shows where the fleet ${stale(T) ? `was putting its effort on ${mapDay(T)}` : 'is putting its effort right now'}, not how the question will come out.`;
  const tot = l => l[1] + l[2] + l[3], ks = ['eq', 'ne'].filter(k => S(k).cuts.pieces >= 20);
  const mx = Math.max(1, ...ks.flatMap(k => S(k).cuts.levels.map(tot)));
  $('#cutfigs').innerHTML = ks.map(k => { const c = S(k).cuts;
    const rows = c.levels.map(l => `<div class="cutlv"><span>level ${l[0]}</span><div class="cuttrk"><div class="cutbar" style="width:${(tot(l) / mx * 100).toFixed(2)}%"><i class="p" style="flex:${l[1]}"></i><i class="o" style="flex:${l[2]}"></i><i class="x" style="flex:${l[3]}"></i></div></div><span class="cutn">${fmt(tot(l))}</span></div>`).join('');
    return `<figure class="cutfig ${k}"><figcaption><b class="${cls(k)}">${NAME[k]}</b>${esc(S(k).lead.name)}</figcaption>${rows}</figure>`; }).join('');
  $('#cutsay').innerHTML = ks.map(k => { const c = S(k).cuts, L = c.levels, s = S(k).lead;
    const pr = L.reduce((a, l) => a + l[1], 0), op = L.reduce((a, l) => a + l[2], 0);
    const wide = L.reduce((a, l) => (tot(l) > tot(a) ? l : a), L[0]), first = L[0];
    const shape = wide === L[L.length - 1] && L.length > 2 ? `its widest level is its deepest, ${fmt(tot(wide))} pieces, ${fmt(wide[2])} of them open. Its pieces keep needing cuts of their own`
      : `${pct(first[1] / Math.max(tot(first), 1))}% of its first-level pieces are proved${L.every((l, i) => !i || tot(l) <= tot(L[i - 1])) ? ', and the levels narrow from there' : ''}`;
    return `<p><b class="${cls(k)}">${esc(s.name)}</b>: ${fmt(c.cut)} tasks cut into ${fmt(c.pieces)} pieces, ${L.length} levels deep, ${fmt(pr)} proved and ${fmt(op)} open. ${shape[0].toUpperCase() + shape.slice(1)}.</p>`; }).join('');
}

let T = null, open = false;
const draw = () => { board(story); if (!T) return; replaying++; $('#replay').disabled = false; rope(T); keyPic(); wallPic(); climbTo('ac0p'); };
$('#replay').addEventListener('click', () => { if (T && T.history) replay(T); });
$('#turn').addEventListener('click', e => { open = !open; e.target.setAttribute('aria-pressed', open); e.target.textContent = open ? 'Turn it back' : 'Turn the key'; setKey(open); });
const ro = new ResizeObserver(draw); ['#rope', '#key', '#wall', '#ladder', '#board'].forEach(s => ro.observe($(s)));
fetch('tour.json?v=ba0af3b74b').then(r => r.json()).then(d => {
  T = d; $('#asof').textContent = pt(d.generated_at);
  if (stale(d)) { $('#mapof').textContent = ` · its map of the two sides, ${mapDay(d)}`; $('#pullh').textContent = `The pull on ${mapDay(d)}`;
    document.querySelectorAll('.rec h3').forEach(h => { if (h.textContent === "In OpenGoat's record") h.append(`, mapped to ${mapDay(d)}`); }); } if (d.history) { $('#ropesay').textContent = ropeSay(d, 2); $('#replayrow').hidden = false; $('#replay').textContent = 'Replay since ' + day(d.history.keys[d.history.even.from] * 1000); } tally(d); strands(d); ladder(d); lanes(d); styles(d); champs(d); watchRec(d); draw(); boltPic(); stairPic();
}).catch(() => { $('#asof').textContent = '(data failed to load)'; });
}

// Champion cards start folded; a link to a card opens it.
{
  document.addEventListener('click', e => { const a = e.target.closest('a[href^="#c-"]'); if (!a) return;
    const d = document.querySelector(a.getAttribute('href') + ' .cmore'); if (d) d.open = true; });
}

// chapter videos: starting one pauses the others
document.addEventListener('play', (e) => { for (const v of document.querySelectorAll('video')) if (v !== e.target) v.pause(); }, true);
