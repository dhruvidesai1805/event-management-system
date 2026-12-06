import type { Metadata } from "next";
import { Suspense } from "react";
import { Inter } from "next/font/google";
import { Providers } from "@/components/providers";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader, SiteHeaderFallback } from "@/components/site-header";
import "./globals.css";

// Haas Grotesk (used by the reference design) is licensed; Inter with its
// optical-size axis is the substitute the design spec recommends.
const sans = Inter({ variable: "--font-sans", subsets: ["latin"], axes: ["opsz"] });
const heading = Inter({ variable: "--font-heading", subsets: ["latin"], axes: ["opsz"] });

export const metadata: Metadata = {
  title: { default: "Gatherly: Events", template: "%s · Gatherly" },
  description: "Discover upcoming events and manage the ones you host.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: browser extensions add attributes to <html> before React
    // hydrates. It only applies to this element's own attributes, not its children.
    <html
      lang="en"
      className={`${sans.variable} ${heading.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="flex min-h-full flex-col">
        <Providers>
          <Suspense fallback={<SiteHeaderFallback />}>
            <SiteHeader />
          </Suspense>
          <main className="flex flex-1 flex-col">{children}</main>
          <SiteFooter />
        </Providers>
      </body>
    </html>
  );
}
