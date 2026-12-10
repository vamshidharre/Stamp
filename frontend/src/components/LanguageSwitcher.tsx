"use client";

import { LayoutGroup, motion } from "motion/react";

import { LOCALE_CODES, LOCALES } from "@/i18n/config";
import { useI18n } from "@/i18n/I18nProvider";

export function LanguageSwitcher() {
  const { locale, setLocale, t } = useI18n();
  return (
    <LayoutGroup id="language-switcher">
      <div className="lang-switch" role="group" aria-label={t.meta.languageLabel}>
        {LOCALE_CODES.map((code) => {
          const active = code === locale;
          return (
            <button
              key={code}
              type="button"
              lang={code}
              title={LOCALES[code].label}
              aria-pressed={active}
              className={active ? "lang-option is-active" : "lang-option"}
              onClick={() => setLocale(code)}
            >
              {active ? (
                <motion.span
                  layoutId="lang-pill"
                  className="lang-pill-bg"
                  transition={{ type: "spring", duration: 0.32, bounce: 0 }}
                />
              ) : null}
              <span className="lang-option-text">{LOCALES[code].short}</span>
            </button>
          );
        })}
      </div>
    </LayoutGroup>
  );
}
