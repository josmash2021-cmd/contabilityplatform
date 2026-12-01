import type { Hono } from "hono";
import type { HttpBindings } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import fs from "fs";
import path from "path";
import { pageHtml, robotsTxt, sitemapXml } from "./seoHtml";

type App = Hono<{ Bindings: HttpBindings }>;

export function serveStaticFiles(app: App) {
  const distPath = path.resolve(import.meta.dirname, "../dist/public");
  let template: string | null = null;
  const indexHtml = () => (template ??= fs.readFileSync(path.resolve(distPath, "index.html"), "utf-8"));

  // Search engines (src/lib/seo.ts, api/lib/seoHtml.ts): the sitemap, robots.txt, and every page's own head.
  app.get("/robots.txt", (c) => c.text(robotsTxt(), 200, { "Cache-Control": "public, max-age=3600" }));
  app.get("/sitemap.xml", (c) => c.body(sitemapXml(), 200, { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" }));
  app.use("*", async (c, next) => {
    const p = c.req.path;
    if ((c.req.method !== "GET" && c.req.method !== "HEAD") || p.startsWith("/api/") || /\.[a-z0-9]{1,8}$/i.test(p)) return next();
    if (!(c.req.header("accept") ?? "").includes("text/html")) return next();
    return c.html(pageHtml(indexHtml(), p, new URL(c.req.url).search), 200, { "Cache-Control": "no-cache" });
  });

  app.use("*", serveStatic({
    root: "./dist/public",
    onFound: (file, c) => {
      // Hashed code files (assets/): their name changes with every version, so the browser keeps them for good.
      if (/[\\/]assets[\\/]/.test(file)) c.header("Cache-Control", "public, max-age=31536000, immutable");
      else if (file.endsWith(".html")) c.header("Cache-Control", "no-cache");
    },
  }));

  app.notFound((c) => {
    const accept = c.req.header("accept") ?? "";
    if (!accept.includes("text/html")) {
      return c.json({ error: "Not Found" }, 404);
    }
    return c.html(pageHtml(indexHtml(), c.req.path, new URL(c.req.url).search), 200, { "Cache-Control": "no-cache" });
  });
}
