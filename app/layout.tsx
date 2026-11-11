import * as React from "react";
import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Sidebar } from "@/components/layout/sidebar";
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
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fafafa" },
    { media: "(prefers-color-scheme: dark)", color: "#09090b" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <ThemeProvider>
          <PwaProvider>
            <DatabaseProvider>
              <div className="flex min-h-screen">
                <React.Suspense
                  fallback={
                    <aside
                      className="hidden lg:block w-64 shrink-0 border-r border-border bg-card"
                      aria-hidden="true"
                    />
                  }
                >
                  <Sidebar />
                </React.Suspense>
                <main className="min-w-0 flex-1 pt-14 pb-20 lg:pt-0 lg:pb-0">
                  <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
                    {children}
                  </div>
                </main>
              </div>
            </DatabaseProvider>
          </PwaProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
