// Browser test for Plus (plus/): a full round at each level on five screens, with a wrong try and its hint,
// a v1 save carried over, the score boards, the mastery bar, the clips each level loads, and that every
// screen fits without scrolling. Serve the site first, then:
//   python3 -m http.server 8765 --bind 127.0.0.1 &      (from the repo's root; Jekyll isn't needed for plus/)
//   node plus/tools/test.js                              (PLUS=https://joelisjoel.org/plus/ to test the live page)
// SHOTS=<folder> also saves screenshots. Needs Playwright with Chromium. Prints one line per screen and
// exits 1 if anything failed. It plays at test speed, so times are a few seconds and mastery is 100%.
const { chromium, devices } = require('playwright');
const BASE = process.env.PLUS || 'http://127.0.0.1:8765/plus/';
const mastery = t => Math.min(100, Math.round(100 * Math.pow(15 / t, 0.7757)));
const V1 = { who: 0, sound: true, players: { 0: { name: 'Tester', best: 25.3, rounds: 3, solved: 30, badges: { first: 3, s30: 1 } } },
             board: [{ p: 0, t: 25.3, s: 3, m: 0, d: 1 }, { p: 0, t: 31.0, s: 3, m: 1, d: 2 }] };
(async () => {
  const browser = await chromium.launch(); const out = process.env.SHOTS; let failed = 0;
  const devs = [['i13', devices['iPhone 13']], ['se', devices['iPhone SE']], ['w320', { viewport: { width: 320, height: 568 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true }],
                ['ipad', devices['iPad (gen 7) landscape']], ['ipadp', devices['iPad (gen 7)']]];
  for (const [label, dev] of devs) {
    const ctx = await browser.newContext({ ...dev }); const page = await ctx.newPage();
    const errors = [], origins = new Set(), voice = new Map(), notes = [];
    page.on('console', m => m.type() === 'error' && errors.push(m.text())); page.on('pageerror', e => errors.push('uncaught: ' + e.message));
    page.on('request', r => origins.add(new URL(r.url()).origin));
    page.on('response', r => { if (r.url().includes('/plus/voice/')) voice.set(r.url().split('/').pop(), r.status()); });
    await page.addInitScript(v1 => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('plus.v1', JSON.stringify(v1)); sessionStorage.setItem('seeded', '1'); } }, V1);
    const shot = o => (out ? page.screenshot({ ...o, path: o.path.replace('${out}', out) }) : null);
    await page.goto(BASE);
    const fits = async what => { const f = await page.evaluate(() => [document.documentElement.scrollHeight, innerHeight, document.documentElement.scrollWidth, innerWidth]);
      if (f[0] > f[1] + 1 || f[2] > f[3] + 1) notes.push(`${what} overflows ${f}`); };
    const home1 = await page.evaluate(() => [document.getElementById('meName').textContent, document.getElementById('meBest').textContent,
      document.querySelectorAll('#shelf .badge:not(.locked)').length, document.querySelector('.level[aria-checked="true"]').dataset.level]);
    await fits('home'); await shot({ path: `${out}/${label}-l-home1.png` });
    async function round(level, shotTag) {
      if (await page.isHidden('#home')) await page.click('#doneHome');
      await page.click(`.level[data-level="${level}"]`); await page.click('#go');
      await page.waitForSelector('#play:not([hidden])', { timeout: 6000 });
      const seen = [];
      for (let i = 0; i < 10; i++) {
        await page.waitForFunction(() => document.getElementById('ans').textContent === '?' && !document.getElementById('play').hidden);
        const a = +(await page.textContent('#a')), b = +(await page.textContent('#b')); seen.push([a, b]);
        const want = String(a + b);
        if (i === 2) {                                   // one wrong try: the first digit, then a wrong last one
          const wrong = want.slice(0, -1) + (want.slice(-1) === '9' ? '8' : '9');
          for (const d of wrong) await page.click(`.key[data-k="${d}"]`);
          await page.waitForTimeout(150);
          const hint = await page.evaluate(() => [...document.querySelectorAll('#hint .frame')].map(f => ({ tens: f.classList.contains('tens'), rods: f.querySelectorAll('.rod').length, ones: f.querySelectorAll('.ones i').length, dots: f.querySelectorAll('i.on').length })));
          const expect = [a, b].map(n => n >= 10 ? { tens: true, rods: Math.floor(n / 10), ones: n % 10, dots: n % 10 } : { tens: false, rods: 0, ones: 0, dots: n });
          if (JSON.stringify(hint) !== JSON.stringify(expect)) notes.push(`hint ${a}+${b}: ${JSON.stringify(hint)}`);
          await fits(`play L${level} hint`); await shot({ path: `${out}/${label}-l${level}-hint.png` });
          await page.waitForFunction(() => document.getElementById('ans').textContent === '?');
        }
        for (const d of want) await page.click(`.key[data-k="${d}"]`);
      }
      await page.waitForSelector('#done:not([hidden])', { timeout: 5000 }); await page.waitForTimeout(1800);
      await fits(`done L${level}`); await shot({ path: `${out}/${label}-l${level}-done.png` });
      const d = await page.evaluate(() => ({ time: parseFloat(document.getElementById('time').textContent), pct: document.getElementById('mPct').textContent,
        fill: document.getElementById('mFill').style.width, best: document.getElementById('mBest').style.left, bestText: document.getElementById('mBestText').textContent }));
      return { seen, d };
    }
    const r1 = await round(1); const afterL1 = voice.size;
    const r2 = await round(2); const afterL2 = voice.size;
    const okRange = r2.seen.every(([a, b]) => (a >= 1 && a <= 9 && b >= 10 && b <= 99) || (b >= 1 && b <= 9 && a >= 10 && a <= 99));
    const okL1 = r1.seen.every(([a, b]) => a <= 9 && b <= 9);
    // the widest level-2 sum must fit: 99 + 9 = 108
    await page.click('#again'); await page.waitForSelector('#play:not([hidden])', { timeout: 6000 });
    const wide = await page.evaluate(() => { document.getElementById('a').textContent = '99'; document.getElementById('b').textContent = '9';
      const ans = document.getElementById('ans'); ans.textContent = '108'; ans.className = 'ans';
      const r = document.querySelector('.sum').getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right), innerWidth]; });
    if (wide[0] < 0 || wide[1] > wide[2]) notes.push(`99+9=108 spills: ${wide}`);
    await shot({ path: `${out}/${label}-l2-wide.png` });
    await page.click('#quit');
    await page.click('#toBoard'); await shot({ path: `${out}/${label}-l2-board.png` });
    const b2 = await page.evaluate(() => [document.getElementById('boardLv').textContent, document.querySelectorAll('#boardList li').length]);
    await page.click('#boardHome'); await page.click('.level[data-level="1"]'); await page.click('#toBoard');
    const b1 = await page.evaluate(() => [document.getElementById('boardLv').textContent, document.querySelectorAll('#boardList li').length]);
    await page.click('#boardHome');
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('plus.v2')));
    const decoded = await page.evaluate(async () => { const c = new AudioContext(); let n = 0, bad = [];
      for (const k of ['go', 'best', ...Array.from({ length: 109 }, (_, i) => 'n' + i)]) { try { await c.decodeAudioData(await (await fetch('voice/' + k + '.mp3')).arrayBuffer()); n++; } catch (e) { bad.push(k); } }
      return [n, bad]; });
    const p = saved.players['0'], lv1 = p.lv['1'] || {}, lv2 = p.lv['2'] || {};
    const check = {
      'v1 save carried over': home1[1].includes('25.3') || lv1.best < 25.3,
      'level 1 sums in range': okL1, 'level 2 sums in range': okRange,
      'mastery level 1': r1.d.pct === mastery(r1.d.time) + '%', 'mastery level 2': r2.d.pct === mastery(r2.d.time) + '%',
      'boards kept apart': b1[0] === '3+4' && b2[0] === '7+34' && saved.boards['1'].length === 3 && saved.boards['2'].length === 1,
      'clips: 21 for level 1, 111 after level 2': afterL1 === 21 && afterL2 === 111 && [...voice].every(([, s]) => s === 200),
      'all 111 clips decode': decoded[0] === 111,
      'no console errors': errors.length === 0,
      'only its own host': origins.size === 1 && [...origins][0] === new URL(BASE).origin,
      'fits, hint right, 108 fits': notes.length === 0,
    };
    const bad = Object.keys(check).filter(k => !check[k]); failed += bad.length;
    console.log(label.padEnd(6), bad.length ? 'FAIL: ' + bad.join('; ') + ' ' + JSON.stringify({ notes, errors, origins: [...origins], home1, r1: r1.d, r2: r2.d, b1, b2, afterL1, afterL2, decoded }) : 'pass');
    await ctx.close();
  }
  await browser.close(); process.exit(failed ? 1 : 0);
})();
