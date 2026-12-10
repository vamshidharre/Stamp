const money = new Intl.NumberFormat("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const count = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 2 });
const percent = new Intl.NumberFormat("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export const eur = (value: string | null) => (value === null ? "–" : money.format(Number(value)));
export const qty = (value: string) => count.format(Number(value));
export const pct = (value: string) => percent.format(Number(value));
export const bidderLetter = (bidderId: string) => bidderId.split("_")[1] ?? bidderId;
