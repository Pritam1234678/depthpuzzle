"use client";

import { useCallback, useRef } from "react";
import type { Board } from "@/lib/puzzle";

type StreamStep = {
  step: number;
  tile: number;
  direction: "LEFT" | "RIGHT" | "UP" | "DOWN";
  arrow: string;
};

type Props = {
  path: Board[];
  steps: StreamStep[];
  algorithm: string;
};

const CELL = 28;
const GAP = 2;
const BOARD_W = CELL * 3 + GAP * 2;
const BOARD_H = CELL * 3 + GAP * 2;
const ARROW_W = 52;
const PAD = 20;
const ROW_H = BOARD_H + 48;

const COLORS = {
  start: { bg: "#c95f35", fg: "#fff", border: "#a34828" },
  goal: { bg: "#2f756b", fg: "#fff", border: "#1e5249" },
  mid: { bg: "#f5efe0", fg: "#2d2416", border: "#d9ccb3" },
  empty: { bg: "#e2d5be", fg: "#e2d5be", border: "#cbbfa8" },
  arrow: "#9b8c78",
  arrowText: "#5f5340"
};

function BoardSVG({
  board,
  x,
  y,
  kind
}: {
  board: Board;
  x: number;
  y: number;
  kind: "start" | "goal" | "mid";
}) {
  const c = COLORS[kind];
  const cells = board.map((val, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const cx = x + col * (CELL + GAP);
    const cy = y + row * (CELL + GAP);
    const isEmpty = val === 0;
    const cc = isEmpty ? COLORS.empty : c;
    return (
      <g key={idx}>
        <rect
          x={cx}
          y={cy}
          width={CELL}
          height={CELL}
          rx={4}
          fill={cc.bg}
          stroke={cc.border}
          strokeWidth={1.5}
        />
        {!isEmpty && (
          <text
            x={cx + CELL / 2}
            y={cy + CELL / 2 + 1}
            textAnchor="middle"
            dominantBaseline="middle"
            fontSize={12}
            fontWeight="700"
            fontFamily="Poppins"
            fill={cc.fg}
          >
            {val}
          </text>
        )}
      </g>
    );
  });
  return <>{cells}</>;
}

export function SolutionPathSVG({ path, steps, algorithm }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);

  const cols = 5;
  const totalBoards = path.length;
  const rows = Math.ceil(totalBoards / cols);

  const svgW = PAD * 2 + cols * (BOARD_W + ARROW_W) - ARROW_W + PAD;
  const svgH = PAD * 2 + rows * ROW_H + 32;

  const algoLabel =
    algorithm === "astar"
      ? "A* Search"
      : algorithm === "bfs"
        ? "BFS"
        : "UCS";

  const items: Array<{ board: Board; step: StreamStep | null; boardIndex: number }> =
    path.map((board, i) => ({
      board,
      step: i < steps.length ? steps[i] : null,
      boardIndex: i
    }));

  const downloadSVG = useCallback(() => {
    if (!svgRef.current) return;
    const serializer = new XMLSerializer();
    const svgStr = serializer.serializeToString(svgRef.current);
    const blob = new Blob([svgStr], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `8puzzle-${algorithm}-solution.svg`;
    a.click();
    URL.revokeObjectURL(url);
  }, [algorithm]);

  const downloadPNG = useCallback(() => {
    if (!svgRef.current) return;
    const serializer = new XMLSerializer();
    const svgStr = serializer.serializeToString(svgRef.current);
    const blob = new Blob([svgStr], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      const scale = 2;
      canvas.width = svgW * scale;
      canvas.height = svgH * scale;
      const ctx = canvas.getContext("2d")!;
      ctx.scale(scale, scale);
      ctx.fillStyle = "#fdfaf3";
      ctx.fillRect(0, 0, svgW, svgH);
      ctx.drawImage(img, 0, 0);
      URL.revokeObjectURL(url);
      canvas.toBlob((b) => {
        if (!b) return;
        const pngUrl = URL.createObjectURL(b);
        const a = document.createElement("a");
        a.href = pngUrl;
        a.download = `8puzzle-${algorithm}-solution.png`;
        a.click();
        URL.revokeObjectURL(pngUrl);
      });
    };
    img.src = url;
  }, [algorithm, svgW, svgH]);

  return (
    <div className="solutionSVGWrap">
      <div className="solutionSVGActions">
        <button type="button" className="actionButton downloadTreeBtn" onClick={downloadSVG}>
          ↓ SVG
        </button>
        <button type="button" className="actionButton downloadTreeBtn" onClick={downloadPNG}>
          ↓ PNG
        </button>
      </div>

      <div className="solutionSVGScroll">
        <svg
          ref={svgRef}
          width={svgW}
          height={svgH}
          viewBox={`0 0 ${svgW} ${svgH}`}
          xmlns="http://www.w3.org/2000/svg"
          style={{ background: "#fdfaf3", display: "block" }}
        >
          {/* title */}
          <text
            x={PAD}
            y={PAD + 12}
            fontSize={11}
            fontWeight="700"
            fontFamily="Poppins"
            fill="#5f5340"
            letterSpacing="0.06em"
            style={{ textTransform: "uppercase" }}
          >
            {algoLabel} — {steps.length} moves to goal
          </text>

          {items.map(({ board, step, boardIndex }) => {
            const col = boardIndex % cols;
            const row = Math.floor(boardIndex / cols);
            const bx = PAD + col * (BOARD_W + ARROW_W);
            const by = PAD + 28 + row * ROW_H;

            const isStart = boardIndex === 0;
            const isGoal = boardIndex === path.length - 1;
            const kind = isStart ? "start" : isGoal ? "goal" : "mid";

            const labelColor = isStart ? "#c95f35" : isGoal ? "#2f756b" : "#887b67";
            const label = isStart ? "START" : isGoal ? "GOAL" : `#${boardIndex}`;

            return (
              <g key={boardIndex}>
                {/* label above board */}
                <text
                  x={bx + BOARD_W / 2}
                  y={by - 6}
                  textAnchor="middle"
                  fontSize={8.5}
                  fontWeight="800"
                  fontFamily="Poppins"
                  fill={labelColor}
                  letterSpacing="0.07em"
                >
                  {label}
                </text>

                {/* board */}
                <rect
                  x={bx - 2}
                  y={by - 2}
                  width={BOARD_W + 4}
                  height={BOARD_H + 4}
                  rx={6}
                  fill={isStart ? "rgba(201,95,53,0.1)" : isGoal ? "rgba(47,117,107,0.1)" : "rgba(245,239,224,0.6)"}
                  stroke={isStart ? "#c95f35" : isGoal ? "#2f756b" : "#d9ccb3"}
                  strokeWidth={isStart || isGoal ? 2 : 1}
                />
                <BoardSVG board={board} x={bx} y={by} kind={kind} />

                {/* step label below board */}
                {step && (
                  <text
                    x={bx + BOARD_W / 2}
                    y={by + BOARD_H + 12}
                    textAnchor="middle"
                    fontSize={8}
                    fontFamily="Poppins"
                    fill="#887b67"
                  >
                    T{step.tile} {step.arrow}
                  </text>
                )}

                {/* arrow to next — only if not last in row and not overall last */}
                {boardIndex < path.length - 1 && col < cols - 1 && (
                  <g>
                    <line
                      x1={bx + BOARD_W + 4}
                      y1={by + BOARD_H / 2}
                      x2={bx + BOARD_W + ARROW_W - 4}
                      y2={by + BOARD_H / 2}
                      stroke={COLORS.arrow}
                      strokeWidth={1.5}
                      markerEnd="url(#arrowhead)"
                    />
                    {step && (
                      <text
                        x={bx + BOARD_W + ARROW_W / 2}
                        y={by + BOARD_H / 2 - 5}
                        textAnchor="middle"
                        fontSize={8}
                        fontFamily="Poppins"
                        fill={COLORS.arrowText}
                      >
                        {step.direction}
                      </text>
                    )}
                  </g>
                )}
              </g>
            );
          })}

          {/* arrowhead marker */}
          <defs>
            <marker
              id="arrowhead"
              markerWidth="7"
              markerHeight="7"
              refX="3"
              refY="3.5"
              orient="auto"
            >
              <polygon points="0 1,6 3.5,0 6" fill={COLORS.arrow} />
            </marker>
          </defs>
        </svg>
      </div>
    </div>
  );
}
