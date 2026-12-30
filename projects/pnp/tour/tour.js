// The guided tour's only script: starting one chapter's video pauses the others.
document.addEventListener('play', e => { for (const v of document.querySelectorAll('video')) if (v !== e.target) v.pause(); }, true);
// A link may ask for a moment of a chapter's video, ?t=46#eq (the stops on the tug of war page do): the video waits there, paused.
{ const t = new URLSearchParams(location.search).get('t'), v = /^\d{1,4}$/.test(t || '') && location.hash && document.getElementById(location.hash.slice(1))?.querySelector('video');
  if (v) { const go = () => { v.currentTime = Math.min(+t, Math.max(0, v.duration - 1)); }; if (v.readyState) go(); else { v.addEventListener('loadedmetadata', go, { once: true }); v.preload = 'metadata'; } } }
