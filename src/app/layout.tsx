import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans, Source_Serif_4 } from "next/font/google";
import "./globals.css";
import { AttributionCapture } from "@/components/attribution-capture";
import { RegisterSw } from "@/components/register-sw";
import { SITE_URL } from "@/lib/site";

const sans = IBM_Plex_Sans({
  variable: "--font-sans",
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
});

const serif = Source_Serif_4({
  variable: "--font-serif",
  subsets: ["latin", "latin-ext"],
  weight: ["600", "700"],
});

const defaultTitle = "OrderNFlow — QR ordering for restaurants worldwide";
const defaultDescription =
  "Guests scan a table QR. The kitchen sees the ticket in real time. Browser POS for independent restaurants in any market — no hardware lock-in.";
const defaultImage = { url: "/ordernflow-logo.jpg", alt: "OrderNFlow" };

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: defaultTitle,
  description: defaultDescription,
  applicationName: "OrderNFlow",
  // "./" resolves against each route's own path, so a page without its own canonical
  // points at itself instead of the home page.
  alternates: { canonical: "./" },
  openGraph: { type: "website", siteName: "OrderNFlow", locale: "en", title: defaultTitle, description: defaultDescription, images: [defaultImage] },
  twitter: { card: "summary_large_image", title: defaultTitle, description: defaultDescription, images: [defaultImage] },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
  },
  manifest: "/manifest.json",
  appleWebApp: { capable: true, title: "OrderNFlow", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: "#1c1612",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${serif.variable} h-full`}>
      <body className="min-h-full antialiased">
        <RegisterSw />
        <AttributionCapture />
        {children}
      </body>
    </html>
  );
}
