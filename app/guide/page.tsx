import type { Metadata } from "next";
import GuideContent from "./guide-content";

export const metadata: Metadata = {
  title: "User Guide",
  description:
    "Learn how to solve the 8-puzzle manually, use A*, BFS, and UCS automated search algorithms, and interpret the AI-powered move analysis.",
  alternates: {
    canonical: "https://www.depthpuzzle.online/guide"
  },
  openGraph: {
    url: "https://www.depthpuzzle.online/guide",
    title: "User Guide | DepthPuzzle",
    description:
      "Learn how to solve the 8-puzzle manually, use A*, BFS, and UCS automated search algorithms, and interpret the AI-powered move analysis."
  }
};

export default function GuidePage() {
  return <GuideContent />;
}

