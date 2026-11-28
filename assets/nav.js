// Site menu (left drawer, closed by default) and the breadcrumb's item level.
(() => {
  const root = document.documentElement;
  const btn = document.querySelector('.menu-btn');
  const menu = document.getElementById('sitemenu');

  if (btn && menu) {
    const isOpen = () => root.classList.contains('menu-open');
    const open = () => {
      root.classList.add('menu-open');
      btn.setAttribute('aria-expanded', 'true');
      const here = menu.querySelector('[aria-current]') || menu.querySelector('a');
      if (here) here.focus({ preventScroll: true });
    };
    const close = (refocus) => {
      if (!isOpen()) return;
      root.classList.remove('menu-open');
      btn.setAttribute('aria-expanded', 'false');
      if (refocus) btn.focus();
    };
    btn.addEventListener('click', () => (isOpen() ? close(true) : open()));
    document.querySelectorAll('[data-menu-close]').forEach((el) =>
      el.addEventListener('click', () => close(true)));
    // Following a link closes the menu (matters for #anchors on the same page).
    menu.addEventListener('click', (e) => { if (e.target.closest('a')) close(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(true); });
  }

  // Old links like /projects/#riemann go to the item's own page, /projects/riemann/.
  // Each entry carries its page in data-page; replace() keeps Back working.
  const toItemPage = () => {
    let id = '';
    try { id = decodeURIComponent(location.hash.slice(1)); } catch (e) { return false; }
    const entry = id && document.getElementById(id);
    const dest = entry && entry.classList.contains('entry') && entry.dataset.page;
    if (!dest || dest === location.pathname) return false;
    location.replace(dest);
    return true;
  };
  if (toItemPage()) return;
  window.addEventListener('hashchange', toItemPage);

  // Breadcrumb: on a section page, /projects/#riemann shows
  // Home / Projects / Riemann Proof Viz, and the menu marks that item.
  const crumbItem = document.querySelector('.crumb-item');
  const markItem = () => {
    let id = '';
    try { id = decodeURIComponent(location.hash.slice(1)); } catch (e) { id = ''; }   // a garbled #hash shows no item
    const entry = id && document.getElementById(id);
    const title = entry && entry.classList.contains('entry')
      ? entry.querySelector('.entry-title') : null;
    if (crumbItem) {
      crumbItem.hidden = !title;
      crumbItem.querySelector('span:last-child').textContent = title ? title.textContent : '';
    }
    if (menu) {
      menu.querySelectorAll('.sm-item').forEach((a) => {
        const here = title && a.pathname === location.pathname && a.hash === location.hash;
        if (here) a.setAttribute('aria-current', 'location');
        else if (a.getAttribute('aria-current') === 'location') a.removeAttribute('aria-current');   // keep "page" (set in the HTML)
      });
    }
  };
  window.addEventListener('hashchange', markItem);
  markItem();
})();
