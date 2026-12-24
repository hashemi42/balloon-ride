import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
// Kept for messages written in Persian or Arabic script.
import "@fontsource-variable/vazirmatn";
import "./globals.css";

const display = localFont({
  src: "./fonts/fraunces.woff2",
  variable: "--font-fraunces",
  weight: "100 900",
  display: "swap",
});

const body = localFont({
  src: "./fonts/dm-sans.woff2",
  variable: "--font-dm-sans",
  weight: "100 1000",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Online balloon ride",
  description: "Pick a city and watch it from inside a hot air balloon basket.",
};

export const viewport: Viewport = {
  themeColor: "#14263A",
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}
