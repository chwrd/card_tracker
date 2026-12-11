import * as React from "react";
import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { AppMainShell, Sidebar } from "@/components/layout/sidebar";
import { FirstVisitGate } from "@/components/landing/first-visit-gate";
import { DatabaseProvider } from "@/components/providers/database-provider";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { PwaProvider } from "@/components/providers/pwa-provider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "howcard — Credit Card Benefits & Spend Optimizer",
  description:
    "Track credit card benefits, transfer partners, transfer bonuses, and category spend optimization — offline-first in your browser.",
  applicationName: "howcard",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "howcard",
  },
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fafafa" },
    { media: "(prefers-color-scheme: dark)", color: "#090a0c" },
  ],
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("howcard-theme");var d=t==="dark"||(t!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches);var r=document.documentElement;r.classList.toggle("dark",d);r.setAttribute("data-theme",d?"dark":"light");r.style.colorScheme=d?"dark":"light";if(d){var m=document.createElement("meta");m.name="darkreader-lock";document.head.appendChild(m);}}catch(e){}})();`;

const FIRST_VISIT_REDIRECT_SCRIPT = `(function(){try{if(window.location.pathname==="/"&&localStorage.getItem("howcard_has_visited")!=="1"){var r=document.documentElement;r.style.visibility="hidden";if(typeof indexedDB!=="undefined"&&typeof indexedDB.databases==="function"){indexedDB.databases().then(function(dbs){if(!dbs.some(function(db){return db.name==="HowCardDB";})){window.location.replace("/landing");}}).catch(function(){r.style.visibility="";});}}}catch(e){try{document.documentElement.style.visibility="";}catch(_){}}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: FIRST_VISIT_REDIRECT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <ThemeProvider>
          <PwaProvider>
            <DatabaseProvider>
              <React.Suspense fallback={null}>
                <FirstVisitGate />
              </React.Suspense>
              <div className="flex min-h-[100dvh]">
                <React.Suspense
                  fallback={
                    <aside
                      className="hidden lg:block w-64 shrink-0 border-r border-default bg-sidebar"
                      aria-hidden="true"
                    />
                  }
                >
                  <Sidebar />
                </React.Suspense>
                <React.Suspense
                  fallback={
                    <main className="min-w-0 flex-1 pt-[calc(3.5rem+env(safe-area-inset-top))] pb-[calc(5rem+env(safe-area-inset-bottom))] lg:pt-0 lg:pb-0">
                      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
                        {children}
                      </div>
                    </main>
                  }
                >
                  <AppMainShell>{children}</AppMainShell>
                </React.Suspense>
              </div>
            </DatabaseProvider>
          </PwaProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
