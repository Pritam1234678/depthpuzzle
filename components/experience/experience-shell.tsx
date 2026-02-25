"use client";

import dynamic from "next/dynamic";
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useScroll
} from "framer-motion";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties
} from "react";
import Link from "next/link";
import {
  Algorithm,
  Board,
  SearchMetrics,
  SearchTree,
  createShuffledBoard,
  getHintTile,
  isSolved,
  moveTile,
  runSearch
} from "@/lib/puzzle";
import { useCountUp } from "@/lib/use-count-up";
import { useMediaQuery } from "@/lib/use-media-query";
import { SolutionPathSVG } from "@/components/experience/solution-path-svg";

const PuzzleScene = dynamic(
  () =>
    import("@/components/three/puzzle-scene").then((module) => module.PuzzleScene),
  {
    ssr: false,
    loading: () => <div className="sceneLoading">Loading spatial puzzle scene</div>
  }
);

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const GOAL_BOARD: Board = [1, 2, 3, 4, 5, 6, 7, 8, 0];
type RotateMode = "none" | "horizontal" | "vertical";

type StreamStep = {
  step: number;
  tile: number;
  direction: "LEFT" | "RIGHT" | "UP" | "DOWN";
  arrow: string;
};

function getStepsFromPath(path: Board[]): StreamStep[] {
  const steps: StreamStep[] = [];
  for (let i = 0; i < path.length - 1; i += 1) {
    const from = path[i];
    const to = path[i + 1];
    const fromZero = from.indexOf(0);
    const toZero = to.indexOf(0); // blank moved here = tile was here
    const tile = from[toZero];
    const diff = fromZero - toZero;
    let direction: StreamStep["direction"];
    let arrow: string;
    if (diff === 1) { direction = "RIGHT"; arrow = "\u2192"; }
    else if (diff === -1) { direction = "LEFT"; arrow = "\u2190"; }
    else if (diff === 3) { direction = "DOWN"; arrow = "\u2193"; }
    else { direction = "UP"; arrow = "\u2191"; }
    steps.push({ step: i + 1, tile, direction, arrow });
  }
  return steps;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function formatMetric(value: number, decimals = 0): string {
  return value.toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  });
}

type MetricCardProps = {
  label: string;
  value: number;
  unit?: string;
  decimals?: number;
  delay?: number;
};

function MetricCard({
  label,
  value,
  unit,
  decimals = 0,
  delay = 0
}: MetricCardProps) {
  const count = useCountUp(value);
  return (
    <motion.div
      className="metricCard"
      initial={{ opacity: 0, y: 18, filter: "blur(8px)" }}
      whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      viewport={{ once: false, amount: 0.35 }}
      transition={{ duration: 0.65, delay, ease: EASE }}
    >
      <span className="metricLabel">{label}</span>
      <strong className="metricValue">
        {formatMetric(count, decimals)}
        {unit ? <em>{unit}</em> : null}
      </strong>
    </motion.div>
  );
}

export function ExperienceShell() {
  const [board, setBoard] = useState<Board>(GOAL_BOARD);
  const [hintMode, setHintMode] = useState(true);
  const [rotationMode, setRotationMode] = useState<RotateMode>("none");
  const [userRotationX, setUserRotationX] = useState(0);
  const [userRotationY, setUserRotationY] = useState(0);
  // Report section — operates on a snapshot of the board, never touches the live board
  const [reportBoard, setReportBoard] = useState<Board | null>(null);
  const [reportProcessing, setReportProcessing] = useState(false);
  const [reportProgress, setReportProgress] = useState(0);
  const [reportNodesExpanded, setReportNodesExpanded] = useState(0);
  const [reportFrontier, setReportFrontier] = useState(0);
  const [reportPaths, setReportPaths] = useState<Partial<Record<Algorithm, StreamStep[]>>>({});
  const [reportPathBoards, setReportPathBoards] = useState<Partial<Record<Algorithm, Board[]>>>({});
  const [reportTrees, setReportTrees] = useState<Partial<Record<Algorithm, SearchTree>>>({});
  const [reportActiveAlgo, setReportActiveAlgo] = useState<Algorithm | null>(null);
  const [reportRuns, setReportRuns] = useState<Partial<Record<Algorithm, SearchMetrics>>>({});
  const [reportAnalysis, setReportAnalysis] = useState<Partial<Record<Algorithm, string>>>({});
  const [reportAnalyzing, setReportAnalyzing] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(true);
  const [analysisProgress, setAnalysisProgress] = useState(0);

  const analysisRef = useRef<HTMLElement | null>(null);
  const isMobile = useMediaQuery("(max-width: 960px)");

  const { scrollYProgress } = useScroll({
    target: analysisRef,
    offset: ["start end", "start start"]
  });

  useMotionValueEvent(scrollYProgress, "change", (latest) => {
    setAnalysisProgress(Math.max(0, Math.min(1, latest)));
  });

  useEffect(() => {
    let lenisInstance: { raf: (t: number) => void; destroy: () => void } | null = null;
    let rafId = 0;

    import("lenis").then(({ default: Lenis }) => {
      lenisInstance = new Lenis({
        duration: 1.08,
        smoothWheel: true,
        syncTouch: false,
        wheelMultiplier: 0.84
      });

      const raf = (time: number) => {
        lenisInstance!.raf(time);
        rafId = requestAnimationFrame(raf);
      };

      rafId = requestAnimationFrame(raf);
    });

    return () => {
      cancelAnimationFrame(rafId);
      lenisInstance?.destroy();
    };
  }, []);

  const hintTile = useMemo(() => {
    if (!hintMode) return null;
    return getHintTile(board);
  }, [board, hintMode]);

  const solved = isSolved(board);

  const handleTileSelect = useCallback(
    (tile: number) => {
      if (reportProcessing || rotationMode !== "none") return;
      setBoard((prev) => moveTile(prev, tile));
    },
    [reportProcessing, rotationMode]
  );

  const handleRotateDelta = useCallback((deltaX: number, deltaY: number) => {
    setUserRotationY((previous) => previous + deltaX);
    setUserRotationX((previous) => previous + deltaY);
  }, []);

  const handleShuffle = useCallback(() => {
    if (reportProcessing) return;
    const shuffled = createShuffledBoard(38);
    setBoard(shuffled);
    setReportBoard(shuffled);
    setReportRuns({});
    setReportPaths({});
    setReportPathBoards({});
    setReportTrees({});
    setReportAnalysis({});
    setReportActiveAlgo(null);
    setReportProgress(0);
    setReportNodesExpanded(0);
    setReportFrontier(0);
  }, [reportProcessing]);

  const handleReset = useCallback(() => {
    if (reportProcessing) return;
    setBoard(GOAL_BOARD);
    setReportBoard(null);
    setReportRuns({});
    setReportPaths({});
    setReportPathBoards({});
    setReportTrees({});
    setReportAnalysis({});
    setReportActiveAlgo(null);
    setReportProgress(0);
    setReportNodesExpanded(0);
    setReportFrontier(0);
  }, [reportProcessing]);

  const runReportAlgorithm = useCallback(async (algo: Algorithm) => {
    if (reportProcessing || !reportBoard) return;
    // If already computed, just switch the active view — no re-run needed.
    if (reportRuns[algo]) {
      setReportActiveAlgo(algo);
      return;
    }
    setReportActiveAlgo(algo);
    setReportProcessing(true);
    setReportProgress(0.06);
    setReportNodesExpanded(0);
    setReportFrontier(0);

    // A* solves efficiently; BFS/UCS need to explore most of the ~181,440
    // reachable 8-puzzle states — give them enough room to find the solution.
    const nodeLimit = algo === "astar" ? 42000 : 200000;

    const { path, metrics, tree } = await runSearch(
      reportBoard,
      algo,
      ({ nodesExpanded: expanded, frontier: edge, ratio }) => {
        setReportNodesExpanded(expanded);
        setReportFrontier(edge);
        setReportProgress((current) => Math.max(current, ratio));
      },
      nodeLimit
    );

    const steps = getStepsFromPath(path);
    setReportPaths((prev) => ({ ...prev, [algo]: steps }));
    setReportPathBoards((prev) => ({ ...prev, [algo]: path }));
    setReportTrees((prev) => ({ ...prev, [algo]: tree }));
    setReportRuns((previous) => ({
      ...previous,
      [algo]: metrics
    }));
    setReportProgress(1);
    await sleep(260);
    setReportProcessing(false);
    setReportProgress(0);
  }, [reportBoard, reportProcessing, reportRuns]);

  const generateAnalysis = useCallback(async (algo: Algorithm) => {
    const metrics = reportRuns[algo];
    const steps = reportPaths[algo];
    const pathBoards = reportPathBoards[algo];
    if (!metrics || !steps || !pathBoards || reportAnalyzing) return;
    setReportAnalyzing(true);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          algorithm: algo,
          startBoard: pathBoards[0],
          moves: metrics.moves,
          steps,
          nodesExpanded: metrics.nodesExpanded,
          durationMs: metrics.durationMs
        })
      });
      const data = await res.json();
      setReportAnalysis((prev) => ({ ...prev, [algo]: data.analysis ?? data.error ?? "No response." }));
    } catch {
      setReportAnalysis((prev) => ({ ...prev, [algo]: "Failed to fetch AI analysis." }));
    } finally {
      setReportAnalyzing(false);
    }
  }, [reportRuns, reportPaths, reportPathBoards, reportAnalyzing]);

  const downloadTree = useCallback((algo: Algorithm) => {
    const tree = reportTrees[algo];
    if (!tree) return;
    const label = algo === "astar" ? "astar" : algo;
    const json = JSON.stringify(tree, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `8puzzle-${label}-tree.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [reportTrees]);

  // Derived display values — always reflect the currently selected algo.
  const reportCurrentMetrics = reportActiveAlgo ? (reportRuns[reportActiveAlgo] ?? null) : null;
  const reportStream: StreamStep[] = reportActiveAlgo ? (reportPaths[reportActiveAlgo] ?? []) : [];
  const reportCurrentPathBoards: Board[] = reportActiveAlgo ? (reportPathBoards[reportActiveAlgo] ?? []) : [];
  const reportCurrentAnalysis: string | null = reportActiveAlgo ? (reportAnalysis[reportActiveAlgo] ?? null) : null;

  const comparisonRows = useMemo(
    () => [
      {
        label: "Nodes",
        astar: reportRuns.astar?.nodesExpanded ?? 0,
        bfs: reportRuns.bfs?.nodesExpanded ?? 0,
        ucs: reportRuns.ucs?.nodesExpanded ?? 0
      },
      {
        label: "Time",
        astar: reportRuns.astar?.durationMs ?? 0,
        bfs: reportRuns.bfs?.durationMs ?? 0,
        ucs: reportRuns.ucs?.durationMs ?? 0
      },
      {
        label: "Frontier",
        astar: reportRuns.astar?.maxFrontier ?? 0,
        bfs: reportRuns.bfs?.maxFrontier ?? 0,
        ucs: reportRuns.ucs?.maxFrontier ?? 0
      }
    ],
    [reportRuns]
  );

  const maxBarValue = Math.max(
    ...comparisonRows.flatMap((entry) => [entry.astar, entry.bfs, entry.ucs]),
    1
  );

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

      <section className="heroSection">
        <motion.div
          className="heroCopy"
          initial="hidden"
          animate="visible"
          variants={{
            hidden: {},
            visible: {
              transition: { staggerChildren: 0.11, delayChildren: 0.1 }
            }
          }}
        >
          <motion.h1
            variants={{
              hidden: { opacity: 0, y: 26 },
              visible: { opacity: 1, y: 0 }
            }}
            transition={{ duration: 0.8, ease: EASE }}
          >
            DepthPuzzle
            <br />Visual Game
            <span className="accentLine">for clear reasoning</span>
          </motion.h1>
          <motion.p
            className="heroBody"
            variants={{
              hidden: { opacity: 0, y: 18 },
              visible: { opacity: 1, y: 0 }
            }}
            transition={{ duration: 0.72, ease: EASE }}
          >
            Explore the board in a calmer interface built for study sessions.
            Compare A* and breadth-first search with readable motion, live
            metrics, and direct tile interaction.
          </motion.p>
          <motion.div
            className="heroMeta"
            variants={{
              hidden: { opacity: 0, y: 18 },
              visible: { opacity: 1, y: 0 }
            }}
            transition={{ duration: 0.72, ease: EASE }}
          >
            <span className="metaChip">Real-time board</span>
            <span className="metaChip">Algorithm stream</span>
            <span className="metaChip">Research metrics</span>
          </motion.div>

          <motion.div
            className="controlPanel"
            variants={{
              hidden: { opacity: 0, y: 18 },
              visible: { opacity: 1, y: 0 }
            }}
            transition={{ duration: 0.72, ease: EASE }}
          >
            <div className="controlHead">
              <p className="controlKicker">Control deck</p>
              <p className="controlTitle">Shuffle and solve the puzzle manually</p>
            </div>

            <div className="buttonRow">
              <button
                type="button"
                className="actionButton"
                onClick={handleShuffle}
                disabled={reportProcessing}
              >
                Shuffle
              </button>
              <button
                type="button"
                className="actionButton"
                onClick={handleReset}
                disabled={reportProcessing}
              >
                Reset
              </button>
            </div>

            <div className="toggleRow">
              <span>Hint Mode</span>
              <button
                type="button"
                aria-label="Toggle hint mode"
                className={hintMode ? "switch active" : "switch"}
                onClick={() => setHintMode((previous) => !previous)}
              >
                <span />
              </button>
            </div>
          </motion.div>

          <motion.p
            className={solved ? "statusPill solved" : "statusPill"}
            variants={{
              hidden: { opacity: 0, y: 14 },
              visible: { opacity: 1, y: 0 }
            }}
            transition={{ duration: 0.62, ease: EASE }}
          >
            {solved ? "Puzzle solved" : "Interactive mode ready"}
          </motion.p>
        </motion.div>

        <div className="sceneColumn">
          <motion.p
            className="sceneCaption"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: EASE, delay: 0.22 }}
          >
            Move tiles manually or run automated search to inspect state transitions.
          </motion.p>
          <motion.div
            className="sceneStage"
            style={
              {
                "--analysis-progress": analysisProgress
              } as CSSProperties
            }
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.95, ease: EASE, delay: 0.2 }}
          >
            <PuzzleScene
              board={board}
              hintTile={hintTile}
              processing={reportProcessing}
              analysisProgress={analysisProgress}
              isMobile={isMobile}
              rotationMode={rotationMode}
              userRotationX={userRotationX}
              userRotationY={userRotationY}
              onRotateDelta={handleRotateDelta}
              onTileSelect={handleTileSelect}
            />
            <div className="sceneOverlayControls">
              <div className="buttonRow sceneRotateRow">
                <button
                  type="button"
                  className={
                    rotationMode === "horizontal"
                      ? "actionButton rotateModeActive"
                      : "actionButton"
                  }
                  onClick={() =>
                    setRotationMode((previous) =>
                      previous === "horizontal" ? "none" : "horizontal"
                    )
                  }
                >
                  Rotate Left/Right
                </button>
                <button
                  type="button"
                  className={
                    rotationMode === "vertical"
                      ? "actionButton rotateModeActive"
                      : "actionButton"
                  }
                  onClick={() =>
                    setRotationMode((previous) =>
                      previous === "vertical" ? "none" : "vertical"
                    )
                  }
                >
                  Rotate Up/Down
                </button>
                <button
                  type="button"
                  className="actionButton sceneResetButton"
                  onClick={() => {
                    setUserRotationX(0);
                    setUserRotationY(0);
                  }}
                >
                  Reset View
                </button>
              </div>
              <p className="rotateHint sceneRotateHint">
                {rotationMode === "horizontal"
                  ? "Left/Right mode ON: drag se horizontal rotation hoga."
                  : rotationMode === "vertical"
                    ? "Up/Down mode ON: drag se vertical rotation hoga."
                    : "Rotation mode OFF: upar ke 2 buttons me se koi ek ON karo."}
              </p>
            </div>
          </motion.div>
        </div>
      </section>

      <section ref={analysisRef} className="analysisSection">
        <motion.header
          className="analysisHeader"
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: false, amount: 0.45 }}
          transition={{ duration: 0.72, ease: EASE }}
        >
          <p className="sectionLabel">Performance analytics</p>
          <h2>Algorithm report workspace</h2>
          <p>
            Review move count, node expansion, and frontier behavior after each
            run. Keep both strategies in memory and compare them directly.
          </p>
        </motion.header>

        <motion.div
          className="reportAlgoPicker"
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: false, amount: 0.3 }}
          transition={{ duration: 0.65, ease: EASE }}
        >
          {!reportBoard ? (
            <p className="placeholderText reportPlaceholder">
              Shuffle the puzzle first, then use the buttons below to run analysis.
            </p>
          ) : (
            <div className="reportButtonRow">
              {(["ucs", "astar", "bfs"] as Algorithm[]).map((algo) => {
                const label = algo === "astar" ? "A*" : algo.toUpperCase();
                const isActive = reportActiveAlgo === algo;
                const isRunning = reportProcessing && reportActiveAlgo === algo;
                const isDone = !!reportRuns[algo];
                return (
                  <div key={algo} className="reportAlgoGroup">
                    <button
                      type="button"
                      className={[
                        "actionButton",
                        isDone ? "reportRan" : "",
                        isActive ? "reportActive" : ""
                      ].filter(Boolean).join(" ")}
                      onClick={() => runReportAlgorithm(algo)}
                      disabled={reportProcessing && reportActiveAlgo !== algo}
                    >
                      {isRunning ? "Running…" : `Run ${label}`}
                    </button>
                    {isDone ? (
                      <button
                        type="button"
                        className="actionButton downloadTreeBtn"
                        title={`Download ${label} search tree as JSON`}
                        onClick={() => downloadTree(algo)}
                      >
                        ↓ Tree
                      </button>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
          <AnimatePresence mode="wait">
            {reportProcessing ? (
              <motion.div
                key="reportProgress"
                className="progressTrack"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
              >
                <motion.div
                  className="progressFill"
                  animate={{ scaleX: Math.max(0.04, reportProgress) }}
                  transition={{ duration: 0.35, ease: EASE }}
                />
                <div className="progressStats">
                  <span>{formatMetric(reportNodesExpanded)} expanded</span>
                  <span>{formatMetric(reportFrontier)} frontier</span>
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </motion.div>

        <div className="metricsGrid">
          <MetricCard
            label="Moves"
            value={reportCurrentMetrics?.moves ?? 0}
            delay={0.02}
          />
          <MetricCard
            label="Expanded Nodes"
            value={reportCurrentMetrics?.nodesExpanded ?? 0}
            delay={0.06}
          />
          <MetricCard
            label="Max Frontier"
            value={reportCurrentMetrics?.maxFrontier ?? 0}
            delay={0.1}
          />
          <MetricCard
            label="Runtime"
            value={reportCurrentMetrics?.durationMs ?? 0}
            unit=" ms"
            delay={0.14}
          />
        </div>

        <div className="analysisGrid">
          <motion.article
            className="panel chartPanel"
            initial={{ opacity: 0, y: 22, filter: "blur(8px)" }}
            whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            viewport={{ once: false, amount: 0.3 }}
            transition={{ duration: 0.68, ease: EASE }}
          >
            <h3>Algorithm Comparison</h3>
            <div className="legendRow">
              <span className="legendItem">
                <i className="swatch astar" />
                A* Search
              </span>
              <span className="legendItem">
                <i className="swatch bfs" />
                Breadth First
              </span>
              <span className="legendItem">
                <i className="swatch ucs" />
                UCS
              </span>
            </div>
            <div className="barChart">
              {comparisonRows.map((entry) => (
                <div key={entry.label} className="barRow">
                  <span>{entry.label}</span>
                  <div className="barStack">
                    <motion.div
                      className="bar astar"
                      initial={{ scaleX: 0 }}
                      whileInView={{
                        scaleX: entry.astar / maxBarValue
                      }}
                      viewport={{ once: false, amount: 0.2 }}
                      transition={{ duration: 0.9, ease: EASE }}
                    />
                    <motion.div
                      className="bar bfs"
                      initial={{ scaleX: 0 }}
                      whileInView={{
                        scaleX: entry.bfs / maxBarValue
                      }}
                      viewport={{ once: false, amount: 0.2 }}
                      transition={{ duration: 0.9, ease: EASE, delay: 0.08 }}
                    />
                    <motion.div
                      className="bar ucs"
                      initial={{ scaleX: 0 }}
                      whileInView={{
                        scaleX: entry.ucs / maxBarValue
                      }}
                      viewport={{ once: false, amount: 0.2 }}
                      transition={{ duration: 0.9, ease: EASE, delay: 0.16 }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </motion.article>

          <motion.article
            className="panel streamPanel"
            initial={{ opacity: 0, y: 22, filter: "blur(8px)" }}
            whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            viewport={{ once: false, amount: 0.3 }}
            transition={{ duration: 0.68, ease: EASE, delay: 0.08 }}
          >
            <h3>Solution Path</h3>
            {reportStream.length > 0 ? (
              <p className="streamMeta">{reportStream.length} move{reportStream.length !== 1 ? "s" : ""} to goal</p>
            ) : null}
            {reportCurrentPathBoards.length > 1 ? (
              <SolutionPathSVG
                path={reportCurrentPathBoards}
                steps={reportStream}
                algorithm={reportActiveAlgo ?? "astar"}
              />
            ) : (
              <p className="placeholderText">
                Run an algorithm above to see the full solution path.
              </p>
            )}
          </motion.article>
        </div>

        {/* AI Analysis panel */}
        {reportActiveAlgo && reportRuns[reportActiveAlgo] ? (
          <motion.article
            className="panel aiPanel"
            initial={{ opacity: 0, y: 22, filter: "blur(8px)" }}
            whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            viewport={{ once: false, amount: 0.2 }}
            transition={{ duration: 0.68, ease: EASE }}
          >
            <div className="aiPanelHeader">
              <div>
                <h3>AI Analysis</h3>
                <p className="aiPanelSub">Powered by Groq · openai/gpt-oss-120b</p>
              </div>
              <button
                type="button"
                className={reportAnalyzing ? "actionButton primary aiAnalyzeBtn loading" : "actionButton primary aiAnalyzeBtn"}
                onClick={() => reportActiveAlgo && generateAnalysis(reportActiveAlgo)}
                disabled={reportAnalyzing}
              >
                {reportAnalyzing ? "Analyzing…" : reportCurrentAnalysis ? "Regenerate" : "✦ Generate Analysis"}
              </button>
            </div>
            <AnimatePresence mode="wait">
              {reportCurrentAnalysis ? (
                <motion.div
                  key={reportActiveAlgo + "analysis"}
                  className="aiAnalysisText"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.5 }}
                >
                  {reportCurrentAnalysis.split("\n").filter(Boolean).map((para, i) => (
                    <p key={i}>{para}</p>
                  ))}
                </motion.div>
              ) : !reportAnalyzing ? (
                <p className="placeholderText" style={{ marginTop: "0.6rem" }}>
                  Click Generate Analysis to get an AI explanation of this {reportActiveAlgo === "astar" ? "A*" : reportActiveAlgo?.toUpperCase()} solution.
                </p>
              ) : null}
              {reportAnalyzing ? (
                <motion.div
                  key="analyzing"
                  className="aiLoadingDots"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                >
                  <span /><span /><span />
                </motion.div>
              ) : null}
            </AnimatePresence>
          </motion.article>
        ) : null}

        <motion.article
          className="panel notesPanel"
          initial={{ opacity: 0, y: 22, filter: "blur(8px)" }}
          whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          viewport={{ once: false, amount: 0.4 }}
          transition={{ duration: 0.68, ease: EASE, delay: 0.1 }}
        >
          <button
            type="button"
            className="notesToggle"
            onClick={() => setDetailsOpen((previous) => !previous)}
          >
            <span>Run Notes</span>
            <strong>{detailsOpen ? "Collapse" : "Expand"}</strong>
          </button>
          <motion.div
            className="notesBody"
            initial={false}
            animate={{
              height: detailsOpen ? "auto" : 0,
              opacity: detailsOpen ? 1 : 0
            }}
            transition={{ duration: 0.45, ease: EASE }}
          >
            <p>
              A* prioritizes projected cost-to-go, which usually reduces
              expansion breadth for shuffled boards. Breadth-first search stays
              exhaustive and often grows frontier size faster.
            </p>
            <p>
              Last run:{" "}
              <em>
                {reportCurrentMetrics
                  ? reportCurrentMetrics.algorithm === "astar"
                    ? "A* Search"
                    : reportCurrentMetrics.algorithm === "bfs"
                      ? "Breadth First"
                      : "UCS"
                  : "—"}
              </em>
              . Efficiency ratio:{" "}
              <em>
                {reportCurrentMetrics ? formatMetric(reportCurrentMetrics.efficiency, 2) : "0.00"}
              </em>
              .
            </p>
          </motion.div>
        </motion.article>
      </section>
    </main>
  );
}
