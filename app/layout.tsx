import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Generator oferty OZE | N Energia",
  description: "Kalkulator PV i magazynu energii dla handlowców N Energia",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pl">
      <body>{children}</body>
    </html>
  );
}
