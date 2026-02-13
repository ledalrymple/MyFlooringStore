// src/hooks/useExternalLinkBypass.js
import { useEffect } from "react";

/**
 * useExternalLinkBypass()
 * Forces normal browser navigation for absolute external links.
 * Prevents React Router from intercepting clicks to other domains
 * (e.g. https://734floors.com while running on sales.734floors.com)
 */
export default function useExternalLinkBypass() {
  useEffect(() => {
    const handler = (e) => {
      const a = e.target.closest("a[href]");
      if (!a) return;

      const href = a.getAttribute("href");
      if (!/^https?:\/\//i.test(href)) return; // ignore relative links

      const to = new URL(href, window.location.href);

      // if target host differs, force full reload
      if (to.host !== window.location.host) {
        e.preventDefault();
        window.location.assign(to.href);
      }
    };

    // capture phase so this runs before React Router
    document.addEventListener("click", handler, true);
    return () => document.removeEventListener("click", handler, true);
  }, []);
}
