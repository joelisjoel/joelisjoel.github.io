// View addresses and the Share menu, from the studio's viz style 20261229b (viewlink.js), pinned. Same code; its notes are left out here.
const KEY = /^[a-z][a-z0-9]{0,11}$/;         // the piece's own keys: mode, layer
const RESERVED = new Set(['view', 'at', 'sel', 'source']);
const MAX = 200;                              // longest name or id read
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const clamp = (v, [lo, hi]) => Math.min(hi, Math.max(lo, v));
const short = (v) => String(+v.toFixed(3));   // 12.5, not 12.500000001
const enc = (v) => encodeURIComponent(v).replace(/%2F/gi, '/');

const CLICK_IDS = ['gclid', 'gbraid', 'wbraid', 'dclid', 'fbclid', 'twclid', 'msclkid', 'ttclid', 'li_fat_id', 'igshid',
  'yclid', 'rdt_cid', 'epik', 'ScCid', 'srsltid'];
const PERSON_IDS = ['_gl', 'mc_eid', '_hsenc', '_hsmi', 'mkt_tok'];
const isVisitTag = (k) => k === 'source' || k.startsWith('utm_') || CLICK_IDS.includes(k) || PERSON_IDS.includes(k);

export function readView(hash, spec) {
  const raw = String(hash || '').replace(/^#/, '').replace(/\+/g, '%2B');
  const p = new URLSearchParams(raw);
  const isView = typeof spec.views === 'function'
    ? (v) => v.length <= MAX && spec.views(v) === true
    : (v) => spec.views.includes(v);
  const home = spec.home ?? (Array.isArray(spec.views) ? spec.views[0] : 'whole');
  let view = p.get('view');
  if (view === null && raw !== '' && !/[=&]/.test(raw)) {
    try { view = decodeURIComponent(raw); } catch (e) { view = null; }
  }
  if (view !== null && spec.aliases && own(spec.aliases, view)) view = spec.aliases[view];
    const out = { view: view !== null && isView(view) ? view : home };

  const at = p.get('at');
  if (at !== null && spec.at) {
    const n = at.split(',').map((s) => (s.trim() === '' ? NaN : Number(s)));
    if (n.length === spec.at.length && n.every(Number.isFinite)) {
      out.at = n.map((v, i) => clamp(v, spec.at[i]));
    }
  }

  const sel = p.get('sel');
  if (sel !== null && sel.length <= MAX && spec.sel && spec.sel(sel) === true) out.sel = sel;

  if (spec.keys) {
    for (const [k, rule] of Object.entries(spec.keys)) {
      const v = p.get(k);
      if (v === null || RESERVED.has(k) || !KEY.test(k)) continue;
      if (Array.isArray(rule)) {
        if (rule.includes(v)) (out.keys ||= {})[k] = v;
      } else if (typeof rule === 'function') {
        if (v.length <= MAX && rule(v) === true) (out.keys ||= {})[k] = v;
      } else if (rule && typeof rule.min === 'number' && typeof rule.max === 'number' &&
                 v.trim() !== '' && Number.isFinite(Number(v))) {
        (out.keys ||= {})[k] = clamp(Number(v), [rule.min, rule.max]);
      }
    }
  }
  return out;
}

export function formatView(s) {
  const parts = ['view=' + enc(s.view)];
  if (s.at) parts.push('at=' + s.at.map(short).join(','));
  if (s.sel) parts.push('sel=' + enc(s.sel));
  if (s.keys) {
    for (const [k, v] of Object.entries(s.keys)) {
      if (RESERVED.has(k) || !KEY.test(k)) continue;
      parts.push(k + '=' + enc(typeof v === 'number' ? short(v) : String(v)));
    }
  }
  return '#' + parts.join('&');
}

const TAGS = {
  copy: { utm_source: 'copy_link', utm_medium: 'share' },
  share: { utm_source: 'share_sheet', utm_medium: 'share' },
  x: { utm_source: 'x', utm_medium: 'share' },
};

function untagged(href, method, campaign) {
  const u = new URL(href);
  for (const k of [...u.searchParams.keys()]) if (isVisitTag(k)) u.searchParams.delete(k);
  if (method && own(TAGS, method)) {
    for (const [k, v] of Object.entries(TAGS[method])) u.searchParams.set(k, v);
    if (campaign) u.searchParams.set('utm_campaign', campaign);
  }
  return u;
}

export function viewUrl(s, method, campaign) {
  const u = untagged(location.href, method, campaign);
  u.hash = formatView(s);
  return u.toString();
}

function tagsRead() {
  const dl = window.dataLayer;
  return Array.isArray(dl) && dl.some((e) => e && e.event === 'gtm.dom');
}

export function keepAddress(getState, { wait = 300 } = {}) {
  let timer = 0;
  const write = () => {
    timer = 0;
    const u = tagsRead() ? untagged(location.href) : new URL(location.href);
    u.hash = formatView(getState());
    const next = u.toString();
    if (next === location.href) return;
    history.replaceState(history.state, '', next);
  };
  return () => {
    clearTimeout(timer);
    timer = setTimeout(write, wait);
  };
}

export function followAddress(spec, go) {
  const on = () => go(readView(location.hash, spec));
  window.addEventListener('hashchange', on);
  return () => window.removeEventListener('hashchange', on);
}

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};

let sheetCount = 0;
const openSheets = new Set();

function sheet(button, cls, label, onOpen) {
  const box = el('div', 'vz-sheet ' + cls);
  box.id = 'vz-sheet-' + ++sheetCount;
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-label', label);
  box.hidden = true;
  const head = el('div', 'vz-sheet-head');
  head.append(el('p', 'vz-eyebrow', label));
  const x = el('button', 'vz-x', '×');
  x.type = 'button';
  x.setAttribute('aria-label', 'Close');
  head.append(x);
  const body = el('div', 'vz-sheet-body');
  box.append(head, body);
  (button.closest('.vz-controls') || document.body).append(box);
  button.setAttribute('aria-expanded', 'false');
  button.setAttribute('aria-controls', box.id);

  const close = (refocus) => {
    if (box.hidden) return;
    box.hidden = true;
    openSheets.delete(close);
    button.setAttribute('aria-expanded', 'false');
    if (refocus) button.focus();
  };
  const open = () => {
    openSheets.forEach((c) => c(false));   // one sheet at a time
    onOpen(body);
    box.hidden = false;
    openSheets.add(close);
    button.setAttribute('aria-expanded', 'true');
    const first = body.querySelector('[aria-current="true"]') || body.querySelector('a, button');
    if (first) first.focus({ preventScroll: true });
  };
  button.addEventListener('click', () => (box.hidden ? open() : close(false)));
  x.addEventListener('click', () => close(true));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !box.hidden) close(true);
  });
  document.addEventListener('pointerdown', (e) => {
    if (!box.hidden && !box.contains(e.target) && !button.contains(e.target)) close(false);
  });
  return { box, body, close, open };
}

export function viewsMenu(button, { groups, getState }) {
  const s = sheet(button, 'vz-views', 'Views', (body) => {
    body.replaceChildren();
    const now = getState().view;
    for (const g of groups) {
      body.append(el('p', 'vz-views-group', g.label));
      const list = el('ul');
      for (const v of g.views) {
        if (typeof v.name !== 'string' || v.name === '' || v.name.length > MAX) continue;
        const a = el('a', null);
        a.href = '#view=' + enc(v.name);
        a.append(el('span', 'vz-views-title', v.title));
        if (v.line) a.append(el('span', 'vz-views-line', v.line));
        if (v.name === now) a.setAttribute('aria-current', 'true');
        const li = el('li');
        li.append(a);
        list.append(li);
      }
      body.append(list);
    }
  });
  s.box.addEventListener('click', (e) => {
    if (e.target instanceof Element && e.target.closest('a[href^="#view="]')) s.close(false);
  });
  return s;
}

const ICON = {
  share: 'M12 3v12M7 8l5-5 5 5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7',
  copy: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  download: 'M12 3v12M7 10l5 5 5-5M5 21h14',
  x: 'M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z',
};
const SVG = 'http://www.w3.org/2000/svg';
const icon = (name) => {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('d', ICON[name]);
  if (name === 'x') svg.setAttribute('fill', 'currentColor');
  else {
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
  }
  svg.append(path);
  return svg;
};

export async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const ta = el('textarea', 'vz-scratch');
  ta.value = text;
  ta.setAttribute('readonly', '');
  document.body.append(ta);
  ta.select();
  const ok = document.execCommand('copy');
  ta.remove();
  if (!ok) throw new Error('copy failed');
}

function count(piece, s, method) {
  if (!Array.isArray(window.dataLayer)) return;
  window.dataLayer.push({ event: 'share', method, content_type: 'viz_view', item_id: piece + '#' + s.view });
}

export function sharePanel(button, { piece, title, text = '', post = '', download, getState, describe }) {
  const native = typeof navigator.share === 'function';
  let state = getState();
  let timer = 0;

  const s = sheet(button, 'vz-share', 'Share this view', (body) => {
    state = getState();
    what.textContent = describe(state);
    if (xLink) xLink.href = 'https://x.com/intent/post?' +
      new URLSearchParams({ text: post, url: viewUrl(state, 'x', piece) }).toString();
    if (!body.firstChild) body.append(what, list, status);
  });

  s.box.dataset.shareMenu = '';
  const what = el('p', 'vz-share-what');
  const list = el('ul', 'vz-share-list');
  const status = el('span', 'vz-share-status');
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  const say = (msg, isError = false) => {
    status.textContent = msg;
    status.classList.toggle('is-error', isError);
    clearTimeout(timer);
    timer = setTimeout(() => { status.textContent = ''; }, 2500);
  };

  const item = (method, label, isLink) => {
    const b = el(isLink ? 'a' : 'button', 'vz-share-btn');
    if (!isLink) b.type = 'button';
    b.dataset.method = method;
    b.append(icon(method), el('span', 'vz-share-label', label));
    const li = el('li');
    li.append(b);
    list.append(li);
    return b;
  };

  if (native) {
    item('share', 'Share…').addEventListener('click', async () => {
      try {
        await navigator.share({ title, text: post || text, url: viewUrl(state, 'share', piece) });
        count(piece, state, 'share');
        s.close(false);
      } catch (e) {
      }
    });
  }

  const copy = item('copy', 'Copy link');
  const copyLabel = copy.querySelector('.vz-share-label');
  copy.addEventListener('click', async () => {
    try {
      await copyText(viewUrl(state, 'copy', piece));
      count(piece, state, 'copy');
      copyLabel.textContent = 'Copied';
      copy.classList.add('is-done');
      say('Link copied');
      setTimeout(() => { copyLabel.textContent = 'Copy link'; copy.classList.remove('is-done'); }, 2500);
    } catch (e) {
      say('Couldn’t copy here. Copy the address bar instead.', true);
    }
  });

  if (download) {
    const d = item('download', download.label || 'Download picture');
    d.addEventListener('click', async () => {
      try {
        const blob = await download.blob(state);
        const a = el('a');
        a.href = URL.createObjectURL(blob);
        a.download = download.name(state);
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        count(piece, state, 'download');
        say('Downloading');
      } catch (e) {
        say('Couldn’t make the picture here.', true);
      }
    });
  }

  let xLink = null;
  if (post) {
    xLink = item('x', 'Post on X', true);
    xLink.target = '_blank';
    xLink.rel = 'noopener';
    xLink.append(el('span', 'vz-sr', ' (opens x.com, with a written post)'));
    xLink.addEventListener('click', () => count(piece, state, 'x'));
  }

  return s;
}

export function shareFrom(button, menu) {
  button.addEventListener('click', () => menu.open());
}
