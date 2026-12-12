// Redirect stub for a page that moved: keeps the query and #hash (a meta refresh drops the hash).
// Usage: <script src="/assets/redirect.js" data-to="/new/path/"></script>
(function () {
  var s = document.currentScript, to = s && s.getAttribute('data-to');
  if (to) location.replace(to + location.search + location.hash);
})();
