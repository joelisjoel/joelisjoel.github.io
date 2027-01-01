// Older videos (the row of thumbnails under an item or one of its versions,
// from its videos: list).
// A card plays in the item's main player, which scrolls into view; a line under
// the player says which video it is and leads back to the latest. The video's
// date and note under the Share menu (_includes/video-note.html), and the
// menu's title, text and link, follow the video that plays (the link since
// web style 20261230c: the card's #id, or its row's heading), and so does
// whether it may be shared at all (20261230d: a video with share: false
// offers only Download while it plays). A link to a card's #id loads that
// video in the player, without playing it (20261230d), so a shared past
// video stays the one that was shared. The arrows
// show only when the row is wider than the screen. Without this script each
// card simply opens its video file.
(() => {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  document.querySelectorAll('.older').forEach((box) => {
    const entry = box.closest('.entry, .version');
    const player = entry && entry.querySelector('video.player-file');
    const track = box.querySelector('.older-track');
    const nav = box.querySelector('.older-nav');
    const cards = [...box.querySelectorAll('.older-card')];

    // Arrows: scroll by most of the visible width
    if (nav && track) {
      const [back, fwd] = nav.querySelectorAll('button');
      const update = () => {
        const over = track.scrollWidth > track.clientWidth + 2;
        nav.hidden = !over;
        back.disabled = track.scrollLeft <= 2;
        fwd.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 2;
      };
      nav.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        track.scrollBy({ left: Number(b.dataset.step) * track.clientWidth * 0.8, behavior: still ? 'auto' : 'smooth' });
      });
      track.addEventListener('scroll', update, { passive: true });
      window.addEventListener('resize', update);
      update();
    }

    if (!player) return;
    const latest = { src: player.getAttribute('src'), poster: player.getAttribute('poster') };
    // The Share menu's Download entry follows the video the player shows
    const dl = player.parentElement.querySelector('[data-share-menu] [data-method="download"]');
    const point = (src) => {
      if (!dl) return;
      dl.setAttribute('href', src);
      dl.setAttribute('download', src.split('?')[0].split('/').pop());
    };
    // The playing video's date and note, and the Share menu's title and text
    const menu = player.parentElement.querySelector('[data-share-menu]');
    const cap = player.parentElement.querySelector('[data-video-note]');
    const capDate = cap && cap.querySelector('.video-note-date');
    const capText = cap && cap.querySelector('.video-note-text');
    const keep = (el) => (el ? { text: el.textContent, hidden: el.hidden } : null);
    const put = (el, k) => { if (el && k) { el.textContent = k.text; el.hidden = k.hidden; } };
    const first = {
      cap: cap ? cap.hidden : true, date: keep(capDate), text: keep(capText),
      title: menu ? menu.dataset.shareTitle : '', stext: menu ? menu.dataset.shareText : '',
      id: menu ? menu.dataset.shareId : '', url: menu ? menu.dataset.shareUrl : '',
      links: menu ? menu.dataset.shareLinks : undefined,
    };
    // Copy link and Share… go to the playing card's own #id (a version's anchor), else to
    // its row's heading, never to another video's anchor. Only the page's own ids are used.
    const rowId = (box.querySelector('.older-title[id]') || {}).id || '';
    const linkTo = (card) => {
      const id = (card && card.id) || rowId;
      if (!first.url || !id) return first.url;
      const u = new URL(first.url, location.href);
      u.hash = id;
      return u.toString();
    };
    // A video's id for the share count and the links' utm_campaign: its file's name without .mp4
    const fileId = (src) => src.split('?')[0].split('/').pop().replace(/\.mp4$/i, '');
    const describe = (date, words, src, card) => {
      if (cap) {
        put(capDate, { text: date, hidden: !date });
        put(capText, { text: words, hidden: !words });
        cap.hidden = !date && !words;
      }
      if (menu && cap) {
        const base = cap.dataset.shareBase || '';
        menu.dataset.shareTitle = date ? `${base} · ${date}` : base;
        menu.dataset.shareText = words || cap.dataset.shareBlurb || '';
      }
      // Copy link and Share… name the video that plays; Post on X keeps the first video's,
      // since its written post describes that one
      if (menu && src) menu.dataset.shareId = fileId(src);
      if (menu && first.url) menu.dataset.shareUrl = linkTo(card);
      // A draft (share: false) can be downloaded but not passed around, whatever the first video is
      if (menu && first.links !== undefined) menu.dataset.shareLinks = card && card.querySelector('a.older-play[data-share="false"]') ? 'false' : 'true';
    };
    const describeLatest = () => {
      if (cap) { cap.hidden = first.cap; put(capDate, first.date); put(capText, first.text); }
      if (menu) {
        menu.dataset.shareTitle = first.title; menu.dataset.shareText = first.stext; menu.dataset.shareId = first.id;
        if (first.url) menu.dataset.shareUrl = first.url;
        if (first.links !== undefined) menu.dataset.shareLinks = first.links;
      }
    };
    let note = null;

    const mark = (card) => cards.forEach((c) => c.classList.toggle('is-playing', c === card));

    const backToLatest = () => {
      player.pause();
      player.setAttribute('src', latest.src);
      if (latest.poster) player.setAttribute('poster', latest.poster); else player.removeAttribute('poster');
      player.load();
      point(latest.src);
      describeLatest();
      mark(null);
      if (note) { note.remove(); note = null; }
    };

    // Puts a card's video in the player: played at once after a tap, only loaded when a link opened it
    const show = (a, { start, motion }) => {
      player.setAttribute('src', a.getAttribute('href'));
      point(a.getAttribute('href'));
      if (a.dataset.poster) player.setAttribute('poster', a.dataset.poster); else player.removeAttribute('poster');
      player.load();
      if (start) {
        const p = player.play();
        if (p && p.catch) p.catch(() => {});
      }
      mark(a.closest('.older-card'));
      describe(a.dataset.date || '', a.dataset.note || '', a.getAttribute('href'), a.closest('.older-card'));

      if (!note) {
        note = document.createElement('p');
        note.className = 'now-playing';
        note.setAttribute('aria-live', 'polite');
        // After the date and note (or the Share menu), so the menu stays right under the player
        (cap || menu || player).insertAdjacentElement('afterend', note);
      }
      note.textContent = `Playing the video of ${a.dataset.date}.`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = 'Back to the latest';
      btn.addEventListener('click', backToLatest);
      note.append(' ', btn);

      player.scrollIntoView({ behavior: still || !motion ? 'auto' : 'smooth', block: 'start' });
    };

    box.addEventListener('click', (e) => {
      const a = e.target.closest('a.older-play');
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      show(a, { start: true, motion: true });
    });

    // A link to one of this row's cards (#v-<file>, or a version's #id) loads its video. A link
    // to the player's own video (its #v-<file> anchor above the player, while it's the newest)
    // puts that video back if a card's is showing; the page scrolls to it by itself. The
    // address only picks an element by id; nothing from it is written into the page.
    const fromHash = (motion) => {
      let id = '';
      try { id = decodeURIComponent(location.hash.slice(1)); } catch (err) { return; }
      const card = id ? document.getElementById(id) : null;
      if (card && card.classList.contains('project-anchor') && entry.contains(card) && !box.contains(card)) {
        if (player.getAttribute('src') !== latest.src) backToLatest();
        return;
      }
      if (!card || !card.classList.contains('older-card') || !box.contains(card)) return;
      const a = card.querySelector('a.older-play');
      if (a) show(a, { start: false, motion });
    };
    if (document.readyState === 'complete') fromHash(false);
    else window.addEventListener('load', () => fromHash(false), { once: true });
    window.addEventListener('hashchange', () => fromHash(true));
  });
})();
