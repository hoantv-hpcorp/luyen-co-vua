import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import { puzzles, topics } from "./data";
import { expectedMove, judge, play } from "./puzzle";

const mateInOf = (id: string) => topics.find((t) => t.id === id)!.mateIn;

/** Follow the hints from the start, after an optional particular first move. */
function solve(index: number, firstMove?: string): boolean {
  const puzzle = puzzles[index];
  const mateIn = mateInOf(puzzle.topic);
  let fen = puzzle.fen;
  for (let ply = 0; ply < 12; ply += 2) {
    const move =
      ply === 0 && firstMove
        ? play(new Chess(fen), firstMove)
        : expectedMove(puzzle, mateIn, fen, ply);
    if (!move) return false;
    const verdict = judge(puzzle, mateIn, fen, ply, move);
    if (verdict.kind !== "right") return false;
    if (verdict.done) return true;
    const game = new Chess(verdict.fen);
    play(game, verdict.reply!);
    fen = game.fen();
  }
  return false;
}

describe("puzzles", () => {
  it("has the three topics with matching counts", () => {
    for (const topic of topics) {
      expect(puzzles.filter((p) => p.topic === topic.id)).toHaveLength(topic.count);
    }
    expect(puzzles).toHaveLength(222);
  });

  it("every puzzle can be solved with every accepted first move", () => {
    const failed = puzzles.flatMap((puzzle, i) =>
      puzzle.firstMoves.filter((m) => !solve(i, m)).map((m) => `${puzzle.id} ${m}`),
    );
    expect(failed).toEqual([]);
  });

  it("every printed solution replays", () => {
    for (const puzzle of puzzles) {
      const game = new Chess(puzzle.fen);
      for (const san of puzzle.solution) game.move(san);
    }
  });

  it("rejects wrong and illegal moves", () => {
    const puzzle = puzzles[0]; // 1.Rxa6#
    expect(judge(puzzle, 1, puzzle.fen, 0, { from: "a1", to: "a2" }).kind).toBe("wrong");
    expect(judge(puzzle, 1, puzzle.fen, 0, { from: "a1", to: "c3" }).kind).toBe("illegal");
  });
});
