export type Board = number[];

export type Algorithm = "astar" | "bfs" | "ucs";

export type SearchMetrics = {
  algorithm: Algorithm;
  solved: boolean;
  moves: number;
  nodesExpanded: number;
  maxFrontier: number;
  durationMs: number;
  efficiency: number;
};

export type SearchTreeNode = {
  id: number;
  board: Board;
  boardFormatted: string;
  g: number;
  h: number;
  f: number;
  depth: number;
  movedTile: number | null;
  parentId: number | null;
  onSolutionPath: boolean;
};

export type SearchTree = {
  algorithm: Algorithm;
  algorithmLabel: string;
  startBoard: Board;
  startBoardFormatted: string;
  solved: boolean;
  totalNodesExpanded: number;
  solutionMoves: number;
  nodes: SearchTreeNode[];
};

export type SearchProgress = {
  nodesExpanded: number;
  frontier: number;
  depth: number;
  ratio: number;
  activeTile: number | null;
};

type Node = {
  board: Board;
  key: string;
  parent: Node | null;
  movedTile: number | null;
  g: number;
  h: number;
  depth: number;
};

const GOAL: Board = [1, 2, 3, 4, 5, 6, 7, 8, 0];
const GOAL_KEY = GOAL.join("");

const ADJACENT_INDEXES: Record<number, number[]> = {
  0: [1, 3],
  1: [0, 2, 4],
  2: [1, 5],
  3: [0, 4, 6],
  4: [1, 3, 5, 7],
  5: [2, 4, 8],
  6: [3, 7],
  7: [4, 6, 8],
  8: [5, 7]
};

function boardKey(board: Board): string {
  return board.join("");
}

function cloneBoard(board: Board): Board {
  return [...board];
}

function randomInt(max: number): number {
  return Math.floor(Math.random() * max);
}

function manhattan(board: Board): number {
  let total = 0;
  for (let i = 0; i < board.length; i += 1) {
    const value = board[i];
    if (value === 0) continue;
    const target = value - 1;
    const row = Math.floor(i / 3);
    const col = i % 3;
    const targetRow = Math.floor(target / 3);
    const targetCol = target % 3;
    total += Math.abs(row - targetRow) + Math.abs(col - targetCol);
  }
  return total;
}

function neighbors(board: Board): Array<{ board: Board; movedTile: number }> {
  const zeroIndex = board.indexOf(0);
  return ADJACENT_INDEXES[zeroIndex].map((nextIndex) => {
    const nextBoard = cloneBoard(board);
    const movedTile = nextBoard[nextIndex];
    nextBoard[zeroIndex] = movedTile;
    nextBoard[nextIndex] = 0;
    return { board: nextBoard, movedTile };
  });
}

function reconstructPath(node: Node): Board[] {
  const path: Board[] = [];
  let current: Node | null = node;
  while (current) {
    path.push(current.board);
    current = current.parent;
  }
  return path.reverse();
}

function createNode(
  board: Board,
  parent: Node | null,
  movedTile: number | null,
  g: number
): Node {
  const h = manhattan(board);
  return {
    board,
    key: boardKey(board),
    parent,
    movedTile,
    g,
    h,
    depth: g
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function isGoal(board: Board): boolean {
  return boardKey(board) === GOAL_KEY;
}

function formatBoard(board: Board): string {
  return [
    board.slice(0, 3).map((v) => (v === 0 ? "_" : String(v))).join(" "),
    board.slice(3, 6).map((v) => (v === 0 ? "_" : String(v))).join(" "),
    board.slice(6, 9).map((v) => (v === 0 ? "_" : String(v))).join(" ")
  ].join(" | ");
}

export function isSolved(board: Board): boolean {
  return isGoal(board);
}

export function createShuffledBoard(steps = 36): Board {
  let board = cloneBoard(GOAL);
  let previousZero = -1;
  for (let i = 0; i < steps; i += 1) {
    const zeroIndex = board.indexOf(0);
    const candidates = ADJACENT_INDEXES[zeroIndex].filter(
      (candidate) => candidate !== previousZero
    );
    const selected = candidates[randomInt(candidates.length)];
    const next = cloneBoard(board);
    next[zeroIndex] = next[selected];
    next[selected] = 0;
    previousZero = zeroIndex;
    board = next;
  }
  return board;
}

export function getMovableTiles(board: Board): number[] {
  const zeroIndex = board.indexOf(0);
  return ADJACENT_INDEXES[zeroIndex].map((idx) => board[idx]);
}

export function moveTile(board: Board, tile: number): Board {
  const tileIndex = board.indexOf(tile);
  const zeroIndex = board.indexOf(0);
  if (!ADJACENT_INDEXES[zeroIndex].includes(tileIndex)) return board;
  const next = cloneBoard(board);
  next[zeroIndex] = tile;
  next[tileIndex] = 0;
  return next;
}

export function getHintTile(board: Board): number | null {
  if (isGoal(board)) return null;

  // Run a synchronous A* to find the optimal first move.
  // This prevents the greedy one-step lookahead from looping between states.
  const start = createNode(board, null, null, 0);
  const visited = new Map<string, number>();
  visited.set(start.key, 0);
  const frontier: Node[] = [start];
  let nodesExpanded = 0;
  const maxNodes = 50000;

  while (frontier.length > 0 && nodesExpanded < maxNodes) {
    frontier.sort((a, b) => (a.g + a.h) - (b.g + b.h));
    const current = frontier.shift()!;

    if (current.key === GOAL_KEY) {
      // Walk the parent chain back to the node at depth 1 (first move).
      let node: Node = current;
      while (node.parent && node.parent.parent !== null) {
        node = node.parent;
      }
      return node.movedTile;
    }

    for (const candidate of neighbors(current.board)) {
      const g = current.g + 1;
      const key = boardKey(candidate.board);
      const previous = visited.get(key);
      if (previous !== undefined && g >= previous) continue;
      visited.set(key, g);
      frontier.push(createNode(candidate.board, current, candidate.movedTile, g));
    }

    nodesExpanded += 1;
  }

  // Fallback: greedy one-step if A* search exhausted (should not happen for valid boards)
  const movable = getMovableTiles(board);
  if (movable.length === 0) return null;
  let bestTile = movable[0];
  let bestScore = Number.POSITIVE_INFINITY;
  for (const tile of movable) {
    const next = moveTile(board, tile);
    const score = manhattan(next);
    if (score < bestScore) {
      bestScore = score;
      bestTile = tile;
    }
  }
  return bestTile;
}

export async function runSearch(
  startBoard: Board,
  algorithm: Algorithm,
  onProgress?: (progress: SearchProgress) => void,
  maxNodes = 42000
): Promise<{ path: Board[]; metrics: SearchMetrics; tree: SearchTree }> {
  const startTime = performance.now();
  const start = createNode(startBoard, null, null, 0);
  if (start.key === GOAL_KEY) {
    const emptyTree: SearchTree = {
      algorithm,
      algorithmLabel: algorithm === "astar" ? "A* Search" : algorithm === "bfs" ? "Breadth First" : "UCS",
      startBoard,
      startBoardFormatted: formatBoard(startBoard),
      solved: true,
      totalNodesExpanded: 0,
      solutionMoves: 0,
      nodes: []
    };
    return {
      path: [startBoard],
      metrics: {
        algorithm,
        solved: true,
        moves: 0,
        nodesExpanded: 0,
        maxFrontier: 1,
        durationMs: 0,
        efficiency: 0
      },
      tree: emptyTree
    };
  }

  const visited = new Map<string, number>();
  visited.set(start.key, 0);
  const frontier: Node[] = [start];
  let nodesExpanded = 0;
  let maxFrontier = 1;
  let solvedNode: Node | null = null;
  let chunk = 0;

  // Tree capture
  const nodeIdMap = new Map<Node, number>();
  const treeNodes: SearchTreeNode[] = [];
  let nextId = 0;
  nodeIdMap.set(start, nextId++);

  while (frontier.length > 0 && nodesExpanded < maxNodes) {
    let current: Node;
    if (algorithm === "bfs") {
      current = frontier.shift() as Node;
    } else if (algorithm === "ucs") {
      // UCS: expand by minimum path cost (g only, no heuristic)
      frontier.sort((a, b) => a.g - b.g);
      current = frontier.shift() as Node;
    } else {
      // A*: expand by g + h
      frontier.sort((a, b) => a.g + a.h - (b.g + b.h));
      current = frontier.shift() as Node;
    }

    // Record this node in the exploration tree before processing
    const currentId = nodeIdMap.get(current) ?? -1;
    const parentId = current.parent ? (nodeIdMap.get(current.parent) ?? null) : null;
    treeNodes.push({
      id: currentId,
      board: [...current.board],
      boardFormatted: formatBoard(current.board),
      g: current.g,
      h: current.h,
      f: current.g + current.h,
      depth: current.depth,
      movedTile: current.movedTile,
      parentId,
      onSolutionPath: false
    });

    if (current.key === GOAL_KEY) {
      solvedNode = current;
      break;
    }

    for (const candidate of neighbors(current.board)) {
      const g = current.g + 1;
      const key = boardKey(candidate.board);
      const previous = visited.get(key);
      const shouldVisit = previous === undefined || g < previous;
      if (!shouldVisit) continue;
      visited.set(key, g);
      const childNode = createNode(candidate.board, current, candidate.movedTile, g);
      nodeIdMap.set(childNode, nextId++);
      frontier.push(childNode);
    }

    nodesExpanded += 1;
    if (frontier.length > maxFrontier) maxFrontier = frontier.length;

    if (onProgress) {
      const ratio = Math.min(0.94, nodesExpanded / maxNodes);
      onProgress({
        nodesExpanded,
        frontier: frontier.length,
        depth: current.depth,
        ratio,
        activeTile: current.movedTile
      });
    }

    chunk += 1;
    if (chunk >= 160) {
      chunk = 0;
      await sleep(0);
    }
  }

  const durationMs = performance.now() - startTime;
  const path = solvedNode ? reconstructPath(solvedNode) : [startBoard];
  const moves = Math.max(path.length - 1, 0);
  const solved = solvedNode !== null;

  // Mark nodes that lie on the optimal solution path
  const solutionKeys = new Set(path.map((b) => b.join("")));
  for (const tn of treeNodes) {
    tn.onSolutionPath = solutionKeys.has(tn.board.join(""));
  }

  const tree: SearchTree = {
    algorithm,
    algorithmLabel: algorithm === "astar" ? "A* Search" : algorithm === "bfs" ? "Breadth First" : "UCS",
    startBoard,
    startBoardFormatted: formatBoard(startBoard),
    solved,
    totalNodesExpanded: nodesExpanded,
    solutionMoves: moves,
    nodes: treeNodes
  };

  const metrics: SearchMetrics = {
    algorithm,
    solved,
    moves,
    nodesExpanded,
    maxFrontier,
    durationMs,
    efficiency: moves > 0 ? nodesExpanded / moves : nodesExpanded
  };

  return { path, metrics, tree };
}
