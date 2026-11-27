import type { Metadata } from "next";
import "./globals.css";
import { AppShell } from "@/ui/shell";
export const metadata: Metadata = { title: "ASPEN Genesis — Trust Infrastructure for Autonomous Intelligence", description: "PASSPORT issues authority that only shrinks as it is delegated. SENTINEL decides every agent action before it executes." };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="en"><body><AppShell>{children}</AppShell></body></html>);
}
