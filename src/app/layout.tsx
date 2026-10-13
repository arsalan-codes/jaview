import type { Metadata, Viewport } from "next";

import "@fontsource/vazirmatn/400.css";
import "@fontsource/vazirmatn/500.css";
import "@fontsource/vazirmatn/600.css";
import "@fontsource/vazirmatn/700.css";
import "@fontsource/vazirmatn/800.css";
import "@fontsource/estedad/700.css";
import "@fontsource/estedad/800.css";
import "@fontsource/estedad/900.css";

import { Toaster } from "sonner";

import { site } from "@/config/site";
import { QueryProvider } from "@/components/providers/query-provider";
import { ServiceWorkerRegistrar } from "@/components/providers/service-worker-registrar";
import { SplashGate } from "@/components/pwa/splash-gate";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
  ),
  title: {
    default: `${site.name} — ${site.tagline}`,
    template: `%s | ${site.name}`,
  },
  description: site.description,
  applicationName: site.name,
  authors: [{ name: site.name }],
  generator: "Jaview",
  robots: { index: true, follow: true },
  openGraph: {
    type: "website",
    locale: "fa_IR",
    siteName: site.name,
  },
  twitter: {
    card: "summary_large_image",
    title: site.name,
    description: site.description,
  },
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "جاویو",
  },
};

export const viewport: Viewport = {
  themeColor: "#12314f",
  width: "device-width",
  initialScale: 1,
  // Let users zoom (accessibility) but respect iOS dynamic areas.
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="fa" dir="rtl" className="h-full">
      <body className="min-h-full bg-background font-sans text-foreground antialiased">
        {/* Apply the stored theme before first paint (no FOUC). */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem("jaview-theme");if(!t){t=localStorage.getItem("malekano-theme");if(t){try{localStorage.setItem("jaview-theme",t);localStorage.removeItem("malekano-theme")}catch(e){}}}if(t==="dark"||(!t&&window.matchMedia("(prefers-color-scheme: dark)").matches)){document.documentElement.classList.add("dark")}}catch(e){}})();`,
          }}
        />
        <QueryProvider>
          {children}
          <ServiceWorkerRegistrar />
          <SplashGate />
          <Toaster
            position="bottom-center"
            richColors
            theme="system"
            dir="rtl"
            toastOptions={{
              style: {
                fontFamily: "Vazirmatn, sans-serif",
                direction: "rtl",
              },
            }}
          />
        </QueryProvider>
      </body>
    </html>
  );
}
