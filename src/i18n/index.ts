import { useApp } from "@/stores/app";
import type { LanguagePreference } from "@/types/api";
import { IT } from "./it";

export type ActiveLanguage = "en" | "it";

const CATALOGS: Record<ActiveLanguage, Record<string, string>> = {
  en: {},
  it: IT,
};

export function resolveLanguage(pref: LanguagePreference | undefined): ActiveLanguage {
  if (pref === "en" || pref === "it") return pref;
  if (typeof navigator !== "undefined" && navigator.language.toLowerCase().startsWith("it")) {
    return "it";
  }
  return "en";
}

function interpolate(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (_, k: string) => (vars[k] != null ? String(vars[k]) : `{${k}}`));
}

export function t(text: string, vars?: Record<string, string | number>): string {
  const pref = useApp.getState().settings?.language;
  const lang = resolveLanguage(pref);
  const translated = CATALOGS[lang][text] ?? text;
  return interpolate(translated, vars);
}

export function intlLocale(): string {
  const pref = useApp.getState().settings?.language;
  return resolveLanguage(pref) === "it" ? "it-IT" : "en-US";
}

/** Reactive translation hook: re-renders when the language setting changes. */
export function useT() {
  const pref = useApp((s) => s.settings?.language);
  const lang = resolveLanguage(pref);
  return (text: string, vars?: Record<string, string | number>) => {
    const translated = CATALOGS[lang][text] ?? text;
    return interpolate(translated, vars);
  };
}
