// Which of our languages a browser translation is going to (src/lib/translated.ts). Pure, so the tests can run it.
export type OurLang = "es" | "en";

/**
 * The language the page is being translated into, when it's one we have. Chrome writes it on <html lang>; when the
 * translator leaves our own there, the person's other language of ours (in their browser's list) is the one.
 */
export function translationTarget(htmlLang: string, ours: OurLang, browserLangs: readonly string[]): OurLang | null {
  const to = (htmlLang || "").slice(0, 2).toLowerCase();
  if (to && to !== ours) return to === "es" || to === "en" ? to : null; // another language: let the translator do it
  const other: OurLang = ours === "es" ? "en" : "es";
  return browserLangs.some((l) => l.toLowerCase().startsWith(other)) ? other : null;
}
