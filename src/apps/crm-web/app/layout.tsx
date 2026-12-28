import type { Metadata } from "next";
import { Nunito } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

// Downloaded once, during the build, and then served by this app.
const nunito = Nunito({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Orchid CRM",
  description: "Sample CRM of the identity gateway learning lab",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={nunito.className}>
      <body>{children}</body>
    </html>
  );
}
