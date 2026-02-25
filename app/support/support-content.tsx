"use client";

import Link from "next/link";
import { motion } from "framer-motion";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export default function SupportContent() {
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
          We&apos;re here to help
        </motion.p>
        <h1 className="pageTitle">Support</h1>
        
        <article className="contentBody">
          <p className="pageSubtitle">
            Encountering issues with the puzzle or the AI analysis? Check the common solutions below or send us a message directly.
          </p>

          <h2>Common Solutions</h2>
          <ul>
            <li><strong>Page not loading?</strong> Refresh to clear the application state.</li>
            <li><strong>Search taking too long?</strong> A* is usually instant. BFS/UCS explore significantly more nodes and may take a few seconds on complex shuffles.</li>
            <li><strong>AI Analysis failed?</strong> Ensure you have an active internet connection. The analysis relies on an external API (Groq).</li>
          </ul>

          <h2>Contact Us</h2>
          <form className="supportForm" onSubmit={(e) => e.preventDefault()}>
            <div className="formGroup">
              <label htmlFor="name" className="formLabel">Name</label>
              <input type="text" id="name" className="formInput" placeholder="Jane Doe" required />
            </div>
            
            <div className="formGroup">
              <label htmlFor="email" className="formLabel">Email</label>
              <input type="email" id="email" className="formInput" placeholder="jane@example.com" required />
            </div>

            <div className="formGroup">
              <label htmlFor="subject" className="formLabel">Subject</label>
              <select id="subject" className="formInput" defaultValue="feedback">
                <option value="feedback">General Feedback</option>
                <option value="bug">Report a Bug</option>
                <option value="feature">Feature Request</option>
                <option value="other">Other</option>
              </select>
            </div>

            <div className="formGroup">
              <label htmlFor="message" className="formLabel">Message</label>
              <textarea id="message" className="formTextarea" placeholder="Describe your issue or suggestion..." required />
            </div>

            <button type="submit" className="actionButton primary submitBtn">
              Send Message
            </button>
          </form>
        </article>
      </motion.section>
    </main>
  );
}
