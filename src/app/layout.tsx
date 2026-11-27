import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "ASPEN Genesis — Border Control", description: "PASSPORT + SENTINEL: autoridade que só diminui, orçamento compartilhado atômico." };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="pt-BR"><body className="bg-zinc-950 text-zinc-100 antialiased">{children}</body></html>);
}
