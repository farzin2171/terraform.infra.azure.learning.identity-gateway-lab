import type { Metadata } from "next";
import { Open_Sans } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

// Downloaded once, during the build, and then served by this app.
const openSans = Open_Sans({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Portal",
  description: "Identity gateway learning lab",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={openSans.className}>
      <body>{children}</body>
    </html>
  );
}
