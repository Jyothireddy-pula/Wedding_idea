import type { Metadata, Viewport } from "next";
import { PwaRegistrar } from "@/components/providers/PwaRegistrar";
import { QueryProvider } from "@/components/providers/QueryProvider";
import { APP_CONFIG } from "@/lib/config/app";
import "./globals.css";

export const metadata: Metadata = {
  title: `${APP_CONFIG.appName} — Private Wedding Matchmaking`,
  description:
    "Exclusive, event-gated matchmaking platform for Indian weddings.",
  applicationName: APP_CONFIG.appName,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#7A1C24",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-ivory text-charcoal antialiased selection:bg-gold-light selection:text-maroon-dark">
        <PwaRegistrar />
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  );
}
