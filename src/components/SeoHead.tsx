// Keeps the tab's title, the description, robots and the canonical address in step with the page while the person
// moves around the site (the server already wrote them for the first page: api/lib/seoHtml.ts; words in src/lib/seo.ts).
// The app's own pages are private (noindex) and show the brand's name.
import { useEffect } from "react";
import { useLocation } from "react-router";
import { useLang } from "@/i18n/useI18n";
import { BRAND, langFromSearch, pageUrl, seoFor } from "@/lib/seo";

function meta(attr: "name" | "property", key: string, content: string | null) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (content === null) { el?.remove(); return; }
  if (!el) { el = document.createElement("meta"); el.setAttribute(attr, key); document.head.appendChild(el); }
  el.content = content;
}

function canonical(href: string | null) {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (href === null) { el?.remove(); return; }
  if (!el) { el = document.createElement("link"); el.rel = "canonical"; document.head.appendChild(el); }
  el.href = href;
}

export function SeoHead() {
  const { pathname, search } = useLocation();
  const { lang } = useLang();
  useEffect(() => {
    const seo = seoFor(pathname, lang);
    document.title = seo ? seo.title : BRAND;
    meta("name", "description", seo ? seo.description : null);
    meta("name", "robots", seo ? (seo.index ? "index, follow, max-image-preview:large" : "noindex, follow") : "noindex, nofollow");
    canonical(seo ? pageUrl(pathname, langFromSearch(search) ?? "es") : null);
  }, [pathname, search, lang]);
  return null;
}
