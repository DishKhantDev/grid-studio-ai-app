import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Instrument_Sans } from "next/font/google";

import "./globals.css";
import { Providers } from "./providers";

// Geist for the app's own screens.
const sans = Geist({ variable: "--font-geist", subsets: ["latin"] });
// Instrument Sans only for text drawn on post previews: exports use the same font.
const post = Instrument_Sans({ variable: "--font-instrument-sans", subsets: ["latin"] });
const mono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Grid Studio AI", template: "%s · Grid Studio AI" },
  description: "Plan a brand's whole Instagram grid before designing single posts.",
  // Internal tool: keep it out of search engines.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#f6f6f3",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sans.variable} ${post.variable} ${mono.variable} h-full`}>
      <body className="min-h-full">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
