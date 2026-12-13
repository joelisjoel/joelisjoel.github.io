// copy of style/web/20261213a/share/share.js in joelisjoel/sagan, pinned to that version. Unchanged below this line.
// Share row under a video (web style 20261213a, share/).
// Each .share box carries its video's address in data-share-url (absolute,
// with the #anchor of the item or version). The X and Email links are already
// written into the page with their ?source= tag, so they work without this
// script. This script adds the two that need it: Copy link, and Share (the
// phone's own share sheet, shown only where the browser has one).
//
// Safety: the address comes only from the page's own data attributes, never
// from location; text is set with textContent, never innerHTML. Works under
// the site's CSP (script-src 'self'); no third-party code.
(() => {
  // The address with ?source= set (before the #anchor, where it belongs)
  const tagged = (url, source) => {
    const u = new URL(url, location.href);
    u.searchParams.set('source', source);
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

  document.querySelectorAll('.share[data-share-url]').forEach((box) => {
    const url = box.dataset.shareUrl;
    const status = box.querySelector('.share-status');
    const copyBtn = box.querySelector('[data-method="copy"]');
    const nativeBtn = box.querySelector('[data-method="share"]');
    let timer = 0;

    // Spoken by screen readers; shown on screen only when it is an error
    const say = (msg, isError = false) => {
      if (!status) return;
      status.textContent = msg;
      status.classList.toggle('is-error', isError);
      clearTimeout(timer);
      timer = setTimeout(() => { status.textContent = ''; }, 2500);
    };

    if (copyBtn) {
      copyBtn.hidden = false;
      const label = copyBtn.querySelector('.share-label');
      const idle = label ? label.textContent : '';
      copyBtn.addEventListener('click', async () => {
        try {
          await copyText(tagged(url, 'copy'));
          count(box, 'copy');
          if (label) label.textContent = 'Copied';
          copyBtn.classList.add('is-done');
          say('Link copied');
          setTimeout(() => {
            if (label) label.textContent = idle;
            copyBtn.classList.remove('is-done');
          }, 2500);
        } catch (e) {
          say('Couldn’t copy here. Copy the address bar instead.', true);
        }
      });
    }

    if (nativeBtn && typeof navigator.share === 'function') {
      nativeBtn.hidden = false;
      // The share sheet already offers email, so the row drops its Email
      // button and stays on one line on a phone
      box.classList.add('has-native');
      nativeBtn.addEventListener('click', async () => {
        try {
          await navigator.share({
            title: box.dataset.shareTitle || document.title,
            text: box.dataset.shareText || '',
            url: tagged(url, 'share'),
          });
          count(box, 'share');
        } catch (e) {
          // Closing the sheet without sharing is not an error worth showing
        }
      });
    }

    // The two plain links count when they are followed
    box.querySelectorAll('a[data-method]').forEach((a) => {
      a.addEventListener('click', () => count(box, a.dataset.method));
    });
  });
})();
