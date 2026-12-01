// The browser translating the page (owner, 2026-12-01: an English computer, Chrome's "Translate to Spanish", and the
// home page fell into "Esta página no cargó bien" with "Failed to execute 'removeChild' on 'Node'").
// Chrome's translator (and Edge's) swaps each piece of text React put on the page for its own <font> tags. When a word
// changes later (the home page's moving demo, a page change), React goes to remove or insert next to a text node
// that's no longer where it left it, and the browser throws.
//   1. keepDomSafe(): those two calls do nothing harmful instead of throwing, so a translated page keeps working.
//   2. followTranslation(): translating into Spanish or English, the two languages we have, opens OUR words instead:
//      the choice is remembered (lang_pref, the same as Perfil > Idioma) and the page opens again in that language,
//      so the browser has nothing left to translate. Into any other language the translation stays (and works).
import { translationTarget } from "@contracts/translation";
import { getLang, storeLang } from "@/i18n/lang";

let safe = false;
/** removeChild / insertBefore with a node the translator already moved: skip it instead of breaking the page. */
export function keepDomSafe(): void {
  if (safe || typeof Node !== "function" || !Node.prototype) return;
  safe = true;
  const remove = Node.prototype.removeChild;
  Node.prototype.removeChild = function <T extends Node>(this: Node, child: T): T {
    if (child.parentNode !== this) return child; // already taken out by the translator
    return remove.call(this, child) as T;
  };
  const insert = Node.prototype.insertBefore;
  Node.prototype.insertBefore = function <T extends Node>(this: Node, node: T, ref: Node | null): T {
    // the node it goes before was replaced by the translator: add it at the end rather than lose it
    return insert.call(this, node, ref && ref.parentNode !== this ? null : ref) as T;
  };
}

const ONCE_KEY = "pbs_follow_translation";
const GUARD_MS = 10_000; // a loop (the browser translating by itself as each version opens) happens within it; a person takes longer

/** True while a browser translator has rewritten the page. */
export function pageIsTranslated(doc: Document = document): boolean {
  const html = doc.documentElement;
  return /\btranslated-(ltr|rtl)\b/.test(html.className) || html.hasAttribute("_msthash") || !!doc.querySelector("[_msttexthash]");
}

/** Watch for a translation into Spanish or English and switch to our own words (at most once every 10 s, so it can't loop). */
export function followTranslation(): void {
  if (typeof window === "undefined" || typeof MutationObserver === "undefined") return;
  const html = document.documentElement;
  let done = false;
  const check = () => {
    if (done || !pageIsTranslated()) return;
    const langs = navigator.languages?.length ? navigator.languages : [navigator.language || ""];
    const to = translationTarget(html.lang, getLang(), langs);
    if (!to) return;
    try {
      const last = Number(sessionStorage.getItem(ONCE_KEY) || 0);
      if (Date.now() - last < GUARD_MS) return;
      sessionStorage.setItem(ONCE_KEY, String(Date.now()));
    } catch { /* storage blocked: still switch once for this page */ }
    done = true;
    storeLang(to);
    const url = new URL(window.location.href);
    url.searchParams.delete("lang"); // ?lang=en would win over the choice
    window.location.replace(url.toString());
  };
  new MutationObserver(check).observe(html, { attributes: true });
  check();
}
