// What search engines read for each address (src/lib/seo.ts, api/lib/seoHtml.ts).
import { describe, expect, it } from "vitest";
import { canonicalPath, indexablePaths, pageUrl, seoFor } from "../../src/lib/seo";
import { pageHtml, robotsTxt, seoHead, sitemapXml } from "./seoHtml";

const TEMPLATE = `<!doctype html>\n<html lang="es">\n  <head>\n    <!--seo-->\n    <title>x</title>\n    <!--/seo-->\n  </head>\n  <body></body>\n</html>`;

describe("the words for each page", () => {
  it("every public page has a title and a description in both languages, at sensible lengths", () => {
    for (const p of indexablePaths()) {
      for (const lang of ["es", "en"] as const) {
        const s = seoFor(p, lang);
        expect(s, `${p} ${lang}`).not.toBeNull();
        expect(s!.title.length).toBeGreaterThan(15);
        expect(s!.description.length).toBeGreaterThan(60);
        expect(s!.description.length).toBeLessThanOrEqual(220);
      }
    }
  });
  it("the app's own pages aren't for search engines", () => {
    expect(seoFor("/invoices", "es")).toBeNull();
    expect(seoFor("/personal", "es")).toBeNull();
    expect(seoFor("/admin", "es")).toBeNull();
    expect(seoFor("/login", "es")?.index).toBe(false);
  });
  it("old addresses point to the Spanish one, and the English version is ?lang=en", () => {
    expect(canonicalPath("/terms")).toBe("/terminos");
    expect(canonicalPath("/terms-of-use/")).toBe("/terminos-de-uso");
    expect(pageUrl("/precios")).toBe("https://aethelaccountingplatform.com/precios");
    expect(pageUrl("/", "en")).toBe("https://aethelaccountingplatform.com/?lang=en");
  });
  it("the prices page quotes the trial and the lowest business price from the site's own numbers", () => {
    expect(seoFor("/precios", "es")!.description).toMatch(/7 días/);
    expect(seoFor("/precios", "es")!.description).toMatch(/\$79 al mes/);
  });
});

describe("the HTML each address gets", () => {
  it("writes the page's own head, canonical, the other language and the share card", () => {
    const { tags } = seoHead("/precios", "");
    expect(tags).toContain("<title>Precios y planes");
    expect(tags).toContain('<link rel="canonical" href="https://aethelaccountingplatform.com/precios" />');
    expect(tags).toContain('hreflang="en" href="https://aethelaccountingplatform.com/precios?lang=en"');
    expect(tags).toContain('hreflang="x-default"');
    expect(tags).toContain('property="og:image" content="https://aethelaccountingplatform.com/og/card-es.jpg?v=1"');
    expect(tags).toContain('"@type":"SoftwareApplication"');
    expect(tags).toContain('"lowPrice":"0"');
  });
  it("the FAQ page carries its questions and answers", () => {
    const { tags } = seoHead("/preguntas", "");
    expect(tags).toContain('"@type":"FAQPage"');
    expect((tags.match(/"@type":"Question"/g) ?? []).length).toBeGreaterThan(10);
    expect(tags).not.toMatch(/<\/script>[^<]*"@type":"Question"/);
  });
  it("English with ?lang=en, and <html lang> follows", () => {
    const html = pageHtml(TEMPLATE, "/producto", "?lang=en");
    expect(html).toContain('<html lang="en">');
    expect(html).toContain("<title>Features:");
    expect(html).toContain('href="https://aethelaccountingplatform.com/producto?lang=en"');
    expect(html).not.toContain("<title>x</title>");
  });
  it("the app's pages say noindex", () => {
    const html = pageHtml(TEMPLATE, "/invoices", "");
    expect(html).toContain('content="noindex, nofollow"');
    expect(html).not.toContain('rel="canonical"');
  });
});

describe("sitemap and robots", () => {
  it("lists every public page in both languages with its alternates", () => {
    const xml = sitemapXml();
    for (const p of indexablePaths()) {
      expect(xml).toContain(`<loc>${pageUrl(p, "es")}</loc>`);
      expect(xml).toContain(`<loc>${pageUrl(p, "en")}</loc>`);
    }
    expect(xml).not.toContain("/login");
    expect(xml).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');
  });
  it("robots points to the sitemap and keeps out the API and the admin", () => {
    const r = robotsTxt();
    expect(r).toContain("Sitemap: https://aethelaccountingplatform.com/sitemap.xml");
    expect(r).toContain("Disallow: /api/");
    expect(r).toContain("Disallow: /admin");
  });
});
