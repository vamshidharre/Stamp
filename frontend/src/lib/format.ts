export interface Formatters {
  eur: (value: string | null) => string;
  qty: (value: string) => string;
  pct: (value: string) => string;
}

export const createFormatters = (intlLocale: string): Formatters => {
  const money = new Intl.NumberFormat(intlLocale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const count = new Intl.NumberFormat(intlLocale, { maximumFractionDigits: 2 });
  const percent = new Intl.NumberFormat(intlLocale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return {
    eur: (value) => (value === null ? "–" : money.format(Number(value))),
    qty: (value) => count.format(Number(value)),
    pct: (value) => percent.format(Number(value)),
  };
};

export const bidderLetter = (bidderId: string) =>
  bidderId.startsWith("bieter_") ? (bidderId.split("_")[1] ?? bidderId) : bidderId;
