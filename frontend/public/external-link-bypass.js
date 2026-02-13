// public/external-link-bypass.js
(function () {
  if (window.__externalLinkBypassInstalled) return;
  window.__externalLinkBypassInstalled = true;

  document.addEventListener(
    "click",
    function (e) {
      const link = e.target.closest("a[href]");
      if (!link) return;

      const href = link.getAttribute("href");
      if (!href || !href.startsWith("http")) return; // ignore relative links

      const url = new URL(href, window.location.href);

      // If hostname differs (e.g., 734floors.com vs sales.734floors.com)
      if (url.hostname !== window.location.hostname) {
        e.preventDefault();
        e.stopImmediatePropagation();
        window.location.href = url.href; // force full browser navigation
      }
    },
    true // capture phase (runs before React Router)
  );
})();
