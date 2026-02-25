import { NextRequest, NextResponse } from "next/server";
import Groq from "groq-sdk";

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { algorithm, startBoard, moves, steps, nodesExpanded, durationMs } = body as {
      algorithm: string;
      startBoard: number[];
      moves: number;
      steps: Array<{ step: number; tile: number; direction: string }>;
      nodesExpanded: number;
      durationMs: number;
    };

    const boardStr = [
      startBoard.slice(0, 3).map((v: number) => (v === 0 ? "_" : v)).join(" "),
      startBoard.slice(3, 6).map((v: number) => (v === 0 ? "_" : v)).join(" "),
      startBoard.slice(6, 9).map((v: number) => (v === 0 ? "_" : v)).join(" ")
    ].join("\n");

    const stepsStr = steps
      .map((s) => `Step ${s.step}: Move Tile ${s.tile} → ${s.direction}`)
      .join("\n");

    const algoLabel =
      algorithm === "astar"
        ? "A* (A-Star)"
        : algorithm === "bfs"
          ? "Breadth-First Search (BFS)"
          : "Uniform Cost Search (UCS)";

    const prompt = `You are an expert AI tutor explaining 8-puzzle solutions to students.

Algorithm used: ${algoLabel}
Starting board:
${boardStr}
(Goal: 1 2 3 / 4 5 6 / 7 8 _)

Solution stats:
- Total moves to solve: ${moves}
- Nodes expanded: ${nodesExpanded}
- Time taken: ${Math.round(durationMs)} ms

Solution path (${moves} moves):
${stepsStr}

Write a clear, engaging analysis (3-4 paragraphs) that:
1. Explains why ${algoLabel} found this particular path and how it explores states
2. Points out 2-3 interesting or non-obvious moves in the solution and why they were necessary
3. Compares the efficiency (nodes expanded vs moves) and what it tells us about the difficulty of this board
4. Ends with one sentence insight about what makes this puzzle hard or easy

Write in plain English, no bullet points, no markdown, no JSON. Just flowing paragraphs.`;

    const completion = await groq.chat.completions.create({
      model: "openai/gpt-oss-120b",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.7,
      max_tokens: 600
    });

    const analysis = completion.choices[0]?.message?.content ?? "No analysis generated.";

    return NextResponse.json({ analysis });
  } catch (err) {
    console.error("Groq analyze error:", err);
    return NextResponse.json({ error: "Analysis failed" }, { status: 500 });
  }
}
