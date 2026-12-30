// Copy of style/viz/20261230a/viewlink.js in joelisjoel/Saga, pinned to that version. Unchanged below this comment.
// Viz view links · 20261230a, as 20261229a (style/viz/20261230a/viewlink.js in joelisjoel/Saga)
//
// Gives every view of a visualization an address (#view=…&at=…&sel=…), keeps
// the address bar on the view as the reader moves, and wires the Views menu
// and the one Share menu in the control bar (20261228a). The rules are in README.md,
// "Addresses", "Views menu" and "Share".
//
// A plain ES module with no build step: copy it next to the page and say
// where it came from in its first line. The page owns its camera and data;
// it hands this module a spec of what an address may hold and two callbacks.
//
// Safety: everything read from the address is checked against the piece's
// own lists, tests and ranges, and whatever fails a check is dropped. Text
// goes into the page with textContent only, never innerHTML. No third-party
// code, no network requests: it works under a CSP of default-src 'self'.
//
// Privacy (20261226a): a shared link never carries the visit's own tags
// (?source=, utm_*) or an ad click id (gclid, fbclid, twclid, …), and the
// address bar drops them once Tag Manager has read them.

// View names are best as lowercase words and hyphens (walk-2, first-gap); a
// piece with older or open-ended names checks them with a test (ViewSpec).
const KEY = /^[a-z][a-z0-9]{0,11}$/;         // the piece's own keys: mode, layer
const RESERVED = new Set(['view', 'at', 'sel', 'source']);
const MAX = 200;                              // longest name or id read
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const clamp = (v, [lo, hi]) => Math.min(hi, Math.max(lo, v));
const short = (v) => String(+v.toFixed(3));   // 12.5, not 12.500000001
// A fragment may hold "/" unescaped, so problem-12/2/1 stays readable;
// "&", "=", "+", "#" and spaces stay escaped so the address reads back the same.
const enc = (v) => encodeURIComponent(v).replace(/%2F/gi, '/');

// Query keys that say how a visit arrived. They belong to that one visit, so a
// shared link drops them, and the address bar drops them once Tag Manager has
// read them. Click ids are an ad network's id for one person's click; _gl is
// Google's linker, which carries the visitor's analytics id; the email ones
// identify one subscriber.
const CLICK_IDS = ['gclid', 'gbraid', 'wbraid', 'dclid', 'fbclid', 'twclid', 'msclkid', 'ttclid', 'li_fat_id', 'igshid',
  'yclid', 'rdt_cid', 'epik', 'ScCid', 'srsltid'];
const PERSON_IDS = ['_gl', 'mc_eid', '_hsenc', '_hsmi', 'mkt_tok'];
const isVisitTag = (k) => k === 'source' || k.startsWith('utm_') || CLICK_IDS.includes(k) || PERSON_IDS.includes(k);

/**
 * What an address may hold, from the piece's own data.
 * @typedef {object} ViewSpec
 * @property {string[] | ((name: string) => boolean)} views  Named views: a
 *   list, whose first entry is home ("whole"), or (20261226a) a test, for a
 *   piece with open-ended names such as problem-<id>/2/1. With a test, give
 *   `home` too.
 * @property {string} [home]  The home view. Default: the first of `views`,
 *   or "whole".
 * @property {Record<string, string>} [aliases]  Old name → current name.
 * @property {[number, number][]} [at]  Camera bounds, one [min, max] per
 *   number: x, y, zoom; 3D adds yaw, pitch.
 * @property {(id: string) => boolean} [sel]  True if id is a selectable thing.
 * @property {Record<string, string[] | {min: number, max: number} | ((v: string) => boolean)>} [keys]
 *   The piece's own keys: a list of allowed values, a numeric range, or
 *   (20261226a) a test, e.g. a file name in any of its spellings.
 */

/**
 * @typedef {object} ViewState
 * @property {string} view
 * @property {number[]} [at]
 * @property {string} [sel]
 * @property {Record<string, string | number>} [keys]
 */

/**
 * Reads an address. Each part is checked on its own and dropped if it fails;
 * an unknown view opens home. Old bare hashes (#walk, #waterline,
 * #problem-12/2) count as view names, so links made before this rule keep
 * working. A hand-typed "+" reads as "+", not as a space.
 * @param {string} hash  location.hash, with or without the #
 * @param {ViewSpec} spec
 * @returns {ViewState}
 */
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
  /** @type {ViewState} */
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

/**
 * Writes an address: "#view=walk-2&at=12.5,-3,2.4&sel=lemma-42". Slashes stay
 * readable (#view=problem-12/2/1); everything else that needs it is escaped.
 * @param {ViewState} s
 * @returns {string}
 */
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

// The tags a shared link carries (20261229a; ?source= until 20261228a), with
// the web style's values (Distribution, Dec 28): utm_medium=share for every
// entry in the Share menu, utm_source by entry, utm_campaign the piece's id.
const TAGS = {
  copy: { utm_source: 'copy_link', utm_medium: 'share' },
  share: { utm_source: 'share_sheet', utm_medium: 'share' },
  x: { utm_source: 'x', utm_medium: 'share' },
};

/**
 * The query with the visit's tags taken out (?source=, utm_*, click ids),
 * and, if given, the share's own utm tags added.
 * @param {string} href
 * @param {string} [method]  copy, share or x
 * @param {string} [campaign]  the piece's id, e.g. "riemann-knowtree2"
 */
function untagged(href, method, campaign) {
  const u = new URL(href);
  for (const k of [...u.searchParams.keys()]) if (isVisitTag(k)) u.searchParams.delete(k);
  if (method && own(TAGS, method)) {
    for (const [k, v] of Object.entries(TAGS[method])) u.searchParams.set(k, v);
    if (campaign) u.searchParams.set('utm_campaign', campaign);
  }
  return u;
}

/**
 * The full link to a view, tagged with how it is being shared. It never
 * carries the visit's own tags: not the ?source= or utm_* it arrived with,
 * and not an ad network's click id. The tags go in the query, before the #,
 * as on site pages.
 * @param {ViewState} s
 * @param {string} [method]  copy, share or x (20261229a: these become
 *   utm_source copy_link, share_sheet or x, with utm_medium=share)
 * @param {string} [campaign]  the piece's id, for utm_campaign
 */
export function viewUrl(s, method, campaign) {
  const u = untagged(location.href, method, campaign);
  u.hash = formatView(s);
  return u.toString();
}

/**
 * True once Tag Manager has read the page (its gtm.dom event is in the
 * dataLayer), so the visit's tags have been counted and can leave the bar.
 */
function tagsRead() {
  const dl = window.dataLayer;
  return Array.isArray(dl) && dl.some((e) => e && e.event === 'gtm.dom');
}

/**
 * Keeps the address bar on the view. Call the returned function whenever the
 * view changes (a walk step, a selection, the camera); it writes the address
 * once things have been still for `wait` ms. It replaces the address and
 * never adds a history entry, so Back still leaves the page.
 *
 * The visit's tags (?source=, utm_*, click ids) stay in the bar until Tag
 * Manager has read them (20261226a; 20261213a dropped them at once, which
 * could beat Tag Manager on a quick page and lose the visit's source). Then
 * they go, so a copied address bar doesn't repeat them. On a page where Tag
 * Manager never loads, they stay.
 * @param {() => ViewState} getState
 * @param {{wait?: number}} [opts]
 * @returns {() => void}
 */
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

/**
 * Follows #view= links inside the page (the Views menu, a sentence in the
 * About panel) and Back/Forward between them, without a reload.
 * replaceState doesn't fire hashchange, so keepAddress never loops back here.
 * @param {ViewSpec} spec
 * @param {(s: ViewState) => void} go  The page moves to the view.
 * @returns {() => void}  Stops following.
 */
export function followAddress(spec, go) {
  const on = () => go(readView(location.hash, spec));
  window.addEventListener('hashchange', on);
  return () => window.removeEventListener('hashchange', on);
}

// ---------------------------------------------------------------------------
// Sheets: the small panels the Views and Share buttons open above the bar.

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};

let sheetCount = 0;
const openSheets = new Set();

/**
 * One panel that opens from a button in the control bar: aria-expanded on
 * the button, Esc or a tap outside closes it, focus goes in on open and
 * back to the button when closed from the keyboard.
 */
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

/**
 * The Views menu: every named view as a real link, current one marked.
 * @param {HTMLButtonElement} button  "Views" in the control bar
 * @param {object} o
 * @param {{label: string, views: {name: string, title: string, line?: string}[]}[]} o.groups
 *   e.g. [{label: 'How to read this map', views: [...walk steps]},
 *         {label: 'Guided examples', views: [...]}]
 * @param {() => ViewState} o.getState
 */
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
  // Following a link closes the menu; followAddress moves the view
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

/** Copies text: the clipboard API, or the old copy command where it's missing. */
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

/** Counts a share as GA4's "share" event (method share, copy, download or x), if Tag Manager is on the page. */
function count(piece, s, method) {
  if (!Array.isArray(window.dataLayer)) return;
  window.dataLayer.push({ event: 'share', method, content_type: 'viz_view', item_id: piece + '#' + s.view });
}

/**
 * The Share menu (20261228a, the house standard, at Joel's request, Dec 27):
 * sharing in all its modes behind one Share button. Share, Copy link and
 * Download are all ways of sharing, so they live in one menu, and Post on X
 * only earns a place when the piece has a written post to go with it.
 *
 * Top to bottom: what will be shared, in plain words; Share… (the phone's own
 * share sheet, only where the browser has one); Copy link; Download (only if
 * the page gives one); Post on X (only if the piece has a written post). No
 * Email: the share sheet covers it, and Copy link does on a desktop.
 * @param {HTMLButtonElement} button  "Share" in the control bar
 * @param {object} o
 * @param {string} o.piece  short id for the share count and the link's
 *   utm_campaign (20261229a), e.g. "riemann-knowtree2"
 * @param {string} o.title  the piece's title, for the share sheet
 * @param {string} [o.text]  one line, for the share sheet
 * @param {string} [o.post]  the written post for X: a sentence or two that
 *   explains the view (the link is added after it). Without one, no X entry.
 * @param {{label?: string, name: (s: ViewState) => string,
 *          blob: (s: ViewState) => Promise<Blob>}} [o.download]
 *   e.g. the picture on screen, corners and credits included: label "Download
 *   picture", name "riemann-knowtree2-walk-3.png", blob from canvas.toBlob.
 * @param {() => ViewState} o.getState
 * @param {(s: ViewState) => string} o.describe  "Walk step 2 · Lemma 42 selected"
 * @returns {{box: HTMLElement, open: () => void, close: (refocus: boolean) => void}}
 */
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

  // Quality's check finds the menu by this marker (Saga 216)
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
        // Closing the sheet without sharing is not an error worth showing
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

/**
 * "Share" in a popover (20261228a; it replaces "Link to this"): opens the one
 * Share menu, whose view already carries what is selected. No second way to
 * copy a link.
 * @param {HTMLButtonElement} button  a .vz-act in the popover, labelled "Share"
 * @param {{open: () => void}} menu  what sharePanel returned
 */
export function shareFrom(button, menu) {
  button.addEventListener('click', () => menu.open());
}
