import type { Metadata } from "next";
import PrivacyContent from "./PrivacyContent";

export const metadata: Metadata = { title: "Privacy & data — ASPEN demonstration" };

export default function Privacy() {
  return <PrivacyContent />;
}
