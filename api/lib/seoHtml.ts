// The HTML each address gets, with its own head for search engines and link previews (src/lib/seo.ts): title,
// description, canonical address, the page in the other language (hreflang), Open Graph / Twitter cards, robots and
// the structured data (the company, the app with its prices, the FAQ). Written before any code runs, so Google,
// WhatsApp and Facebook read it without running the app. Also the sitemap and robots.txt.
import { BRAND, SITE_URL, SEO_UPDATED, canonicalPath, indexablePaths, langFromSearch, ogImage, pageUrl, seoFor, type SeoLang } from "../../src/lib/seo";
import { preguntasCopy } from "../../src/i18n/copy/site/preguntas";
import { PREGUNTAS_FACTS } from "../../src/components/marketing/site/PreguntasFacts";
import { LANDING_PLAN_GROUPS } from "../../src/components/marketing/content";
import { CONTACT_EMAIL } from "../../contracts/constants";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const ld = (o: object) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`;

const ORG_ID = `${SITE_URL}/#org`;

function structured(path: string, lang: SeoLang, description: string): object[] {
  const out: object[] = [
    {
      "@context": "https://schema.org", "@type": "Organization", "@id": ORG_ID, name: BRAND, url: `${SITE_URL}/`,
      logo: `${SITE_URL}/aethel-icon-1024.png`, email: CONTACT_EMAIL, areaServed: { "@type": "Country", name: "United States" }, knowsLanguage: ["es", "en"],
    },
    { "@context": "https://schema.org", "@type": "WebSite", "@id": `${SITE_URL}/#website`, name: BRAND, url: `${SITE_URL}/`, inLanguage: ["es", "en"], publisher: { "@id": ORG_ID } },
  ];
  if (path === "/" || path === "/precios") {
    const plans = [...LANDING_PLAN_GROUPS.personal, ...LANDING_PLAN_GROUPS.business];
    const monthly = plans.map((p) => p.monthly);
    out.push({
      "@context": "https://schema.org", "@type": "SoftwareApplication", name: BRAND, applicationCategory: "FinanceApplication", operatingSystem: "Web",
      inLanguage: ["es", "en"], url: pageUrl("/", lang), description, publisher: { "@id": ORG_ID },
      offers: { "@type": "AggregateOffer", priceCurrency: "USD", lowPrice: String(Math.min(...monthly)), highPrice: String(Math.max(...monthly)), offerCount: String(plans.length) },
    });
  }
  if (path === "/preguntas") {
    const cats = preguntasCopy[lang].categories(PREGUNTAS_FACTS);
    out.push({
      "@context": "https://schema.org", "@type": "FAQPage", inLanguage: lang,
      mainEntity: cats.flatMap((c) => c.items.map((it) => ({
        "@type": "Question", name: it.q,
        acceptedAnswer: { "@type": "Answer", text: it.a.map((b) => (typeof b === "string" ? b : b.join(". "))).join(" ") },
      }))),
    });
  }
  return out;
}

/** The head tags for an address, and its language. */
export function seoHead(pathname: string, search: string): { lang: SeoLang; tags: string } {
  const lang = langFromSearch(search) ?? "es";
  const path = canonicalPath(pathname);
  const seo = seoFor(path, lang);
  const verify = [
    process.env.GOOGLE_SITE_VERIFICATION && `<meta name="google-site-verification" content="${esc(process.env.GOOGLE_SITE_VERIFICATION)}" />`,
    process.env.BING_SITE_VERIFICATION && `<meta name="msvalidate.01" content="${esc(process.env.BING_SITE_VERIFICATION)}" />`,
  ].filter(Boolean).join("\n    ");
  if (!seo) {
    // The app's own pages: private, not for search engines.
    return { lang, tags: [`<title>${esc(BRAND)}</title>`, `<meta name="robots" content="noindex, nofollow" />`, verify].filter(Boolean).join("\n    ") };
  }
  const url = pageUrl(path, lang), img = ogImage(seo.og, lang);
  const tags = [
    `<title>${esc(seo.title)}</title>`,
    `<meta name="description" content="${esc(seo.description)}" />`,
    `<meta name="robots" content="${seo.index ? "index, follow, max-image-preview:large" : "noindex, follow"}" />`,
    `<link rel="canonical" href="${esc(url)}" />`,
    ...(seo.index ? [
      `<link rel="alternate" hreflang="es" href="${esc(pageUrl(path, "es"))}" />`,
      `<link rel="alternate" hreflang="en" href="${esc(pageUrl(path, "en"))}" />`,
      `<link rel="alternate" hreflang="x-default" href="${esc(pageUrl(path, "es"))}" />`,
    ] : []),
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${esc(BRAND)}" />`,
    `<meta property="og:locale" content="${lang === "en" ? "en_US" : "es_US"}" />`,
    `<meta property="og:locale:alternate" content="${lang === "en" ? "es_US" : "en_US"}" />`,
    `<meta property="og:title" content="${esc(seo.title)}" />`,
    `<meta property="og:description" content="${esc(seo.description)}" />`,
    `<meta property="og:url" content="${esc(url)}" />`,
    `<meta property="og:image" content="${esc(img)}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${esc(BRAND)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${esc(seo.title)}" />`,
    `<meta name="twitter:description" content="${esc(seo.description)}" />`,
    `<meta name="twitter:image" content="${esc(img)}" />`,
    verify,
    ...(seo.index ? structured(path, lang, seo.description).map(ld) : []),
  ].filter(Boolean);
  return { lang, tags: tags.join("\n    ") };
}

const START = "<!--seo-->", END = "<!--/seo-->";
const cache = new Map<string, string>();

/** index.html with this address's head (its own block between <!--seo--> and <!--/seo-->) and <html lang>. */
export function pageHtml(template: string, pathname: string, search: string): string {
  const lang = langFromSearch(search) ?? "es";
  const key = `${seoFor(pathname, lang) ? canonicalPath(pathname) : "app"}|${lang}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const { tags } = seoHead(pathname, search);
  const a = template.indexOf(START), b = template.indexOf(END);
  let html = a >= 0 && b > a ? template.slice(0, a + START.length) + "\n    " + tags + "\n    " + template.slice(b) : template.replace("</head>", `    ${tags}\n  </head>`);
  html = html.replace(/<html lang="[a-z-]+">/, `<html lang="${lang}">`);
  if (cache.size > 100) cache.clear();
  cache.set(key, html);
  return html;
}

export function robotsTxt(): string {
  return ["User-agent: *", "Allow: /", "Disallow: /api/", "Disallow: /admin", "", `Sitemap: ${SITE_URL}/sitemap.xml`, ""].join("\n");
}

export function sitemapXml(): string {
  const urls = indexablePaths().flatMap((p) => (["es", "en"] as SeoLang[]).map((lang) => [
    "  <url>",
    `    <loc>${esc(pageUrl(p, lang))}</loc>`,
    `    <lastmod>${SEO_UPDATED}</lastmod>`,
    `    <xhtml:link rel="alternate" hreflang="es" href="${esc(pageUrl(p, "es"))}" />`,
    `    <xhtml:link rel="alternate" hreflang="en" href="${esc(pageUrl(p, "en"))}" />`,
    `    <xhtml:link rel="alternate" hreflang="x-default" href="${esc(pageUrl(p, "es"))}" />`,
    "  </url>",
  ].join("\n")));
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join("\n")}\n</urlset>\n`;
}
