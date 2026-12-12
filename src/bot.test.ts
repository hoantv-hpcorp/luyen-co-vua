import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import { materialBalance, pickBotMove, suggestMove } from "./bot";

describe("bot engine", () => {
  it("picks a legal move from the starting position for all difficulties", () => {
    const startFen = new Chess().fen();
    for (const difficulty of ["easy", "medium", "hard"] as const) {
      const move = pickBotMove(startFen, difficulty, () => 0.5);
      expect(move).not.toBeNull();
      const game = new Chess(startFen);
      expect(() => game.move(move!)).not.toThrow();
    }
  });

  it("finds a mate in 1 on all difficulties", () => {
    // White to move: Qh5xf7# or Qxf7# (Scholar's mate position)
    const mateIn1Fen = "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4";
    for (const difficulty of ["easy", "medium", "hard"] as const) {
      const move = pickBotMove(mateIn1Fen, difficulty, () => 0.5);
      expect(move?.san).toBe("Qxf7#");
    }
  });

  it("avoids blundering the queen to a defended pawn on medium and hard", () => {
    // White queen on d4 can take pawn on d5, which is defended by pawn on c6.
    // Taking d5 loses the queen; a depth >= 2 engine must not play Qxd5.
    const fen = "4k3/8/2p5/3p4/3Q4/8/8/4K3 w - - 0 1";
    for (const difficulty of ["medium", "hard"] as const) {
      const move = pickBotMove(fen, difficulty, () => 0.5);
      expect(move).not.toBeNull();
      expect(move!.to).not.toBe("d5");
    }
  });

  it("returns null when the game is already over", () => {
    const checkmatedFen = "rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3";
    expect(pickBotMove(checkmatedFen, "medium")).toBeNull();
    expect(suggestMove(checkmatedFen)).toBeNull();
  });

  it("suggests a winning capture or checkmate for the human player", () => {
    const mateIn1Fen = "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4";
    const hint = suggestMove(mateIn1Fen);
    expect(hint?.san).toBe("Qxf7#");
  });

  it("computes material balance and captured pieces", () => {
    const game = new Chess();
    game.move("e4");
    game.move("d5");
    game.move("exd5");
    const balance = materialBalance(game);
    expect(balance.whiteAdvantage).toBe(1);
    expect(balance.capturedBy.w).toEqual(["p"]);
    expect(balance.capturedBy.b).toEqual([]);
  });
});
