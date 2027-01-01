/* Plus: an adding game. Ten sums against the clock, on a trip to the Moon, at two levels:
   level 1 adds two one-digit numbers, level 2 a one-digit and a two-digit number.
   Players, best times, badges and the score boards (one per level) stay on this device
   (localStorage). Nothing is sent anywhere; the only files it loads are its own. */
(() => {
  'use strict';

  const ROUND = 10;                 // sums per round
  const LEVELS = [1, 2];
  const MAXLEN = { 1: 2, 2: 3 };    // digits the pad takes: answers run to 18, or to 108
  const STAR2 = 60, STAR3 = 40;     // seconds for a round: two stars, three stars
  const AVATARS = ['🦊', '🐢', '🐙', '🦄', '🐸', '🐼', '🦁', '🐝'];
  const BADGES = [
    { id: 'first', icon: '🌱', label: 'First round', test: () => true },
    { id: 'perfect', icon: '🎯', label: 'No wrong tries', test: r => r.misses === 0 },
    { id: 's60', icon: '🚀', label: 'Under a minute', test: r => r.time < 60 },
    { id: 's40', icon: '⚡', label: 'Under 40 seconds', test: r => r.time < 40 },
    { id: 's30', icon: '🌟', label: 'Under 30 seconds', test: r => r.time < 30 },
    { id: 'best', icon: '🏆', label: 'Beat your best', test: r => r.newBest },
    { id: 'hundred', icon: '💯', label: '100 sums', test: (r, p) => p.solved >= 100 },
  ];
  const KEY = 'plus.v2', OLD = 'plus.v1';   // v1 was saved before there were levels

  // mastery of a round of ten: 15 seconds is 100%, 20 seconds 80%, and it falls off from there but never reaches 0
  const mastery = t => (t > 0 ? Math.min(100, Math.round(100 * Math.pow(15 / t, 0.7757))) : 100);

  // ---------- saved state ----------
  function fromV1(o) {             // everything saved before levels becomes level 1
    const players = {};
    Object.keys(o.players || {}).forEach(i => {
      const p = o.players[i] || {};
      players[i] = { name: p.name || '', lv: { 1: { best: p.best != null ? p.best : null, rounds: p.rounds || 0,
                                                     solved: p.solved || 0, badges: p.badges || {} } } };
    });
    return { who: o.who || 0, sound: o.sound !== false, level: 1, players, boards: { 1: Array.isArray(o.board) ? o.board : [] } };
  }
  function load() {
    try {
      const now = JSON.parse(localStorage.getItem(KEY));
      if (now) return now;
      const old = JSON.parse(localStorage.getItem(OLD));
      return old ? fromV1(old) : {};
    } catch (e) { return {}; }
  }
  const S = Object.assign({ who: 0, sound: true, level: 1, players: {}, boards: {} }, load());
  if (!(S.who >= 0 && S.who < AVATARS.length)) S.who = 0;
  if (!LEVELS.includes(S.level)) S.level = 1;
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* private mode: play on, unsaved */ }
  }
  function player(i) {
    if (!S.players[i]) S.players[i] = { name: '', lv: {} };
    if (!S.players[i].lv) S.players[i].lv = {};
    return S.players[i];
  }
  function stats(i, L) {           // one player's best time, rounds, sums and badges at one level
    const lv = player(i).lv;
    if (!lv[L]) lv[L] = { best: null, rounds: 0, solved: 0, badges: {} };
    return lv[L];
  }
  function board(L) {
    if (!Array.isArray(S.boards[L])) S.boards[L] = [];
    return S.boards[L];
  }

  // ---------- helpers ----------
  const $ = id => document.getElementById(id);
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  const fmt = t => (Math.round(t * 10) / 10).toFixed(1);
  const screens = ['home', 'count', 'play', 'done', 'board'];
  function show(name) {
    screens.forEach(s => { $(s).hidden = s !== name; });
    if (name === 'home') drawHome();
  }

  // ---------- sound: the house voice says the numbers; soft tones for the rest ----------
  let ctx = null;
  const clips = {}, asked = new Set();
  const nums = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => 'n' + (from + i));
  const CLIPS = { 1: ['go', 'best'].concat(nums(0, 18)), 2: nums(19, 108) };   // level 2 also needs level 1's
  function loadClips(L) {          // only the clips a level needs; a missing one falls back to a tick
    if (!ctx) return;
    LEVELS.filter(l => l <= L).forEach(l => CLIPS[l].forEach(name => {
      if (asked.has(name)) return;
      asked.add(name);
      fetch('voice/' + name + '.mp3')
        .then(r => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
        .then(buf => new Promise((ok, no) => ctx.decodeAudioData(buf, ok, no)))
        .then(b => { clips[name] = b; })
        .catch(() => { asked.delete(name); });
    }));
  }
  function audioStart() {          // must run inside a tap (iOS)
    if (!S.sound) return;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
    }
    loadClips(S.level);
  }
  function say(name) {
    if (!S.sound || !ctx || !clips[name]) return;
    if (ctx.state === 'suspended') ctx.resume();
    const s = ctx.createBufferSource();
    s.buffer = clips[name];
    s.connect(ctx.destination);
    s.start();
  }
  function tone(freqs, dur, type, vol) {
    if (!S.sound || !ctx) return;
    if (ctx.state === 'suspended') ctx.resume();
    let t = ctx.currentTime;
    freqs.forEach(f => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(ctx.destination);
      o.start(t); o.stop(t + dur + 0.02);
      t += dur * 0.7;
    });
  }
  const tick = () => tone([660], 0.12, 'sine', 0.12);
  const boop = () => tone([220, 196], 0.16, 'triangle', 0.10);   // gentle, low, short
  const twinkle = n => tone([784, 988, 1175].slice(0, n), 0.16, 'sine', 0.1);

  // ---------- home ----------
  function drawHome() {
    const who = $('who');
    who.textContent = '';
    AVATARS.forEach((a, i) => {
      const b = el('button', 'avatar', a);
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(i === S.who));
      const nm = (S.players[i] && S.players[i].name) || '';
      b.setAttribute('aria-label', nm || 'Player ' + (i + 1));
      b.addEventListener('click', () => { S.who = i; save(); drawHome(); });
      who.appendChild(b);
    });
    document.querySelectorAll('#levels .level').forEach(b => {
      b.setAttribute('aria-checked', String(Number(b.dataset.level) === S.level));
    });
    const p = player(S.who), st = stats(S.who, S.level);
    $('meName').textContent = p.name;
    $('meBest').textContent = st.best != null ? '🏆 ' + fmt(st.best) : '';
    const shelf = $('shelf');
    shelf.textContent = '';
    BADGES.forEach(bd => {
      const n = st.badges[bd.id] || 0;
      const s = el('span', 'badge' + (n ? '' : ' locked'), bd.icon);
      s.title = bd.label;
      s.setAttribute('aria-label', bd.label + (n ? '' : ' (not yet)'));
      if (n > 1) s.appendChild(el('span', 'count', String(n)));
      shelf.appendChild(s);
    });
    $('sound').textContent = S.sound ? '🔊' : '🔇';
    $('sound').setAttribute('aria-label', S.sound ? 'Sound on' : 'Sound off');
  }

  // ---------- a round ----------
  let probs = [], at = 0, entry = '', state = 'idle', misses = 0, tried = false, lvl = 1;
  let spent = 0, since = 0, clockTimer = 0, timers = [], lastRow = null;
  const later = (fn, ms) => { timers.push(setTimeout(fn, ms)); };
  function clearTimers() { timers.forEach(clearTimeout); timers = []; clearInterval(clockTimer); }
  const pick = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));

  function makeRound(L) {
    const seen = new Set(), out = [];
    while (out.length < ROUND) {
      let a, b;
      if (L === 2) {               // 1–9 and 10–99, either one first: answers from 11 to 108
        const one = pick(1, 9), two = pick(10, 99);
        [a, b] = Math.random() < 0.5 ? [one, two] : [two, one];
      } else {
        a = pick(0, 9); b = pick(0, 9);
        if (a === 0 && b === 0) continue;
      }
      const k = a + '+' + b;
      if (seen.has(k)) continue;
      const prev = out[out.length - 1];
      if (prev && prev.a + prev.b === a + b) continue;   // a new answer each time
      seen.add(k);
      out.push({ a, b });
    }
    return out;
  }

  function start() {
    lvl = S.level;
    audioStart();
    clearTimers();
    probs = makeRound(lvl); at = 0; misses = 0; spent = 0;
    $('play').classList.toggle('lv2', lvl === 2);
    show('count');
    const steps = ['3', '2', '1', 'go'];
    steps.forEach((s, i) => later(() => {
      const c = $('countNum');
      c.textContent = s === 'go' ? '🚀' : s;            // liftoff
      c.classList.toggle('go-word', s === 'go');
      c.style.animation = 'none'; void c.offsetWidth; c.style.animation = '';
      say(s === 'go' ? 'go' : 'n' + s);
    }, i * 800));
    later(() => { show('play'); drawDots(); ask(); }, steps.length * 800);
  }

  // progress: a rocket flies from the Earth to the Moon, one hop per right answer
  function drawDots() {
    const d = $('dots');
    d.textContent = '';
    for (let i = 0; i < ROUND; i++) {   // star i sits at (i + 1) tenths of the way; the last one by the Moon
      const li = el('li', i < at ? 'done' : i === at ? 'now' : '');
      li.style.left = (100 * (i + 1) / ROUND) + '%';
      d.appendChild(li);
    }
    $('rocket').style.left = (100 * Math.min(at, ROUND) / ROUND) + '%';
    $('trip').setAttribute('aria-valuenow', String(Math.min(at, ROUND)));
  }

  // a wrong try keeps the clock running; only the cheer after a right answer pauses it
  function clockNow() { return spent + (state === 'ask' || state === 'oops' ? (performance.now() - since) / 1000 : 0); }
  function drawClock() { $('clock').textContent = String(Math.floor(clockNow())); }

  function ask() {
    const p = probs[at];
    $('a').textContent = p.a;
    $('b').textContent = p.b;
    entry = ''; tried = false;
    drawAns('');
    $('hint').hidden = true;
    drawDots();
    state = 'ask';
    since = performance.now();
    clearInterval(clockTimer);
    clockTimer = setInterval(drawClock, 250);
    drawClock();
  }

  function drawAns(cls) {
    const ans = $('ans');
    ans.className = 'ans' + (entry ? '' : ' empty') + (cls ? ' ' + cls : '');
    ans.textContent = entry || '?';
  }

  function press(d) {
    if (state !== 'ask' || entry.length >= MAXLEN[lvl]) return;
    entry += d;
    const want = String(probs[at].a + probs[at].b);
    if (entry === want) return right();
    if (entry.length >= want.length) return wrong();
    drawAns('');
  }
  function back() {
    if (state !== 'ask' || !entry) return;
    entry = entry.slice(0, -1);
    drawAns('');
  }

  function right() {
    spent += (performance.now() - since) / 1000;   // the clock stops while we cheer
    state = 'cheer';
    clearInterval(clockTimer);
    drawClock();
    drawAns('right');
    const sum = probs[at].a + probs[at].b;
    if (clips['n' + sum] && S.sound) say('n' + sum); else tick();
    at++;
    drawDots();
    later(() => (at >= ROUND ? finish() : ask()), 700);
  }

  function wrong() {
    misses++;
    state = 'oops';
    drawAns('oops');
    boop();
    if (!tried) { tried = true; drawHint(); }
    later(() => { entry = ''; if (state === 'oops') { state = 'ask'; drawAns(''); } }, 550);
  }

  // counting help: a one-digit number as dots, five to a row; a two-digit one as tens and ones,
  // a rod of ten for each ten and a short stack for the ones, so 34 is three rods and four
  function drawHint() {
    const p = probs[at];
    [['ha', p.a], ['hb', p.b]].forEach(([id, n]) => {
      const f = $(id);
      f.textContent = '';
      f.classList.toggle('tens', n >= 10);
      if (n >= 10) {
        for (let i = 0; i < Math.floor(n / 10); i++) f.appendChild(el('i', 'rod'));
        if (n % 10) {
          const ones = el('span', 'ones');
          for (let i = 0; i < n % 10; i++) ones.appendChild(el('i', 'on'));
          f.appendChild(ones);
        }
      } else {
        const cells = n > 5 ? 10 : 5;
        for (let i = 0; i < cells; i++) f.appendChild(el('i', i < n ? 'on' : 'off'));
      }
    });
    $('hint').hidden = false;
  }

  function quit() { clearTimers(); state = 'idle'; show('home'); }

  // ---------- the end of a round ----------
  function finish() {
    state = 'idle';
    clearTimers();
    const time = Math.round(spent * 10) / 10;
    const st = stats(S.who, lvl);
    const prev = st.best;
    const r = { time, misses, newBest: prev != null && time < prev };
    st.rounds++;
    st.solved += ROUND;
    if (prev == null || time < prev) st.best = time;
    const earned = BADGES.filter(b => b.test(r, st));
    const fresh = earned.filter(b => !st.badges[b.id]);
    earned.forEach(b => { st.badges[b.id] = (st.badges[b.id] || 0) + 1; });
    const stars = 1 + (time < STAR2 ? 1 : 0) + (time < STAR3 ? 1 : 0);
    const entryRow = { p: S.who, t: time, s: stars, m: misses, d: Date.now() };
    const rows = board(lvl);
    rows.push(entryRow);
    rows.sort((x, y) => x.t - y.t || x.d - y.d);
    S.boards[lvl] = rows.slice(0, 20);
    lastRow = entryRow;
    save();

    $('doneWho').textContent = AVATARS[S.who];
    const tm = $('time');
    tm.textContent = fmt(time);
    tm.appendChild(el('small', '', 's'));
    const sr = $('stars');
    sr.textContent = '';
    for (let i = 0; i < 3; i++) {
      const s = el('span', i < stars ? '' : 'dim', '⭐');
      if (i < stars) s.style.animationDelay = (0.25 + i * 0.3) + 's';
      sr.appendChild(s);
    }
    sr.setAttribute('aria-label', stars + ' of 3 stars');
    drawMastery(mastery(time), mastery(st.best));
    $('newBest').hidden = !r.newBest;
    const ea = $('earned');
    ea.textContent = '';
    fresh.forEach((b, i) => {
      const s = el('span', '', b.icon);
      s.title = b.label;
      s.setAttribute('aria-label', 'New badge: ' + b.label);
      s.style.animationDelay = (1.2 + i * 0.25) + 's';
      ea.appendChild(s);
    });
    show('done');
    later(() => twinkle(stars), 250);
    if (r.newBest) later(() => say('best'), 1300);
  }

  // the mastery bar: this round's mastery as the fill, the player's best at this level as a mark
  function drawMastery(now, best) {
    $('mPct').textContent = now + '%';
    $('mBestText').textContent = 'Best ' + best + '%';
    const fill = $('mFill');
    fill.style.width = '0%';        // starts empty and grows in once the screen shows
    later(() => { fill.style.width = now + '%'; }, 450);
    $('mBest').style.left = best + '%';
  }

  // ---------- the score board (the chosen level's) ----------
  function drawBoard() {
    const list = $('boardList');
    list.textContent = '';
    $('boardLv').textContent = S.level === 2 ? '7+34' : '3+4';
    $('boardTitle').setAttribute('aria-label', 'Scores, level ' + S.level);
    const rows = board(S.level).slice(0, 10);
    $('boardEmpty').hidden = rows.length > 0;
    const medals = ['🥇', '🥈', '🥉'];
    rows.forEach((row, i) => {
      const li = el('li', row === lastRow ? 'fresh' : '');
      li.appendChild(el('span', 'rank', medals[i] || String(i + 1)));
      li.appendChild(el('span', 'pic', AVATARS[row.p] || '🙂'));
      li.appendChild(el('span', 'nm', (S.players[row.p] && S.players[row.p].name) || ''));
      li.appendChild(el('span', 't', fmt(row.t)));
      li.appendChild(el('span', 'st', '⭐'.repeat(row.s || 1)));
      list.appendChild(li);
    });
    show('board');
  }

  // ---------- naming a player (for a grown-up; stays on this device) ----------
  function openName() {
    $('nameAvatar').textContent = AVATARS[S.who];
    $('nameInput').value = player(S.who).name;
    $('nameBox').hidden = false;
    $('nameInput').focus();
  }
  function closeName(keep) {
    if (keep) {
      player(S.who).name = $('nameInput').value.replace(/\s+/g, ' ').trim().slice(0, 12);
      save();
    }
    $('nameBox').hidden = true;
    drawHome();
  }

  // ---------- wiring ----------
  function buildPad() {
    const pad = $('pad');
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'back', '0', 'blank'].forEach(k => {
      const b = el('button', 'key' + (k === 'back' ? ' back' : k === 'blank' ? ' blank' : ''));
      b.type = 'button';
      if (k === 'back') { b.textContent = '⌫'; b.setAttribute('aria-label', 'Erase'); b.addEventListener('click', back); }
      else if (k === 'blank') { b.tabIndex = -1; b.setAttribute('aria-hidden', 'true'); }
      else { b.textContent = k; b.dataset.k = k; b.addEventListener('click', () => press(k)); }
      pad.appendChild(b);
    });
  }

  function flashKey(k) {
    const b = document.querySelector('.key[data-k="' + k + '"]');
    if (!b) return;
    b.classList.add('hit');
    setTimeout(() => b.classList.remove('hit'), 90);
  }

  document.addEventListener('DOMContentLoaded', () => {
    buildPad();
    $('go').addEventListener('click', start);
    $('again').addEventListener('click', start);
    $('quit').addEventListener('click', quit);
    $('toBoard').addEventListener('click', drawBoard);
    $('doneBoard').addEventListener('click', drawBoard);
    $('doneHome').addEventListener('click', () => show('home'));
    $('boardHome').addEventListener('click', () => show('home'));
    $('sound').addEventListener('click', () => { S.sound = !S.sound; save(); if (S.sound) audioStart(); drawHome(); });
    document.querySelectorAll('#levels .level').forEach(b => b.addEventListener('click', () => {
      S.level = Number(b.dataset.level); save(); drawHome();
    }));
    $('rename').addEventListener('click', openName);
    $('nameOk').addEventListener('click', () => closeName(true));
    $('nameCancel').addEventListener('click', () => closeName(false));
    $('nameInput').addEventListener('keydown', e => {
      if (e.key === 'Enter') closeName(true);
      if (e.key === 'Escape') closeName(false);
    });
    $('reset').addEventListener('click', () => {
      if (window.confirm('Clear all scores, best times and badges on this device?')) {
        S.boards = {}; S.players = {}; lastRow = null; save();
        try { localStorage.removeItem(OLD); } catch (e) { /* nothing to clear */ }
        drawBoard();
      }
    });
    document.addEventListener('keydown', e => {
      if (!$('nameBox').hidden) return;
      if (!$('play').hidden) {
        if (/^[0-9]$/.test(e.key)) { flashKey(e.key); press(e.key); e.preventDefault(); }
        else if (e.key === 'Backspace') { back(); e.preventDefault(); }
        else if (e.key === 'Escape') quit();
      } else if ((!$('home').hidden || !$('done').hidden) && (e.key === 'Enter' || e.key === ' ')) {
        if (document.activeElement && document.activeElement.tagName === 'BUTTON' &&
            document.activeElement.id !== 'go' && document.activeElement.id !== 'again') return;
        e.preventDefault();
        start();
      }
    });
    show('home');
  });
})();
