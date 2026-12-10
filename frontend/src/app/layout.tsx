import type { Metadata } from "next";
import type { ReactNode } from "react";

import { DEFAULT_LOCALE } from "@/i18n/config";
import { I18nProvider } from "@/i18n/I18nProvider";

import "./globals.css";
import "./history.css";

export const metadata: Metadata = {
  title: "VergabeGuard",
  description: "Prüfhilfe für Angebote im kommunalen Bauvergabeverfahren · Bid review for municipal construction tenders",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang={DEFAULT_LOCALE} suppressHydrationWarning>
      <body>
        <I18nProvider>{children}</I18nProvider>
      </body>
    </html>
  );
}
