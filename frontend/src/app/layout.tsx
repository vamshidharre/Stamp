import type { Metadata } from "next";
import { Barlow, Barlow_Condensed, Source_Serif_4 } from "next/font/google";
import type { ReactNode } from "react";

import { DEFAULT_LOCALE } from "@/i18n/config";
import { I18nProvider } from "@/i18n/I18nProvider";

import "./globals.css";
import "./chart.css";
import "./history.css";
import "./workspace.css";
import "./board.css";

const barlow = Barlow({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const barlowCondensed = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-condensed",
  display: "swap",
});

const sourceSerif = Source_Serif_4({
  subsets: ["latin"],
  weight: ["400", "600"],
  style: ["normal", "italic"],
  variable: "--font-serif",
  display: "swap",
});

export const metadata: Metadata = {
  title: "VergabeGuard",
  description: "Prüfhilfe für Angebote im kommunalen Bauvergabeverfahren · Bid review for municipal construction tenders",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang={DEFAULT_LOCALE}
      className={`${barlow.variable} ${barlowCondensed.variable} ${sourceSerif.variable}`}
      suppressHydrationWarning
    >
      <body>
        <I18nProvider>{children}</I18nProvider>
      </body>
    </html>
  );
}
