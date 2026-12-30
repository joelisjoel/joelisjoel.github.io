// Style explorer: ten "this or that" picks of how our data videos look.
// Joel's ask (Dec 27): a preference test across about ten dimensions,
// on the phone. Every dial changes only how the picture looks, never what it
// shows: the scene is the whole numbers up to 10,000, drawn exactly (see
// README.md, "What each mark shows"). Picks live only in the page's address;
// nothing is sent anywhere.

import { readView, keepAddress, sharePanel } from './viewlink.js';

// ---------------------------------------------------------------------------
// The data: whole numbers 1..N on a Sacks spiral (n at radius √n, angle 2π√n).

const N = 10000;
const sieve = new Uint8Array(N + 1).fill(1);
sieve[0] = sieve[1] = 0;
for (let i = 2; i * i <= N; i++) if (sieve[i]) for (let j = i * i; j <= N; j += i) sieve[j] = 0;
const isPrime = (n) => n <= N && sieve[n] === 1;

// Euler's n² + n + 41: prime for every n from 0 to 39 (n = 40 gives 41²).
const euler = new Set();
for (let n = 0; n * n + n + 41 <= N; n++) { const k = n * n + n + 41; if (isPrime(k)) euler.add(k); }
let eulerRun = 0;
while (isPrime(eulerRun * eulerRun + eulerRun + 41)) eulerRun++;   // 40: n = 0..39

const pos = (k) => { const r = Math.sqrt(k), a = 2 * Math.PI * r; return [r * Math.cos(a), -r * Math.sin(a)]; };
const RMAX = Math.sqrt(N);
const PRIMES = [], COMPOSITES = [];
for (let k = 1; k <= N; k++) (isPrime(k) ? PRIMES : COMPOSITES).push(k);

// ---------------------------------------------------------------------------
// The ten dimensions. The first option of each is the house look today; the
// page doesn't say which until the end, so the test stays blind.

const DIMS = [
  { key: 'ground', name: 'Ground', ask: 'What the picture sits on.',
    options: [['black', 'Black'], ['navy', 'Deep navy'], ['paper', 'Paper light']] },
  { key: 'palette', name: 'Palette', ask: 'The two colours: the field, and the one thing to look at.',
    options: [['neon', 'Neon cyan and amber'], ['violet', 'Violet and amber'], ['sunset', 'Rose and gold'], ['ink', 'Slate and amber']] },
  { key: 'face', name: 'Title face', ask: 'The display type on the title card.',
    options: [['unbounded', 'Unbounded'], ['bricolage', 'Bricolage Grotesque'], ['slab', 'Zilla Slab']] },
  { key: 'captions', name: 'Captions', ask: 'How the words appear under the picture.',
    options: [['band', 'In a band'], ['words', 'Word by word'], ['keywords', 'Keywords only']] },
  { key: 'glow', name: 'Glow', ask: 'How much light each mark gives off.',
    options: [['neon', 'Neon'], ['soft', 'Soft'], ['flat', 'Flat']] },
  { key: 'pace', name: 'Pace', ask: 'How fast the picture builds.',
    options: [['steady', 'Steady'], ['quick', 'Quick'], ['slow', 'Slow reveal']] },
  { key: 'density', name: 'Focus', ask: 'How much of the rest you see beside the gold.',
    options: [['balanced', 'Balanced'], ['hero', 'One thing, the rest dimmed'], ['all', 'Everything, even the non-primes']] },
  { key: 'weight', name: 'Mark size', ask: 'How big each dot is drawn.',
    options: [['regular', 'Regular'], ['fine', 'Fine'], ['bold', 'Bold']] },
  { key: 'camera', name: 'Camera', ask: 'What the camera does while it plays.',
    options: [['still', 'Still'], ['drift', 'Slow drift'], ['push', 'Push in']] },
  { key: 'card', name: 'Title card', ask: 'How the first frame, the thumbnail, sets the title.',
    options: [['veil', 'Title at the left, over a veil'], ['centre', 'Centred, over a blur'], ['band', 'In a band across the bottom']] },
];
const TODAY = Object.fromEntries(DIMS.map((d) => [d.key, d.options[0][0]]));
const label = (key, v) => DIMS.find((d) => d.key === key).options.find((o) => o[0] === v)[1];

const GROUNDS = { black: '#000306', navy: '#071433', paper: '#f2eee4' };
const PALETTES = {   // [field, hero] on a dark ground, then on paper
  neon:   { dark: ['#27f2ff', '#ff9d1a'], light: ['#00788a', '#c25e00'] },
  violet: { dark: ['#b9a8ff', '#ffb547'], light: ['#5a46c8', '#b86e00'] },
  sunset: { dark: ['#ff7a90', '#ffd166'], light: ['#b8324f', '#9a6a00'] },
  ink:    { dark: ['#a9b8cc', '#e8a33d'], light: ['#34485f', '#b0661a'] },
};
const FACES = {
  unbounded: '800 {px}px Unbounded, system-ui, sans-serif',
  bricolage: '800 {px}px "Bricolage Grotesque", system-ui, sans-serif',
  slab: '700 {px}px "Zilla Slab", Georgia, serif',
};
const PACE = { quick: 0.55, steady: 1, slow: 1.7 };
const DOT = { fine: 1.7, regular: 2.8, bold: 4.4 };          // radius, px at 1080 high
const GLOW = { flat: 0, soft: 2.2, neon: 4.5 };              // blur as a multiple of the dot radius

const TITLE = 'Why do primes line up?';
const SUB = 'The primes up to 10,000, wound into a spiral';
const LINES = [
  'Each dot is a prime, wound out from 1 in a spiral.',
  `The gold dots are n² + n + 41: prime for every n from 0 to ${eulerRun - 1}.`,
];
const KEYWORDS = ['Primes', 'n² + n + 41'];

// ---------------------------------------------------------------------------
// Drawing. One frame is 16:9, drawn at the canvas's own pixel size; sizes are
// given at 1080 high and scaled.

const cache = new Map();   // the spiral, drawn once per look, as a bitmap

function scene(look, size) {
  const id = [look.ground, look.palette, look.glow, look.weight, look.density, size].join('|');
  if (cache.has(id)) return cache.get(id);
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const light = look.ground === 'paper';
  const [field, hero] = PALETTES[look.palette][light ? 'light' : 'dark'];
  const u = size / 1080;
  const rDot = DOT[look.weight] * u;
  const half = size / 2, scale = (half - rDot * 6) / RMAX;
  const dim = { hero: 0.22, balanced: 0.78, all: 0.78 }[look.density];
  const dots = (list, colour, alpha, r) => {
    g.fillStyle = colour;
    g.globalAlpha = alpha;
    g.beginPath();
    for (const k of list) {
      const [x, y] = pos(k);
      g.moveTo(half + x * scale + r, half + y * scale);
      g.arc(half + x * scale, half + y * scale, r, 0, 2 * Math.PI);
    }
    g.fill();
  };
  const pass = (blur, core) => {
    g.shadowColor = 'transparent';
    g.shadowBlur = 0;
    if (look.density === 'all') dots(COMPOSITES, field, light ? 0.16 : 0.13, rDot * 0.7);
    if (blur) { g.shadowBlur = blur; g.shadowColor = field; }
    const plain = PRIMES.filter((k) => !euler.has(k));
    dots(plain, field, dim, rDot);
    if (blur) g.shadowColor = hero;
    dots([...euler], hero, 1, rDot * 1.25);
    if (core) {   // the white-hot centre of a neon mark
      g.shadowBlur = 0;
      dots([...euler], '#fff3df', 0.85, rDot * 0.5);
    }
  };
  pass(GLOW[look.glow] * rDot, look.glow === 'neon' && !light);
  g.globalAlpha = 1;
  const out = { canvas: c, scale, half };
  if (cache.size > 40) cache.delete(cache.keys().next().value);
  cache.set(id, out);
  return out;
}

const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

/** Times for one loop of the clip, in seconds. */
function timeline(look) {
  const p = PACE[look.pace];
  const card = 1.5, fade = 0.35, grow = 4 * p, hold = 1.6 * p + 0.6;
  return { card, fade, grow, hold, total: card + fade + grow + hold };
}

/**
 * Draws one frame of the clip at time t (seconds) into ctx, w × h pixels.
 * @param {CanvasRenderingContext2D} ctx
 */
function frame(ctx, w, h, look, t, still = false) {
  const T = timeline(look);
  const u = h / 1080;
  const light = look.ground === 'paper';
  const [field, hero] = PALETTES[look.palette][light ? 'light' : 'dark'];
  const ink = light ? '#151a22' : '#eef0ff';
  ctx.save();
  ctx.fillStyle = GROUNDS[look.ground];
  ctx.fillRect(0, 0, w, h);

  // Where the clip is: on the card, fading from it, growing, or holding.
  const onCard = t < T.card + T.fade;
  const tg = t - T.card - T.fade;                      // time since the growth began
  const grow = still ? 1 : onCard ? 0 : ease(tg / T.grow);        // the card fades into an empty ground
  const cardAlpha = still ? 1 : t < T.card ? 1 : onCard ? 1 - (t - T.card) / T.fade : 0;
  const play = still || onCard ? 0 : Math.min(1, tg / (T.grow + T.hold));

  // The camera. The card shows the end of the move, so the thumbnail is the
  // money shot; during the clip the move runs from its start.
  const side = Math.round(h * 0.98);
  const sc = scene(look, Math.min(2200, Math.round(side * 1.35)));
  const cam = (p) => {
    if (look.camera === 'push') return { z: 1 + 0.42 * ease(p), x: -0.17 * ease(p), y: 0.02 * ease(p) };
    if (look.camera === 'drift') return { z: 1.06, x: 0.05 - 0.1 * p, y: 0.015 - 0.03 * p };
    return { z: 1, x: 0, y: 0 };
  };
  // (c.x, c.y) is the point of the spiral at the centre of the screen, in
  // spiral widths; z is the zoom. shift moves the whole picture sideways.
  const drawSpiral = (p, reveal, blurred, shift = 0) => {
    if (reveal <= 0) return;
    const c = cam(p);
    const s = (side / sc.canvas.width) * c.z;
    const ox = w / 2 + shift - c.x * side * c.z, oy = h / 2 - c.y * side * c.z;
    ctx.save();
    if (reveal < 1) {   // the spiral grows in number order: radius √n shows every n up to it
      ctx.beginPath();
      ctx.arc(ox, oy, Math.max(0.5, reveal * RMAX * sc.scale * s * 1.004), 0, 2 * Math.PI);
      ctx.clip();
    }
    ctx.translate(ox, oy);
    ctx.scale(s, s);
    if (blurred) {
      const tiny = document.createElement('canvas');
      tiny.width = tiny.height = 96;
      tiny.getContext('2d').drawImage(sc.canvas, 0, 0, 96, 96);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(tiny, -sc.canvas.width / 2, -sc.canvas.height / 2, sc.canvas.width, sc.canvas.height);
    } else {
      ctx.drawImage(sc.canvas, -sc.canvas.width / 2, -sc.canvas.height / 2);
    }
    ctx.restore();
  };

  if (cardAlpha < 1) drawSpiral(play, grow, false);

  // Captions, once the card has gone.
  if (!still && !onCard) caption(ctx, w, h, look, tg / T.grow, ink, hero, light);

  // The title card over the money shot.
  if (cardAlpha > 0) {
    ctx.globalAlpha = cardAlpha;
    ctx.fillStyle = GROUNDS[look.ground];
    ctx.fillRect(0, 0, w, h);
    drawSpiral(1, 1, look.card === 'centre', look.card === 'veil' ? w * 0.17 : 0);
    titleCard(ctx, w, h, look, ink, hero, light);
    ctx.globalAlpha = 1;
  }
  credits(ctx, w, h, light);
  ctx.restore();
}

// The house credits, on every frame as in the videos (video 20261231a, two
// corners): the stamp upper left; data over art, lower right. The stamp is
// the group tag alone: this page belongs to no project, so it has no
// project tag (viz 20261230a, Corners).
const STAMP = '#DataArts · 2026-12-28';
const DATA_BY = 'data by the primes', ART_BY = 'art by @joelisjoel + Claude';
function credits(ctx, w, h, light) {
  const u = h / 1080, size = Math.max(4, 24 * u);
  ctx.save();
  ctx.font = `400 ${size}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = light ? 'rgba(21, 26, 34, 0.62)' : 'rgba(214, 228, 232, 0.55)';
  if (!light) { ctx.shadowColor = 'rgba(0, 0, 0, 0.8)'; ctx.shadowBlur = 4 * u; }
  const x0 = w * 0.05, x1 = w * 0.95, y0 = h * 0.05, y1 = h * 0.95, row = size * 1.5;
  ctx.textAlign = 'left';
  ctx.fillText(STAMP, x0, y0 + row / 2);
  ctx.textAlign = 'right';
  ctx.fillText(DATA_BY, x1, y1 - row * 1.5);
  ctx.fillText(ART_BY, x1, y1 - row * 0.5);
  ctx.restore();
}

function fit(ctx, text, font, px, maxW) {
  let size = px;
  ctx.font = font.replace('{px}', size);
  while (ctx.measureText(text).width > maxW && size > 8) { size *= 0.94; ctx.font = font.replace('{px}', size); }
  return size;
}

function wrap(ctx, text, maxW) {
  const words = text.split(' '), lines = [];
  let line = '';
  for (const wd of words) {
    const next = line ? line + ' ' + wd : wd;
    if (ctx.measureText(next).width > maxW && line) { lines.push(line); line = wd; } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

function titleCard(ctx, w, h, look, ink, hero, light) {
  const u = h / 1080;
  const font = FACES[look.face];
  const veil = light ? '242, 238, 228' : '0, 3, 6';
  const subFont = `500 ${Math.round(30 * u)}px system-ui, sans-serif`;
  ctx.textBaseline = 'alphabetic';
  if (look.card === 'veil') {
    const gr = ctx.createLinearGradient(0, 0, w * 0.62, 0);
    gr.addColorStop(0, `rgba(${veil}, 0.92)`);
    gr.addColorStop(0.7, `rgba(${veil}, 0.55)`);
    gr.addColorStop(1, `rgba(${veil}, 0)`);
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, w * 0.62, h);
    ctx.textAlign = 'left';
    const x = 96 * u, maxW = w * 0.46;
    ctx.font = font.replace('{px}', 104 * u);
    const lines = wrap(ctx, TITLE, maxW);
    const lh = 118 * u;
    let y = h / 2 - (lines.length * lh) / 2 + lh * 0.78;
    ctx.fillStyle = ink;
    for (const l of lines) { ctx.fillText(l, x, y); y += lh; }
    ctx.font = subFont;
    ctx.fillStyle = hero;
    ctx.fillText(SUB, x, y + 8 * u, maxW);
  } else if (look.card === 'centre') {
    ctx.fillStyle = `rgba(${veil}, 0.5)`;
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    const px = fit(ctx, TITLE, font, 112 * u, w * 0.86);
    ctx.fillStyle = ink;
    ctx.fillText(TITLE, w / 2, h / 2 + px * 0.3);
    ctx.font = subFont;
    ctx.fillStyle = hero;
    ctx.fillText(SUB, w / 2, h / 2 + px * 0.3 + 64 * u, w * 0.86);
  } else {
    const bh = 250 * u, by = h - bh - 120 * u;
    ctx.fillStyle = `rgba(${veil}, 0.86)`;
    ctx.fillRect(0, by, w, bh);
    ctx.fillStyle = hero;
    ctx.fillRect(0, by, w, 6 * u);
    ctx.textAlign = 'left';
    const px = fit(ctx, TITLE, font, 100 * u, w - 192 * u);
    ctx.fillStyle = ink;
    ctx.fillText(TITLE, 96 * u, by + 46 * u + px * 0.8);
    ctx.font = subFont;
    ctx.fillStyle = hero;
    ctx.fillText(SUB, 96 * u, by + 46 * u + px * 0.8 + 56 * u, w - 192 * u);
  }
  ctx.textAlign = 'left';
}

function caption(ctx, w, h, look, p, ink, hero, light) {
  const u = h / 1080;
  const which = p < 0.5 ? 0 : 1;
  const local = Math.min(1, (p - which * 0.5) / 0.5);
  if (p < 0.04) return;
  ctx.textBaseline = 'alphabetic';
  if (look.captions === 'keywords') {
    const word = KEYWORDS[which];
    const px = fit(ctx, word, FACES[look.face], 120 * u, w * 0.8);
    ctx.textAlign = 'center';
    ctx.globalAlpha = Math.min(1, local * 5);
    ctx.lineWidth = 10 * u;
    ctx.strokeStyle = light ? 'rgba(242,238,228,0.85)' : 'rgba(0,3,6,0.75)';
    ctx.strokeText(word, w / 2, h - 150 * u);
    ctx.fillStyle = which ? hero : ink;
    ctx.fillText(word, w / 2, h - 150 * u);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
    return;
  }
  const text = LINES[which];
  ctx.font = `600 ${Math.round(44 * u)}px system-ui, sans-serif`;
  const lines = wrap(ctx, text, w * 0.7);
  const lh = 56 * u;
  const y0 = h - 140 * u - (lines.length - 1) * lh;   // clear of the credits below
  ctx.textAlign = 'center';
  if (look.captions === 'band') {
    const bw = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 56 * u;
    ctx.fillStyle = light ? 'rgba(242,238,228,0.9)' : 'rgba(0,3,6,0.72)';
    ctx.fillRect(w / 2 - bw / 2, y0 - 46 * u, bw, lines.length * lh + 26 * u);
    ctx.fillStyle = ink;
    lines.forEach((l, i) => ctx.fillText(l, w / 2, y0 + i * lh));
  } else {   // word by word: each word lights as it is said; the one being said is gold
    const words = text.split(' ');
    const said = Math.floor(local * words.length * 1.25);
    let n = 0;
    lines.forEach((l, i) => {
      const ws = l.split(' ');
      let x = w / 2 - ctx.measureText(l).width / 2;
      ctx.textAlign = 'left';
      for (const wd of ws) {
        const done = n < said, now = n === said - 1;
        ctx.globalAlpha = done ? 1 : 0.28;
        ctx.lineWidth = 8 * u;
        ctx.strokeStyle = light ? 'rgba(242,238,228,0.85)' : 'rgba(0,3,6,0.8)';
        ctx.strokeText(wd, x, y0 + i * lh);
        ctx.fillStyle = now ? hero : ink;
        ctx.fillText(wd, x, y0 + i * lh);
        x += ctx.measureText(wd + ' ').width;
        n++;
      }
    });
    ctx.globalAlpha = 1;
  }
  ctx.textAlign = 'left';
}

// ---------------------------------------------------------------------------
// The test: one dimension at a time, the current favourite against the next
// option, so three options take two picks and four take three.

// "same" lists, by letter (a = ground … j = title card), the dimensions
// where every round was "Same to me": no preference, kept apart from a
// real choice of today's look (Quality, Dec 28).
const LETTERS = 'abcdefghij';
const SPEC = {
  views: ['pick', 'result'],
  keys: {
    ...Object.fromEntries(DIMS.map((d) => [d.key, d.options.map((o) => o[0])])),
    same: (v) => /^[a-j]{1,10}$/.test(v),
  },
};

const picks = {};          // the dimensions decided so far
const tied = new Set();    // the decided dimensions with no preference
let sameOnly = true;       // every round of the current dimension was "Same to me"
let view = 'pick';
let round = 0;             // which challenger is up in the current dimension
let champ = null;          // the current favourite in the current dimension

const $ = (s) => document.querySelector(s);
const current = () => DIMS.find((d) => !(d.key in picks));
const look = (over = {}) => ({ ...TODAY, ...picks, ...over });
const state = () => {
  const same = DIMS.map((d, i) => (tied.has(d.key) ? LETTERS[i] : '')).join('');
  return { view, keys: { ...picks, ...(same ? { same } : {}) } };
};
const keep = keepAddress(state);

function load() {
  const s = readView(location.hash, SPEC);
  for (const k of Object.keys(picks)) delete picks[k];
  tied.clear();
  const { same = '', ...chosen } = s.keys || {};
  Object.assign(picks, chosen);
  for (const ch of String(same)) { const d = DIMS[LETTERS.indexOf(ch)]; if (d && d.key in picks) tied.add(d.key); }
  view = s.view === 'result' && !current() ? 'result' : current() ? 'pick' : 'result';
  startDim();
}

function startDim() {
  const d = current();
  round = 1;
  sameOnly = true;
  champ = d ? d.options[0][0] : null;
  render();
}

function pairing() {
  const d = current();
  const challenger = d.options[round][0];
  const flip = (DIMS.indexOf(d) + round) % 2 === 1;   // the favourite isn't always on top
  return flip ? [challenger, champ] : [champ, challenger];
}

function choose(v, same = false) {
  const d = current();
  if (!d) return;
  if (!same) sameOnly = false;
  champ = v;
  round++;
  if (round >= d.options.length) {
    picks[d.key] = champ;
    if (sameOnly) tied.add(d.key); else tied.delete(d.key);
    if (!current()) view = 'result';
    keep();
    if (current()) startDim();
    else render();
    return;
  }
  render();
}

function back() {
  const d = current();
  const done = DIMS.filter((x) => x.key in picks);
  if (view === 'result' || (d && round === 1)) {
    const last = done[done.length - 1];
    if (!last) return;
    delete picks[last.key];
    tied.delete(last.key);
    view = 'pick';
    keep();
    startDim();
  } else if (d) {
    startDim();
  }
}

// ---------------------------------------------------------------------------
// The page.

const A = $('#a'), B = $('#b'), R = $('#r');
let pair = [];
const reduce = matchMedia('(prefers-reduced-motion: reduce)');

function size(canvas) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.round(canvas.clientWidth * dpr), h = Math.round(w * 9 / 16);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
}

function render() {
  const d = current();
  document.body.dataset.view = view;
  $('#count').textContent = view === 'result' ? 'Your look' : `${DIMS.indexOf(d) + 1} of ${DIMS.length}`;
  $('#bar').style.width = (100 * Object.keys(picks).length / DIMS.length) + '%';
  $('#back').disabled = Object.keys(picks).length === 0 && (!d || round === 1);
  if (view === 'pick') {
    pair = pairing();
    $('#dim').textContent = d.name + ':';
    $('#asktext').textContent = d.ask + (Object.keys(picks).length === 0 && round === 1 ? ' Tap the clip you\'d rather watch.' : '');
    $('#la').textContent = label(d.key, pair[0]);
    $('#lb').textContent = label(d.key, pair[1]);
    $('#round').textContent = d.options.length > 2 ? `Round ${round} of ${d.options.length - 1}` : '';
  } else {
    const kept = DIMS.filter((x) => picks[x.key] === TODAY[x.key] && !tied.has(x.key)).length;
    const changed = DIMS.filter((x) => picks[x.key] !== TODAY[x.key]).length;
    const none = tied.size ? `, and had no preference on ${tied.size}` : '';
    $('#dim').textContent = 'Your look.';
    $('#asktext').textContent = `You kept ${kept} of today's ${DIMS.length} choices, changed ${changed}${none}. Share this page to send your picks: they're all in its link.`;
    const ul = $('#summary');
    ul.replaceChildren(...DIMS.map((x) => {
      const li = document.createElement('li');
      const b = document.createElement('b');
      b.textContent = x.name;
      const s = document.createElement('span');
      s.textContent = label(x.key, picks[x.key]) +
        (tied.has(x.key) ? ' (no preference, so today\'s)' : picks[x.key] === TODAY[x.key] ? ' (today)' : ' (a change)');
      li.append(b, s);
      return li;
    }));
  }
  t0 = performance.now();
}

let t0 = performance.now();
function tick(now) {
  const d = current();
  if (view === 'pick' && d) {
    for (const [cv, v] of [[A, pair[0]], [B, pair[1]]]) {
      size(cv);
      const lk = look({ [d.key]: v });
      const T = timeline(lk);
      const t = reduce.matches ? 0 : ((now - t0) / 1000) % T.total;
      frame(cv.getContext('2d'), cv.width, cv.height, lk, t, reduce.matches);
    }
  } else if (view === 'result') {
    size(R);
    const lk = look();
    const T = timeline(lk);
    const t = reduce.matches ? 0 : ((now - t0) / 1000) % T.total;
    frame(R.getContext('2d'), R.width, R.height, lk, t, reduce.matches);
  }
  requestAnimationFrame(tick);
}

for (const [el, i] of [[A, 0], [B, 1]]) {
  el.addEventListener('click', () => choose(pair[i]));
  el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(pair[i]); } });
}
$('#pa').addEventListener('click', () => choose(pair[0]));
$('#pb').addEventListener('click', () => choose(pair[1]));
$('#same').addEventListener('click', () => choose(champ, true));
$('#back').addEventListener('click', back);
$('#again').addEventListener('click', () => { for (const k of Object.keys(picks)) delete picks[k]; tied.clear(); view = 'pick'; keep(); startDim(); });
addEventListener('hashchange', load);

const menu = sharePanel($('#share'), {
  piece: 'style-explorer',
  title: 'Pick a look: the style explorer',
  text: 'Ten this-or-that picks of how a data video looks. My picks are in the link.',
  getState: state,
  describe: (s) => `${Object.keys(s.keys || {}).length} of ${DIMS.length} picks, in the link`,
  download: {
    label: 'Download picture',
    name: () => 'style-explorer-my-look.png',
    blob: () => new Promise((res) => {
      const c = document.createElement('canvas');
      c.width = 1920; c.height = 1080;
      frame(c.getContext('2d'), 1920, 1080, look(), 0, true);
      c.toBlob(res, 'image/png');
    }),
  },
});
void menu;

// For checks (Quality, Playwright): the data and the look, read-only.
window.STYLEX = {
  dims: DIMS.map((d) => ({ key: d.key, options: d.options.map((o) => o[0]) })),
  picks: () => ({ ...picks }), tied: () => [...tied], view: () => view, pair: () => [...pair],
  counts: { numbers: N, primes: PRIMES.length, eulerPrimes: euler.size, eulerRun },
  choose, frame, look,
};

document.fonts.load('800 40px Unbounded');
document.fonts.load('800 40px "Bricolage Grotesque"');
document.fonts.load('700 40px "Zilla Slab"');
document.fonts.ready.then(() => cache.clear());
load();
requestAnimationFrame(tick);
