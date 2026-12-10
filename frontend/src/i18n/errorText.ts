import type { ApiError } from "@/lib/api";

import type { Messages } from "./locales/de";

type ErrorTexts = Messages["errors"]["codes"];

const isKnownCode = (texts: ErrorTexts, code: string): code is keyof ErrorTexts => Object.hasOwn(texts, code);

export const errorText = (error: ApiError, t: Messages): string => {
  if (!isKnownCode(t.errors.codes, error.code)) return t.errors.fallback(error.message);
  const text = t.errors.codes[error.code];
  return typeof text === "string" ? text : text(error.params);
};
