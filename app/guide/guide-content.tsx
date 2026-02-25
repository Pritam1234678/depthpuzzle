"use client";

import Link from "next/link";
import { motion } from "framer-motion";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export default function GuideContent() {
  return (
    <main className="experienceRoot">
      <div className="grainLayer" aria-hidden />
      
      <nav className="topbar">
        <Link href="/" className="topbar-brand" style={{ textDecoration: "none" }}>
          <span className="topbar-logo">DepthPuzzle</span>
        </Link>
        <div className="topbar-nav">
          <Link href="/guide" className="nav-link">
            Guide
          </Link>
          <Link href="/support" className="nav-link">
            Support
          </Link>
        </div>
      </nav>
      
      <motion.section 
        className="contentContainer"
        initial={{ opacity: 0, y: 32 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.8, ease: EASE, delay: 0.2 }}
      >
        <motion.p
          className="eyebrow"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1, ease: EASE, delay: 0.4 }}
          style={{ marginBottom: '1rem' }}
        >
          Mastering the Grid
        </motion.p>
        <h1 className="pageTitle">User Guide</h1>
        
        <article className="contentBody">
          <p className="pageSubtitle">
            Learn how to navigate the 8-puzzle, compare search algorithms, and interpret the AI-driven analysis for deeper insights.
          </p>

          <h2>Manual Mode</h2>
          <p>
            The 8-puzzle consists of a 3×3 grid with 8 numbered tiles and one empty space.
            Click any tile adjacent to the empty space to slide it into position.
            Your goal is to reach the ordered state:
          </p>
          <div style={{ 
            background: 'rgba(255,255,255,0.4)', 
            padding: '1.5rem', 
            borderRadius: '12px',
            border: '1px solid rgba(205,187,153,0.3)',
            fontFamily: 'Poppins',
            textAlign: 'center',
            fontSize: '1.2rem',
            letterSpacing: '0.2em',
            margin: '2rem 0',
            color: 'var(--accent)'
          }}>
            1 2 3 / 4 5 6 / 7 8 _
          </div>

          <h2>Automated Search</h2>
          <p>
            Use the algorithm buttons in the Algorithm Stream panel to let the computer solve the puzzle for you. Each algorithm offers a different approach to finding the solution:
          </p>
          <ul>
            <li><strong>A* (A-Star):</strong> Uses a heuristic (Manhattan distance) to estimate the cost to the goal. It finds the shortest path efficiently by expanding fewer nodes.</li>
            <li><strong>BFS (Breadth-First Search):</strong> Explores the search space level-by-level. It guarantees the shortest path but visits significantly more nodes than A*.</li>
            <li><strong>UCS (Uniform Cost Search):</strong> Finds the shortest path based on step cost. In this puzzle, where every move costs 1, it behaves similarly to BFS but is conceptually distinct.</li>
          </ul>

          <h2>AI Analysis</h2>
          <p style={{ marginBottom: 0 }}>
            After running an algorithm, click the &quot;Generate Analysis&quot; button to get a detailed breakdown of the solution. Powered by Groq&apos;s LLM, this feature explains why the algorithm chose the specific path, identifies key moves, and provides efficiency metrics.
          </p>
        </article>
      </motion.section>
    </main>
  );
}
