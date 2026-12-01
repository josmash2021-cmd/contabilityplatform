// Christmas on the site and in the app (contracts/holiday.ts): the greeting of the day, the line above the site's
// title, and Admin · Sistema's card.
import type { Lang } from "../lang";
import type { HolidayGreeting, HolidayMode } from "@contracts/holiday";

const es = {
  greeting: {
    fiestas: "Felices fiestas",
    nochebuena: "Feliz Nochebuena",
    navidad: "Feliz Navidad",
    finDeAno: "Feliz fin de año",
    anoNuevo: "Feliz Año Nuevo",
    reyes: "Feliz Día de Reyes",
  } satisfies Record<HolidayGreeting, string>,
  /** Inicio: "Felices fiestas, María". */
  hello: (greeting: string, name: string) => (name ? `${greeting}, ${name}` : greeting),
  /** The line above the site's title. */
  eyebrow: (greeting: string, year: number) => `${greeting} · Empieza ${year} con tus cuentas en orden`,
  eyebrowShort: (greeting: string, year: number) => `${greeting} · Empieza ${year} en orden`,
  admin: {
    title: "Navidad",
    text: "Del 1 de diciembre al 6 de enero: el gorro de Santa en el logo, esferas doradas y arbolitos colgando, copos de nieve, un lazo y la burbuja dorada con nieve. El saludo va con la fecha (\"Feliz Navidad\" solo el 25). Se prende y se apaga sola.",
    now: (on: boolean): string => (on ? "Encendida ahora" : "Apagada ahora"),
    modes: [["auto", "Automática"], ["on", "Encendida"], ["off", "Apagada"]] as [HolidayMode, string][],
    hint: {
      auto: "Se prende sola el 1 de diciembre y se apaga después del 6 de enero.",
      on: "Se ve ahora, aunque no sea la fecha. Vuelve a Automática cuando termines de mirarla.",
      off: "No se ve este año, aunque sea la fecha.",
    } satisfies Record<HolidayMode, string>,
    saved: "Guardado",
  },
};

export type HolidayCopy = typeof es;

const en: HolidayCopy = {
  greeting: {
    fiestas: "Happy holidays",
    nochebuena: "Merry Christmas Eve",
    navidad: "Merry Christmas",
    finDeAno: "Happy New Year's Eve",
    anoNuevo: "Happy New Year",
    reyes: "Happy Three Kings' Day",
  },
  hello: (greeting: string, name: string) => (name ? `${greeting}, ${name}` : greeting),
  eyebrow: (greeting: string, year: number) => `${greeting} · Start ${year} with your books in order`,
  eyebrowShort: (greeting: string, year: number) => `${greeting} · Start ${year} in order`,
  admin: {
    title: "Christmas",
    text: "December 1 to January 6: Santa's hat on the logo, gold ornaments and little trees hanging, snowflakes, a bow and the gold bubble with snow. The greeting follows the date (\"Merry Christmas\" only on the 25th). It turns itself on and off.",
    now: (on: boolean) => (on ? "On now" : "Off now"),
    modes: [["auto", "Automatic"], ["on", "On"], ["off", "Off"]],
    hint: {
      auto: "It turns on by itself on December 1 and off after January 6.",
      on: "It shows now, even if it isn't the date. Go back to Automatic when you're done looking.",
      off: "It doesn't show this year, even on the dates.",
    },
    saved: "Saved",
  },
};

export const holidayCopy: Record<Lang, HolidayCopy> = { es, en };
