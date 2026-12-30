// copy of style/web/20261230f/share/share.js in joelisjoel/Saga, pinned to that version. Unchanged below this line.
// The Share menu under a video (web style 20261230d, share/; 20261230f closes
// it after Copy link). One Share menu
// for every way to share (at Joel's request, Dec 27). Each .share box is
// a <details> carrying its video's address in data-share-url (absolute, with
// the #anchor of the item or version). Share… and Copy link read it when
// tapped, not once at load, because the page's own videos.js points it at
// an older video while that one plays (20261230c). While the video playing
// is a draft (data-share-links="false", 20261230d), share.css hides those two
// and they do nothing if reached anyway. Download and X are plain links already
// written into the page, so they work without this script. This script adds
// the two that need it, Share… (the phone's own share sheet, only where the
// browser has one) and Copy link, and closes the menu on Esc, a tap outside
// or after a share.
//
// Safety: the address comes only from the page's own data attributes, never
// from location; text is set with textContent, never innerHTML. Works under
// the site's CSP (script-src 'self'); no third-party code.
(() => {
  // Analytics' standard link tags for each way of sharing (web style 20261228c;
  // at Joel's request, Dec 28; the values are Distribution's). The campaign is the
  // video's id. They go in the query, before the #anchor, where they belong.
  const TAGS = {
    copy: { utm_source: 'copy_link', utm_medium: 'share' },
    share: { utm_source: 'share_sheet', utm_medium: 'share' },
  };
  const tagged = (url, method, id) => {
    const u = new URL(url, location.href);
    for (const k of [...u.searchParams.keys()]) {
      if (k === 'source' || k.startsWith('utm_')) u.searchParams.delete(k);
    }
    Object.entries(TAGS[method]).forEach(([k, v]) => u.searchParams.set(k, v));
    if (id) u.searchParams.set('utm_campaign', id);
    return u.toString();
  };

  // Tells Tag Manager about a share, if it is on the page (GA4's "share" event)
  const count = (box, method) => {
    if (!Array.isArray(window.dataLayer)) return;
    window.dataLayer.push({
      event: 'share',
      method,
      content_type: 'video',
      item_id: box.dataset.shareId || '',
    });
  };

  const copyText = async (text) => {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return;
    }
    // Older browsers: a hidden textarea and the old copy command
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.className = 'share-scratch';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    if (!ok) throw new Error('copy failed');
  };

  const boxes = document.querySelectorAll('details[data-share-menu][data-share-url]');

  // One menu open at a time; Esc or a tap outside closes it
  const closeAll = (except) => boxes.forEach((b) => { if (b !== except) b.open = false; });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    boxes.forEach((b) => {
      if (b.open) { b.open = false; b.querySelector('summary').focus(); }
    });
  });
  document.addEventListener('pointerdown', (e) => {
    boxes.forEach((b) => { if (b.open && !b.contains(e.target)) b.open = false; });
  });

  boxes.forEach((box) => {
    // A menu with no entry that works without this script starts hidden
    box.hidden = false;
    const status = box.querySelector('.share-status');
    const copyBtn = box.querySelector('[data-method="copy"]');
    const nativeBtn = box.querySelector('[data-method="share"]');
    let timer = 0;

    box.addEventListener('toggle', () => { if (box.open) closeAll(box); });

    // Spoken by screen readers; shown on screen only when it is an error
    const say = (msg, isError = false) => {
      if (!status) return;
      status.textContent = msg;
      status.classList.toggle('is-error', isError);
      clearTimeout(timer);
      timer = setTimeout(() => { status.textContent = ''; }, 2500);
    };

    if (nativeBtn && typeof navigator.share === 'function') {
      nativeBtn.parentElement.hidden = false;
      nativeBtn.addEventListener('click', async () => {
        if (box.dataset.shareLinks === 'false') return;
        try {
          await navigator.share({
            title: box.dataset.shareTitle || document.title,
            text: box.dataset.shareText || '',
            url: tagged(box.dataset.shareUrl, 'share', box.dataset.shareId),
          });
          count(box, 'share');
          box.open = false;
        } catch (e) {
          // Closing the sheet without sharing is not an error worth showing
        }
      });
    }

    if (copyBtn) {
      copyBtn.parentElement.hidden = false;
      const label = copyBtn.querySelector('.share-label');
      const idle = label ? label.textContent : '';
      copyBtn.addEventListener('click', async () => {
        if (box.dataset.shareLinks === 'false') return;
        try {
          await copyText(tagged(box.dataset.shareUrl, 'copy', box.dataset.shareId));
          count(box, 'copy');
          if (label) label.textContent = 'Copied';
          copyBtn.classList.add('is-done');
          say('Link copied');
          // Close the menu once "Copied" has shown, so it doesn't cover the
          // note under the player ("Back to the latest"); focus goes back to
          // the pill (20261230f, Quality's note, Dec 30)
          setTimeout(() => {
            if (!box.open) return;
            const inside = box.contains(document.activeElement);
            box.open = false;
            if (inside) box.querySelector('summary').focus({ preventScroll: true });
          }, 1200);
          setTimeout(() => {
            if (label) label.textContent = idle;
            copyBtn.classList.remove('is-done');
          }, 2500);
        } catch (e) {
          say('Couldn’t copy here. Copy the address bar instead.', true);
        }
      });
    }

    // The plain links count when they are followed, and close the menu
    box.querySelectorAll('a[data-method]').forEach((a) => {
      a.addEventListener('click', () => {
        count(box, a.dataset.method);
        setTimeout(() => { box.open = false; }, 0);
      });
    });
  });
})();
