import { Chess, type Color, type Move, type PieceSymbol } from "chess.js";

export type Difficulty = "easy" | "medium" | "hard";

export interface DifficultyInfo {
  id: Difficulty;
  label: string;
  tagline: string;
  depth: number;
}

export const DIFFICULTIES: DifficultyInfo[] = [
  {
    id: "easy",
    label: "Dễ",
    tagline: "Đi thoải mái, hay sơ hở — hợp để làm quen",
    depth: 1,
  },
  {
    id: "medium",
    label: "Trung bình",
    tagline: "Biết tránh mất quân, đôi lúc vẫn mắc lỗi nhỏ",
    depth: 2,
  },
  {
    id: "hard",
    label: "Khó",
    tagline: "Nghĩ trước 3 nước, biết chiếm trung tâm",
    depth: 3,
  },
];

const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

// Piece-square tables from White's perspective (row 0 = rank 8, row 7 = rank 1).
const PST: Record<PieceSymbol, number[][]> = {
  p: [
    [0, 0, 0, 0, 0, 0, 0, 0],
    [50, 50, 50, 50, 50, 50, 50, 50],
    [10, 10, 20, 30, 30, 20, 10, 10],
    [5, 5, 10, 25, 25, 10, 5, 5],
    [0, 0, 0, 20, 20, 0, 0, 0],
    [5, -5, -10, 0, 0, -10, -5, 5],
    [5, 10, 10, -20, -20, 10, 10, 5],
    [0, 0, 0, 0, 0, 0, 0, 0],
  ],
  n: [
    [-50, -40, -30, -30, -30, -30, -40, -50],
    [-40, -20, 0, 0, 0, 0, -20, -40],
    [-30, 0, 10, 15, 15, 10, 0, -30],
    [-30, 5, 15, 20, 20, 15, 5, -30],
    [-30, 0, 15, 20, 20, 15, 0, -30],
    [-30, 5, 10, 15, 15, 10, 5, -30],
    [-40, -20, 0, 5, 5, 0, -20, -40],
    [-50, -40, -30, -30, -30, -30, -40, -50],
  ],
  b: [
    [-20, -10, -10, -10, -10, -10, -10, -20],
    [-10, 0, 0, 0, 0, 0, 0, -10],
    [-10, 0, 5, 10, 10, 5, 0, -10],
    [-10, 5, 5, 10, 10, 5, 5, -10],
    [-10, 0, 10, 10, 10, 10, 0, -10],
    [-10, 10, 10, 10, 10, 10, 10, -10],
    [-10, 5, 0, 0, 0, 0, 5, -10],
    [-20, -10, -10, -10, -10, -10, -10, -20],
  ],
  r: [
    [0, 0, 0, 0, 0, 0, 0, 0],
    [5, 10, 10, 10, 10, 10, 10, 5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [0, 0, 0, 5, 5, 0, 0, 0],
  ],
  q: [
    [-20, -10, -10, -5, -5, -10, -10, -20],
    [-10, 0, 0, 0, 0, 0, 0, -10],
    [-10, 0, 5, 5, 5, 5, 0, -10],
    [-5, 0, 5, 5, 5, 5, 0, -5],
    [0, 0, 5, 5, 5, 5, 0, -5],
    [-10, 5, 5, 5, 5, 5, 0, -10],
    [-10, 0, 5, 0, 0, 0, 0, -10],
    [-20, -10, -10, -5, -5, -10, -10, -20],
  ],
  k: [
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-20, -30, -30, -40, -40, -30, -30, -20],
    [-10, -20, -20, -20, -20, -20, -20, -10],
    [20, 20, 0, 0, 0, 0, 20, 20],
    [20, 30, 10, 0, 0, 10, 30, 20],
  ],
};

const MATE_SCORE = 100_000;

/** Static evaluation from White's perspective (positive = White is better). */
export function evaluateBoard(game: Chess, usePositional: boolean): number {
  const board = game.board();
  let score = 0;

  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const cell = board[row][col];
      if (!cell) continue;
      let value = PIECE_VALUES[cell.type];
      if (usePositional) {
        const pstRow = cell.color === "w" ? row : 7 - row;
        value += PST[cell.type][pstRow][col];
      }
      score += cell.color === "w" ? value : -value;
    }
  }
  return score;
}

/** Heuristic ordering to make alpha-beta pruning cut off much faster. */
function orderMoves(moves: Move[]): Move[] {
  return moves.sort((a, b) => movePriority(b) - movePriority(a));
}

function movePriority(move: Move): number {
  let score = 0;
  if (move.captured) {
    // MVV-LVA: prefer capturing high-value pieces with low-value pieces
    score += 10 * PIECE_VALUES[move.captured] - PIECE_VALUES[move.piece];
  }
  if (move.promotion) {
    score += PIECE_VALUES[move.promotion];
  }
  if (move.san.includes("#")) score += 50_000;
  else if (move.san.includes("+")) score += 50;
  return score;
}

/**
 * Minimax with alpha-beta pruning, returning score from White's perspective.
 * Deeper checkmates score slightly lower so the engine prefers faster mates.
 */
function minimax(
  game: Chess,
  depth: number,
  alpha: number,
  beta: number,
  maximizing: boolean,
  usePositional: boolean,
): number {
  if (game.isCheckmate()) {
    // The side to move has been checkmated
    return maximizing ? -MATE_SCORE - depth : MATE_SCORE + depth;
  }
  if (game.isDraw() || game.isStalemate() || game.isThreefoldRepetition() || game.isInsufficientMaterial()) {
    return 0;
  }
  if (depth === 0) {
    return evaluateBoard(game, usePositional);
  }

  const moves = orderMoves(game.moves({ verbose: true }));

  if (maximizing) {
    let best = -Infinity;
    for (const move of moves) {
      game.move(move);
      const val = minimax(game, depth - 1, alpha, beta, false, usePositional);
      game.undo();
      if (val > best) best = val;
      if (best > alpha) alpha = best;
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const move of moves) {
      game.move(move);
      const val = minimax(game, depth - 1, alpha, beta, true, usePositional);
      game.undo();
      if (val < best) best = val;
      if (best < beta) beta = best;
      if (beta <= alpha) break;
    }
    return best;
  }
}

function searchBestMove(
  game: Chess,
  depth: number,
  usePositional: boolean,
  noiseCp: number,
  rng: () => number,
): Move | null {
  const moves = orderMoves(game.moves({ verbose: true }));
  if (moves.length === 0) return null;

  // Immediate checkmate in 1 is always the best move
  const mateIn1 = moves.find((m) => m.san.includes("#"));
  if (mateIn1) return mateIn1;

  const isWhite = game.turn() === "w";
  let bestMove = moves[0];
  let bestScore = -Infinity;
  let alpha = -Infinity;
  let beta = Infinity;

  for (const move of moves) {
    game.move(move);
    const raw = minimax(game, depth - 1, alpha, beta, !isWhite, usePositional);
    game.undo();

    // Flip to the side-to-move perspective so higher is always better
    let score = isWhite ? raw : -raw;
    // Never add noise to a forced checkmate so obvious mates aren't missed
    if (noiseCp > 0 && Math.abs(score) < MATE_SCORE / 2) {
      score += (rng() * 2 - 1) * noiseCp;
    }

    if (score > bestScore) {
      bestScore = score;
      bestMove = move;
    }

    // Tighten root alpha/beta with a margin for noise so pruning stays fast
    if (isWhite && raw - noiseCp > alpha) {
      alpha = raw - noiseCp;
    } else if (!isWhite && raw + noiseCp < beta) {
      beta = raw + noiseCp;
    }
  }

  return bestMove;
}

/**
 * Easy bot: plays mostly random moves, with a gentle preference for captures/checks
 * and always takes an immediate checkmate-in-1 when spotted.
 */
function pickEasyMove(game: Chess, rng: () => number): Move | null {
  const moves = game.moves({ verbose: true });
  if (moves.length === 0) return null;

  const mates = moves.filter((m) => m.san.includes("#"));
  if (mates.length > 0) {
    return mates[Math.floor(rng() * mates.length)];
  }

  const active = moves.filter((m) => m.captured || m.promotion || m.san.includes("+"));
  if (active.length > 0 && rng() < 0.45) {
    return active[Math.floor(rng() * active.length)];
  }

  return moves[Math.floor(rng() * moves.length)];
}

/** Pick a move for the computer opponent according to the chosen difficulty. */
export function pickBotMove(fen: string, difficulty: Difficulty, rng: () => number = Math.random): Move | null {
  const game = new Chess(fen);
  if (game.isGameOver()) return null;

  switch (difficulty) {
    case "easy":
      return pickEasyMove(game, rng);
    case "medium":
      return searchBestMove(game, 2, false, 65, rng);
    case "hard":
      return searchBestMove(game, 3, true, 12, rng);
  }
}

/** Suggest a strong move for the human player (used by the Hint button). */
export function suggestMove(fen: string): Move | null {
  const game = new Chess(fen);
  if (game.isGameOver()) return null;
  return searchBestMove(game, 2, true, 0, () => 0.5);
}

/** Compute captured pieces and material advantage for display. */
export function materialBalance(game: Chess): { whiteAdvantage: number; capturedBy: Record<Color, PieceSymbol[]> } {
  const starting: Record<PieceSymbol, number> = { p: 8, n: 2, b: 2, r: 2, q: 1, k: 1 };
  const counts: Record<Color, Record<PieceSymbol, number>> = {
    w: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 },
    b: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 },
  };

  for (const row of game.board()) {
    for (const cell of row) {
      if (cell) counts[cell.color][cell.type]++;
    }
  }

  const order: PieceSymbol[] = ["q", "r", "b", "n", "p"];
  const capturedBy: Record<Color, PieceSymbol[]> = { w: [], b: [] };
  for (const type of order) {
    const missingBlack = Math.max(0, starting[type] - counts.b[type]);
    for (let i = 0; i < missingBlack; i++) capturedBy.w.push(type);
    const missingWhite = Math.max(0, starting[type] - counts.w[type]);
    for (let i = 0; i < missingWhite; i++) capturedBy.b.push(type);
  }

  const materialValue: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  let whiteAdvantage = 0;
  for (const type of order) {
    whiteAdvantage += (counts.w[type] - counts.b[type]) * materialValue[type];
  }

  return { whiteAdvantage, capturedBy };
}
