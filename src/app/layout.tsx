import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Mi Finanza | Control Personal & Multi-Banco",
  description: "Gestión de flujo de caja personal, múltiples tarjetas y bancos, meta mensual libre y plan de liquidación de deudas.",
  manifest: "/manifest.json",
  other: {
    "color-scheme": "light dark",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Mi Finanza",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F7F8FA" },
    { media: "(prefers-color-scheme: dark)", color: "#0B0D12" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className="light">
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased bg-[var(--surface-base)] text-[var(--text-primary)] min-h-screen transition-colors duration-200`}>
        {children}
      </body>
    </html>
  );
}
