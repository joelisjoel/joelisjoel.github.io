// "What's new" on the homepage: a second "less" at the bottom of the opened
// list (at Joel's request, Dec 31), so it closes from where the reader
// finished. Without JavaScript the button stays hidden, and the "less" at
// the top still works. It closes the list and brings its heading back into
// view, with focus on the summary for keyboard and screen-reader users.
(() => {
  for (const d of document.querySelectorAll('details.news-more')) {
    const less = d.querySelector('.news-less');
    const sum = d.querySelector('summary');
    if (!less || !sum) continue;
    less.hidden = false;
    less.addEventListener('click', () => {
      d.open = false;
      const r = sum.getBoundingClientRect();
      if (r.top < 80 || r.bottom > window.innerHeight) sum.scrollIntoView({ block: 'center' });
      sum.focus({ preventScroll: true });
    });
  }
})();
