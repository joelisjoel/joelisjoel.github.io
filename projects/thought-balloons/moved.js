// The explainer was remade on Dec 31, 2026 under a new file name. A link shared to the
// old one's card (its #v- address) opens the new one's card.
(() => {
  const go = () => {
    if (location.hash === '#v-thought-balloons-explainer-b') location.replace('#v-thought-balloons-explainer-c');
  };
  go();
  window.addEventListener('hashchange', go);
})();
