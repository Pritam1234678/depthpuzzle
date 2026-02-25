import type { Metadata } from "next";
import SupportContent from "./support-content";

export const metadata: Metadata = {
  title: "Support",
  description:
    "Get help with DepthPuzzle. Find solutions to common issues with the 8-puzzle solver and AI analysis, or contact us directly.",
  alternates: {
    canonical: "https://www.depthpuzzle.online/support"
  },
  openGraph: {
    url: "https://www.depthpuzzle.online/support",
    title: "Support | DepthPuzzle",
    description:
      "Get help with DepthPuzzle. Find solutions to common issues with the 8-puzzle solver and AI analysis, or contact us directly."
  }
};

export default function SupportPage() {
  return <SupportContent />;
}
