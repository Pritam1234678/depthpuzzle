import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-poppins"
});

export const metadata: Metadata = {
  metadataBase: new URL("https://www.depthpuzzle.online"),
  title: {
    default: "DepthPuzzle — Interactive 8-Puzzle with AI Insights",
    template: "%s | DepthPuzzle"
  },
  description:
    "Solve the classic 8-puzzle interactively or watch AI algorithms (A*, BFS, UCS) find the optimal solution. Get LLM-powered analysis of every move.",
  keywords: [
    "8-puzzle",
    "sliding puzzle",
    "A* algorithm",
    "BFS",
    "UCS",
    "AI puzzle solver",
    "pathfinding algorithms",
    "interactive puzzle",
    "heuristic search",
    "DepthPuzzle"
  ],
  authors: [{ name: "DepthPuzzle" }],
  creator: "DepthPuzzle",
  publisher: "DepthPuzzle",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1
    }
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://www.depthpuzzle.online",
    siteName: "DepthPuzzle",
    title: "DepthPuzzle — Interactive 8-Puzzle with AI Insights",
    description:
      "Solve the classic 8-puzzle interactively or watch A*, BFS, and UCS find the shortest path — with LLM-powered move analysis.",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "DepthPuzzle — Interactive 8-Puzzle Solver"
      }
    ]
  },
  twitter: {
    card: "summary_large_image",
    title: "DepthPuzzle — Interactive 8-Puzzle with AI Insights",
    description:
      "Solve the classic 8-puzzle interactively or watch A*, BFS, and UCS find the shortest path — with LLM-powered move analysis.",
    images: ["/og-image.png"]
  },
  verification: {
    google: "mDjgh63GOA2-qtXJl6QbSjpxsk3Cb2t56nminvXxGLE"
  },
  icons: {
    icon: "/icon.svg",
    shortcut: "/icon.svg"
  },
  alternates: {
    canonical: "https://www.depthpuzzle.online"
  }
};

export default function RootLayout({
  children
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={poppins.variable} suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
