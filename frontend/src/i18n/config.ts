import { de, type Messages } from "./locales/de";
import { en } from "./locales/en";

interface LocaleDefinition {
  label: string;
  short: string;
  intl: string;
  messages: Messages;
}

export const LOCALES = {
  de: { label: "Deutsch", short: "DE", intl: "de-DE", messages: de },
  en: { label: "English", short: "EN", intl: "en-GB", messages: en },
} as const satisfies Record<string, LocaleDefinition>;

export type Locale = keyof typeof LOCALES;

export const DEFAULT_LOCALE: Locale = "de";

export const LOCALE_CODES = Object.keys(LOCALES) as Locale[];

export const isLocale = (value: unknown): value is Locale =>
  typeof value === "string" && Object.hasOwn(LOCALES, value);
