import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { APP_CONFIG } from "@/constants/app";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/shared/toaster";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const appUrl =
  process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  alternates: {
    canonical: "/",
  },
  title: {
    default: `${APP_CONFIG.name} — Intelligence Behind Every Expense`,
    template: `%s | ${APP_CONFIG.name}`,
  },
  description:
    "Transform receipts into structured, verified and professional expense reports with AI-powered document extraction, intelligent duplicate detection and financial analytics.",
  applicationName: APP_CONFIG.name,
  keywords: [
    "LedgerIQ",
    "expense automation",
    "receipt OCR",
    "expense report",
    "financial intelligence",
    "AI accounting",
  ],
  openGraph: {
    type: "website",
    url: "/",
    title: `${APP_CONFIG.name} — Intelligence Behind Every Expense`,
    description:
      "Transform receipts into structured, verified and professional expense reports with AI-powered document extraction, intelligent duplicate detection and financial analytics.",
    siteName: APP_CONFIG.name,
  },
  twitter: {
    card: "summary_large_image",
    title: `${APP_CONFIG.name} — Intelligence Behind Every Expense`,
    description:
      "Transform receipts into structured, verified and professional expense reports with AI-powered document extraction, intelligent duplicate detection and financial analytics.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground font-sans">
        <TooltipProvider delay={200}>
          {children}
          <Toaster />
        </TooltipProvider>
      </body>
    </html>
  );
}
