// Redirect stub for a page that moved: keeps the query and #hash (a meta refresh drops the hash).
// Usage: <script src="/assets/redirect.js" data-to="/new/path/"></script>
// data-to may carry a #hash of its own (a view to open on); the visitor's #hash, if any, wins.
(function () {
  var s = document.currentScript, to = s && s.getAttribute('data-to');
  if (!to) return;
  var u = new URL(to, location.href);
  if (location.search) u.search = location.search;
  if (location.hash) u.hash = location.hash;
  location.replace(u.href);
})();
