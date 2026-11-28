import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { AppShell } from "@/ui/shell";

const sans = Geist({ subsets: ["latin"], variable: "--font-geist-sans", display: "swap" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono", display: "swap" });

const TITLE = "ASPEN — The Trust Infrastructure for Autonomous Intelligence";
const DESC = "Build autonomy. Preserve control. PASSPORT issues authority that only shrinks as it is delegated; SENTINEL decides every agent action before it executes.";
export const metadata: Metadata = {
  title: TITLE, description: DESC, applicationName: "ASPEN",
  openGraph: { title: TITLE, description: DESC, siteName: "ASPEN", type: "website" },
  twitter: { card: "summary_large_image", title: TITLE, description: DESC },
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="en" className={`${sans.variable} ${mono.variable}`}><body><AppShell>{children}</AppShell></body></html>);
}
