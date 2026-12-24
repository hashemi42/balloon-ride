import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import Script from "next/script";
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

/** Umami counts visits without cookies. It only reports from the live site. */
const UMAMI_WEBSITE_ID = "c007a86a-d1f7-44e7-8cdd-db5d3a0c8815";
const LIVE_DOMAINS = "balloonride.app,www.balloonride.app";

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>
        {children}
        <Script
          src="https://cloud.umami.is/script.js"
          data-website-id={UMAMI_WEBSITE_ID}
          data-domains={LIVE_DOMAINS}
          // A shared link keeps its route and message after the #: never send that.
          data-exclude-hash="true"
          strategy="afterInteractive"
        />
      </body>
    </html>
  );
}
