// The guided tour's only script: starting one chapter's video pauses the others.
document.addEventListener('play', e => { for (const v of document.querySelectorAll('video')) if (v !== e.target) v.pause(); }, true);
