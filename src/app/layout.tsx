import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Gudangin — Warehouse Management",
  description: "Sistem manajemen gudang dan operasional penjualan.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
