// On a phone the tree opens one level at a time (Joel, desk, Dec 28: a complex visualization on a phone "only barely works"). The place in the
// link goes along: phone/tree.js reads it. ?tree=whole (the phone view's own link here) keeps the whole tree.
if (matchMedia('(max-width: 760px)').matches && !/[?&]tree=whole\b/.test(location.search)) location.replace('levels/' + location.search + location.hash);
