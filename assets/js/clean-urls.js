// Show addresses without ".html" on the live site, e.g. /masthead instead of /masthead.html.
// GitHub Pages serves /masthead as masthead.html, but local servers such as VS Code's
// Live Server don't, so the pages keep linking to .html files and this script tidies the
// address bar and links only when the site isn't running locally.
(function () {
  var local = location.protocol === 'file:' ||
    /^(localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0)$/.test(location.hostname) ||
    /\.(local|test)$/.test(location.hostname);
  if (local) return;

  function clean(url) {
    return url
      .replace(/(^|\/)index\.html(?=$|[?#])/, '$1')
      .replace(/\.html(?=$|[?#])/, '');
  }

  var path = clean(location.pathname);
  if (path !== location.pathname) {
    history.replaceState(history.state, '', path + location.search + location.hash);
  }

  function cleanLinks(root) {
    root.querySelectorAll('a[href]').forEach(function (a) {
      var href = a.getAttribute('href');
      if (/^([a-z][a-z0-9+.-]*:|\/\/|#)/i.test(href)) return; // external, mailto, anchors
      if (/\.html(?=$|[?#])/.test(href)) a.setAttribute('href', clean(href) || './');
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    cleanLinks(document);
    // Links added later (e.g. issue covers) are cleaned as they appear.
    new MutationObserver(function (changes) {
      changes.forEach(function (c) {
        c.addedNodes.forEach(function (n) {
          if (n.nodeType !== 1) return;
          if (n.matches('a[href]')) cleanLinks(n.parentNode); else cleanLinks(n);
        });
      });
    }).observe(document.body, { childList: true, subtree: true });
  });
})();
