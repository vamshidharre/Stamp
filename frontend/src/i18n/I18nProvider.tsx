"use client";

import { MotionConfig } from "motion/react";
import { createContext, type ReactNode, useContext, useEffect, useMemo, useSyncExternalStore } from "react";

import { createFormatters, type Formatters } from "@/lib/format";

import { LOCALES, type Locale } from "./config";
import { localeStore } from "./localeStore";
import type { Messages } from "./locales/de";

interface I18nContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: Messages;
  fmt: Formatters;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const locale = useSyncExternalStore(localeStore.subscribe, localeStore.getSnapshot, localeStore.getServerSnapshot);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      setLocale: localeStore.set,
      t: LOCALES[locale].messages,
      fmt: createFormatters(LOCALES[locale].intl),
    }),
    [locale],
  );

  return (
    <MotionConfig reducedMotion="user">
      <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
    </MotionConfig>
  );
}

export function useI18n(): I18nContextValue {
  const context = useContext(I18nContext);
  if (context === null) throw new Error("useI18n must be used inside I18nProvider");
  return context;
}
