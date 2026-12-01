// What search engines and link previews read for each public page (owner, 2026-12-01: "ayúdame con el SEO"): the
// title, the description, the canonical address, the page in the other language and the structured data. The server
// writes it into the HTML before any code runs (api/lib/seoHtml.ts), and the browser keeps it in step while the
// person moves around (src/components/SeoHead.tsx). Spanish is the main version (the site's people search in Spanish);
// the English one is the same address with ?lang=en. Prices and trial days come from the same places the site uses.
import { LANDING_PLAN_GROUPS, TRIAL_DAYS } from "@/components/marketing/content";

export const SITE_URL = "https://aethelaccountingplatform.com";
export const BRAND = "Personal & Business Solutions";
/** When the public pages' words last changed (the sitemap's lastmod). */
export const SEO_UPDATED = "2026-12-01";

export type SeoLang = "es" | "en";
export type SeoPage = { title: string; description: string; index: boolean; og: "home" | "page" };

const money = (n: number) => `$${n}`;
const plans = [...LANDING_PLAN_GROUPS.personal, ...LANDING_PLAN_GROUPS.business];
const businessFrom = Math.min(...LANDING_PLAN_GROUPS.business.map((p) => p.monthly));
const hasFree = plans.some((p) => p.free);

const PAGES: Record<string, Record<SeoLang, Omit<SeoPage, "index" | "og">> & { index?: boolean; og?: SeoPage["og"] }> = {
  "/": {
    og: "home",
    es: {
      title: `Contabilidad en español para tu negocio y tu dinero | ${BRAND}`,
      description: `App de contabilidad en español para negocios pequeños y finanzas personales en EE. UU.: conecta tu banco, ordena tus gastos, cobra con facturas y mira reportes claros. ${TRIAL_DAYS} días gratis, sin tarjeta.`,
    },
    en: {
      title: `Accounting app in English and Spanish for small businesses | ${BRAND}`,
      description: `Accounting for your small business and your personal finances, in English or Spanish: connect your bank, sort your expenses, send invoices and see clear reports. ${TRIAL_DAYS} days free, no card.`,
    },
  },
  "/producto": {
    es: {
      title: `Funciones: banco, facturas, recibos, reportes e impuestos | ${BRAND}`,
      description: "Cobra, ordena tu banco, guarda tus recibos, mira tus reportes y prepara tus impuestos. Para tu negocio o para tus finanzas personales, en español o en inglés.",
    },
    en: {
      title: `Features: bank, invoices, receipts, reports and taxes | ${BRAND}`,
      description: "Get paid, keep your bank in order, save your receipts, see your reports and get your taxes done. For your business or your personal finances, in English or Spanish.",
    },
  },
  "/como-funciona": {
    es: {
      title: `Cómo funciona la app, paso a paso | ${BRAND}`,
      description: "Así es usar la app, paso a paso: de crear tu cuenta a tener tus números al día, con lo que haces tú y lo que la app hace por ti.",
    },
    en: {
      title: `How the app works, step by step | ${BRAND}`,
      description: "This is what using the app looks like, step by step: from creating your account to having your numbers up to date, what you do and what the app does for you.",
    },
  },
  "/seguridad": {
    es: {
      title: `Seguridad: tu banco con Plaid y tus datos cifrados | ${BRAND}`,
      description: "Tu banco se conecta con Plaid, tu plan se paga con Stripe y tus documentos se guardan cifrados. Así cuidamos tu información y así decides quién puede ver qué.",
    },
    en: {
      title: `Security: your bank through Plaid, your data encrypted | ${BRAND}`,
      description: "Your bank connects through Plaid, your plan is paid through Stripe and your documents are stored encrypted. Here's how we look after your information and who can see what.",
    },
  },
  "/precios": {
    es: {
      title: `Precios y planes: prueba ${TRIAL_DAYS} días gratis | ${BRAND}`,
      description: `Prueba ${TRIAL_DAYS} días con todo incluido, sin tarjeta y sin cobros automáticos. Para tu negocio desde ${money(businessFrom)} al mes${hasFree ? "; para tus finanzas personales hay un plan gratis para siempre" : ""}.`,
    },
    en: {
      title: `Pricing and plans: try it ${TRIAL_DAYS} days free | ${BRAND}`,
      description: `Try it ${TRIAL_DAYS} days with everything included, no card and no automatic charges. For your business from ${money(businessFrom)} a month${hasFree ? "; for your personal finances there's a plan that's free forever" : ""}.`,
    },
  },
  "/preguntas": {
    es: {
      title: `Preguntas frecuentes: prueba, planes, banco e impuestos | ${BRAND}`,
      description: "Respuestas claras sobre la prueba gratis, los planes, tu banco, tus impuestos, el asistente y la seguridad de tus datos.",
    },
    en: {
      title: `FAQ: free trial, plans, bank and taxes | ${BRAND}`,
      description: "Clear answers about the free trial, the plans, your bank, your taxes, the assistant and the security of your data.",
    },
  },
  "/privacy": {
    es: { title: `Política de privacidad | ${BRAND}`, description: "Qué información recopilamos, cómo se conecta tu banco con Plaid, para qué la usamos, con quién se comparte, cuánto tiempo se guarda y cuáles son tus derechos." },
    en: { title: `Privacy policy | ${BRAND}`, description: "What information we collect, how your bank connects through Plaid, what we use it for, who it's shared with, how long it's kept and what your rights are." },
  },
  "/terminos": {
    es: { title: `Términos del servicio de impuestos | ${BRAND}`, description: "El servicio de preparación de impuestos: tu declaración federal y la de Alabama por e-file, lo que haces tú, lo que hacemos nosotros y cómo firmas el Formulario 8879." },
    en: { title: `Tax service terms | ${BRAND}`, description: "The tax preparation service: your federal and Alabama returns by e-file, your part, our part and how you sign Form 8879." },
  },
  "/terminos-de-uso": {
    es: { title: `Términos de uso | ${BRAND}`, description: "Cómo funciona la app: tu cuenta, la prueba gratis y los planes, los pagos y la cancelación, la conexión con tu banco y el asistente." },
    en: { title: `Terms of use | ${BRAND}`, description: "How the app works: your account, the free trial and the plans, payments and canceling, the connection to your bank and the assistant." },
  },
  "/register": {
    es: { title: `Crea tu cuenta gratis | ${BRAND}`, description: `Crea tu cuenta de negocio o personal y prueba ${TRIAL_DAYS} días con todo incluido, sin tarjeta.` },
    en: { title: `Create your free account | ${BRAND}`, description: `Create your business or personal account and try it ${TRIAL_DAYS} days with everything included, no card.` },
  },
  "/login": {
    index: false,
    es: { title: `Inicia sesión | ${BRAND}`, description: "Entra a tu cuenta de Personal & Business Solutions." },
    en: { title: `Log in | ${BRAND}`, description: "Log in to your Personal & Business Solutions account." },
  },
  "/forgot-password": {
    index: false,
    es: { title: `Recupera tu contraseña | ${BRAND}`, description: "Te mandamos un código a tu correo para que pongas una contraseña nueva." },
    en: { title: `Reset your password | ${BRAND}`, description: "We'll email you a code so you can set a new password." },
  },
  "/join": {
    index: false,
    es: { title: `Únete al equipo | ${BRAND}`, description: "Acepta la invitación a la cuenta de tu negocio." },
    en: { title: `Join the team | ${BRAND}`, description: "Accept the invitation to your business's account." },
  },
};

/** Old addresses that show the same page (the canonical one is the Spanish address). */
const ALIASES: Record<string, string> = { "/terms": "/terminos", "/terms-of-use": "/terminos-de-uso" };

export function canonicalPath(pathname: string): string {
  const p = pathname.replace(/\/+$/, "") || "/";
  return ALIASES[p] ?? p;
}

/** The page's words for search engines, or null for the app's own pages (they're private: noindex). */
export function seoFor(pathname: string, lang: SeoLang): SeoPage | null {
  const page = PAGES[canonicalPath(pathname)];
  if (!page) return null;
  return { ...page[lang], index: page.index !== false, og: page.og ?? "page" };
}

/** ?lang=en / ?lang=es: the version of the page in that language (no switch on the site; it's for search engines). */
export function langFromSearch(search: string): SeoLang | null {
  try {
    const v = new URLSearchParams(search).get("lang");
    return v === "es" || v === "en" ? v : null;
  } catch { return null; }
}

export function pageUrl(pathname: string, lang: SeoLang = "es"): string {
  const p = canonicalPath(pathname);
  return `${SITE_URL}${p === "/" ? "/" : p}${lang === "en" ? "?lang=en" : ""}`;
}

/** The public pages search engines should find (for the sitemap). */
export function indexablePaths(): string[] {
  return Object.keys(PAGES).filter((p) => PAGES[p].index !== false);
}

/** The picture shown when the link is shared (1200 × 630, public/og/). */
export function ogImage(_kind: SeoPage["og"], lang: SeoLang): string {
  return `${SITE_URL}/og/card-${lang}.jpg?v=1`;
}
