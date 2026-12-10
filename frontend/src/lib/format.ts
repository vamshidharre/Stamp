export interface Formatters {
  eur: (value: string | null) => string;
  money: (value: string | null) => string;
  compactMoney: (value: number) => string;
  qty: (value: string) => string;
  pct: (value: string) => string;
  wholePct: (value: number) => string;
  signedPct: (value: string) => string;
}

const MISSING = "–";

const percentFormat = (intlLocale: string, signDisplay: "auto" | "exceptZero") =>
  new Intl.NumberFormat(intlLocale, {
    style: "unit",
    unit: "percent",
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
    signDisplay,
  });

export const createFormatters = (intlLocale: string): Formatters => {
  const amount = new Intl.NumberFormat(intlLocale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const currency = new Intl.NumberFormat(intlLocale, { style: "currency", currency: "EUR" });
  const compactCurrency = new Intl.NumberFormat(intlLocale, {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  });
  const count = new Intl.NumberFormat(intlLocale, { maximumFractionDigits: 2 });
  const percent = percentFormat(intlLocale, "auto");
  const signedPercent = percentFormat(intlLocale, "exceptZero");
  const wholePercent = new Intl.NumberFormat(intlLocale, { style: "unit", unit: "percent", maximumFractionDigits: 0 });
  return {
    eur: (value) => (value === null ? MISSING : amount.format(Number(value))),
    money: (value) => (value === null ? MISSING : currency.format(Number(value))),
    compactMoney: (value) => compactCurrency.format(value),
    qty: (value) => count.format(Number(value)),
    pct: (value) => percent.format(Number(value)),
    wholePct: (value) => wholePercent.format(value),
    signedPct: (value) => signedPercent.format(Number(value)),
  };
};

export const bidderLetter = (bidderId: string) =>
  bidderId.startsWith("bieter_") ? (bidderId.split("_")[1] ?? bidderId) : bidderId;
