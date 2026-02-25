import type { Metadata } from "next";
import { ExperienceShell } from "@/components/experience/experience-shell";

export const metadata: Metadata = {
  title: "DepthPuzzle — Interactive 8-Puzzle with AI Insights",
  description:
    "Solve the classic 8-puzzle interactively or watch A*, BFS, and UCS find the shortest path. Get LLM-powered analysis explaining every algorithm decision.",
  alternates: {
    canonical: "https://www.depthpuzzle.online"
  },
  openGraph: {
    url: "https://www.depthpuzzle.online",
    title: "DepthPuzzle — Interactive 8-Puzzle with AI Insights",
    description:
      "Solve the classic 8-puzzle interactively or watch A*, BFS, and UCS find the shortest path. Get LLM-powered analysis explaining every algorithm decision."
  }
};

export default function HomePage() {
  return <ExperienceShell />;
}
