/** The rules of a puzzle, free of any UI. */
import { Chess, type Move } from "chess.js";
import type { Puzzle } from "./data";

export interface MoveInput {
  from: string;
  to: string;
  promotion?: string;
}

export type Verdict =
  | { kind: "illegal" }
  | { kind: "wrong"; fen: string; move: Move }
  | { kind: "right"; fen: string; move: Move; reply: string | null; done: boolean };

const UCI = /^([a-h][1-8])([a-h][1-8])([qrbn])?$/;
const toUci = (m: Move) => m.from + m.to + (m.promotion ?? "");
const bare = (san: string) => san.replace(/[+#!?]/g, "");

/** Play a move written in either UCI or SAN. Throws if it is illegal. */
export function play(game: Chess, move: string): Move {
  const uci = UCI.exec(move);
  return game.move(uci ? { from: uci[1], to: uci[2], promotion: uci[3] } : move);
}

/** Judge the player's move. `ply` counts half-moves already played in this puzzle. */
export function judge(
  puzzle: Puzzle,
  mateIn: number | null,
  fen: string,
  ply: number,
  input: MoveInput,
): Verdict {
  const game = new Chess(fen);
  let move: Move;
  try {
    move = game.move(input);
  } catch {
    return { kind: "illegal" };
  }
  const after = { fen: game.fen(), move };
  const isFirst = ply === 0 && puzzle.firstMoves.includes(toUci(move));

  if (mateIn !== null) {
    // any checkmate counts, even one the book does not mention
    if (game.isCheckmate()) return { kind: "right", ...after, reply: null, done: true };
    const reply = isFirst ? puzzle.replies[toUci(move)] : undefined;
    return reply
      ? { kind: "right", ...after, reply, done: false }
      : { kind: "wrong", ...after };
  }

  const expected = puzzle.solution[ply];
  if (!isFirst && (ply === 0 || !expected || bare(move.san) !== bare(expected))) {
    return { kind: "wrong", ...after };
  }
  const reply = puzzle.solution[ply + 1] ?? null;
  return { kind: "right", ...after, reply, done: reply === null };
}

/** A correct move for the current position, used by the hint button. */
export function expectedMove(
  puzzle: Puzzle,
  mateIn: number | null,
  fen: string,
  ply: number,
): Move | null {
  const game = new Chess(fen);
  if (ply === 0) return play(game, puzzle.firstMoves[0]);
  if (mateIn !== null) {
    return (
      game.moves({ verbose: true }).find((m) => new Chess(m.after).isCheckmate()) ?? null
    );
  }
  return puzzle.solution[ply] ? play(game, puzzle.solution[ply]) : null;
}
