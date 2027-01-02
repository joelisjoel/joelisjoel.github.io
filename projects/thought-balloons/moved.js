// Videos that were re-cut under a new file name. A link shared to an old one's card
// (its #v- address) opens the new one's card.
(() => {
  const moved = {
    '#v-thought-balloons-explainer-b': '#v-thought-balloons-explainer-d',
    '#v-thought-balloons-explainer-c': '#v-thought-balloons-explainer-d',
    '#v-thought-balloons-2026-12-31': '#v-thought-balloons-2026-12-31c',
    '#v-thought-balloons-2026-12-31b': '#v-thought-balloons-2026-12-31c',
  };
  const go = () => {
    const to = moved[location.hash];
    if (to) location.replace(to);
  };
  go();
  window.addEventListener('hashchange', go);
})();
