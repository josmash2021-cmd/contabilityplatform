// The browser translating the page into one of our languages opens our own words (src/lib/translated.ts).
import { describe, expect, it } from "vitest";
import { translationTarget } from "@contracts/translation";

describe("which of our languages a translation is going to", () => {
  it("reads it from <html lang> when the translator writes it", () => {
    expect(translationTarget("es", "en", ["en-US"])).toBe("es");
    expect(translationTarget("es-419", "en", ["en-US"])).toBe("es");
    expect(translationTarget("en", "es", ["es-MX"])).toBe("en");
  });
  it("leaves other languages to the translator", () => {
    expect(translationTarget("fr", "en", ["en-US", "es"])).toBeNull();
    expect(translationTarget("pt-BR", "es", ["es", "en"])).toBeNull();
  });
  it("when the translator leaves our own language there, it's the person's other language of ours, if they have it", () => {
    expect(translationTarget("en", "en", ["en-US", "es-US"])).toBe("es");
    expect(translationTarget("", "en", ["en-US", "es"])).toBe("es");
    expect(translationTarget("en", "en", ["en-US"])).toBeNull();
    expect(translationTarget("es", "es", ["es-MX", "en-US"])).toBe("en");
  });
});
