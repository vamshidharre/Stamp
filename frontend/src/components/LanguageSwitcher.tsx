"use client";

import { LOCALE_CODES, LOCALES } from "@/i18n/config";
import { useI18n } from "@/i18n/I18nProvider";

export function LanguageSwitcher() {
  const { locale, setLocale, t } = useI18n();
  return (
    <div className="lang-switch" role="group" aria-label={t.meta.languageLabel}>
      {LOCALE_CODES.map((code) => (
        <button
          key={code}
          type="button"
          lang={code}
          title={LOCALES[code].label}
          aria-pressed={code === locale}
          className={code === locale ? "lang-option is-active" : "lang-option"}
          onClick={() => setLocale(code)}
        >
          {LOCALES[code].short}
        </button>
      ))}
    </div>
  );
}
