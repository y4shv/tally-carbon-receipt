import type { Metadata, Viewport } from "next";
import { Archivo, IBM_Plex_Mono, Inter } from "next/font/google";
import "./globals.css";

const display = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-display" });
const text = Inter({ subsets: ["latin"], variable: "--font-text" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "600", "700"], variable: "--font-mono" });

export const metadata: Metadata = {
  title: "Tally carbon receipt",
  description:
    "Snap a grocery receipt and Tally reprints it in kilograms of CO2e, line by line, with realistic swaps you can toggle to see what they'd save. Built with Claude.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${text.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
