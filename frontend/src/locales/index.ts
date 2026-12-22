import en from "./en.json";

export type LocaleCode = "en";

type LocaleTree = typeof en;

const LOCALES: Record<LocaleCode, LocaleTree> = {
  en,
};

let activeLocale: LocaleCode = "en";

export function setLocale(code: LocaleCode): void {
  if (code in LOCALES) {
    activeLocale = code;
  }
}

export function getLocale(): LocaleCode {
  return activeLocale;
}

export function getAvailableLocales(): LocaleCode[] {
  return Object.keys(LOCALES) as LocaleCode[];
}

/** Resolve a dotted translation key (e.g. "modules.pendulum.title") from the active locale file. */
export function t(key: string, locale: LocaleCode = activeLocale): string {
  const parts = key.split(".");
  let current: unknown = LOCALES[locale] ?? en;
  for (const part of parts) {
    if (current && typeof current === "object" && part in current) {
      current = (current as Record<string, unknown>)[part];
    } else {
      return key;
    }
  }
  return typeof current === "string" ? current : key;
}
