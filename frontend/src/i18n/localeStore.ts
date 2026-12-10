import { DEFAULT_LOCALE, isLocale, type Locale } from "./config";

const STORAGE_KEY = "vergabeguard.locale";
const listeners = new Set<() => void>();
let current: Locale | null = null;

const readStored = (): Locale => {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (isLocale(stored)) return stored;
  } catch {
    return DEFAULT_LOCALE;
  }
  const browser = window.navigator.language.slice(0, 2);
  return isLocale(browser) ? browser : DEFAULT_LOCALE;
};

const persist = (locale: Locale): boolean => {
  try {
    window.localStorage.setItem(STORAGE_KEY, locale);
    return true;
  } catch {
    return false;
  }
};

export const localeStore = {
  subscribe: (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  getSnapshot: (): Locale => {
    current ??= readStored();
    return current;
  },
  getServerSnapshot: (): Locale => DEFAULT_LOCALE,
  set: (locale: Locale) => {
    current = locale;
    persist(locale);
    listeners.forEach((listener) => listener());
  },
};
