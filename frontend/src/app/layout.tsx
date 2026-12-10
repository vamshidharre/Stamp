import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import type { ReactNode } from "react";

import { DEFAULT_LOCALE } from "@/i18n/config";
import { I18nProvider } from "@/i18n/I18nProvider";

import "./globals.css";
import "./chart.css";
import "./history.css";
import "./workspace.css";
import "./board.css";
import "./shell.css";

const geistSans = Geist({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Vergabekompass",
  icons: { icon: { url: "/stamp.avif", type: "image/avif" } },
  description: "Prüfhilfe für Angebote im kommunalen Bauvergabeverfahren · Bid review for municipal construction tenders",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang={DEFAULT_LOCALE} className={`${geistSans.variable} ${geistMono.variable}`} suppressHydrationWarning>
      <body>
        <I18nProvider>{children}</I18nProvider>
      </body>
    </html>
  );
}
