// Google Tag Manager (container GTM-NVN5TL52), added at Joel's request on
// 2026-12-03. This file sets up the data layer; the container itself loads
// from www.googletagmanager.com (see the CSP in _layouts/default.html, which
// allows Google's tag and analytics hosts and nothing else). Kept in a file
// rather than inline so script-src can stay free of 'unsafe-inline'.
window.dataLayer = window.dataLayer || [];
function gtag() { window.dataLayer.push(arguments); }
window.gtag = gtag;
gtag('js', new Date());
// The event GTM's own snippet sends, so "All pages" / initialization triggers fire.
window.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
