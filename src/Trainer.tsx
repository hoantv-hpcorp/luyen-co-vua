/** The board and everything that happens while solving one puzzle. Remounted for each puzzle. */
import { Chess, type Square } from "chess.js";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Chessboard } from "react-chessboard";
import { boardTheme } from "./boardTheme";
import { pieces } from "./pieces";
import type { Puzzle, Topic } from "./data";
import { expectedMove, judge, play, type MoveInput } from "./puzzle";
import SolvedDialog from "./SolvedDialog";
import { playCorrect, playWrong } from "./sounds";

type Status = "playing" | "waiting" | "wrong" | "solved" | "revealed";

const MESSAGES: Record<Status, string> = {
  playing: "Đến lượt bạn",
  waiting: "…",
  wrong: "Chưa đúng, thử lại nhé",
  solved: "Chính xác!",
  revealed: "Đây là lời giải. Hãy tự đi lại để hoàn thành bài.",
};

const PROMOTIONS = ["q", "r", "b", "n"] as const;
const HIGHLIGHT = "rgba(255, 235, 60, 0.5)";

interface Props {
  puzzle: Puzzle;
  topic: Topic;
  onSolved: () => void;
  onNext: (() => void) | null;
  onTopics: () => void;
}

export default function Trainer({ puzzle, topic, onSolved, onNext, onTopics }: Props) {
  const [fen, setFen] = useState(puzzle.fen);
  const [ply, setPly] = useState(0);
  const [status, setStatus] = useState<Status>("playing");
  const [lastMove, setLastMove] = useState<MoveInput | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [promotion, setPromotion] = useState<MoveInput | null>(null);
  const [hintLevel, setHintLevel] = useState(0);
  const [celebrating, setCelebrating] = useState(false);
  const timers = useRef<number[]>([]);

  const cancelTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  const later = (ms: number, run: () => void) => timers.current.push(window.setTimeout(run, ms));
  useEffect(() => cancelTimers, []);

  const canMove = status === "playing" && !promotion;
  const game = new Chess(fen);

  function reset() {
    cancelTimers();
    setFen(puzzle.fen);
    setPly(0);
    setStatus("playing");
    setLastMove(null);
    setSelected(null);
    setPromotion(null);
    setHintLevel(0);
    setCelebrating(false);
  }

  function submit(input: MoveInput): boolean {
    const verdict = judge(puzzle, topic.mateIn, fen, ply, input);
    setSelected(null);
    if (verdict.kind === "illegal") return false;

    const previous = lastMove;
    setFen(verdict.fen);
    setLastMove(verdict.move);
    setHintLevel(0);

    if (verdict.kind === "wrong") {
      setStatus("wrong");
      playWrong();
      later(900, () => {
        setFen(fen);
        setLastMove(previous);
        setStatus("playing");
      });
    } else if (verdict.done) {
      setStatus("solved");
      onSolved();
      playCorrect();
      // let the player see the final move before the popup covers it
      later(700, () => setCelebrating(true));
    } else {
      setStatus("waiting");
      later(600, () => {
        const board = new Chess(verdict.fen);
        setLastMove(play(board, verdict.reply!));
        setFen(board.fen());
        setPly(ply + 2);
        setStatus("playing");
      });
    }
    return true;
  }

  /** Handle a move from drag or click, asking for the piece first if it is a promotion. */
  function attempt(from: string, to: string): boolean {
    if (!canMove) return false;
    const legal = game.moves({ square: from as Square, verbose: true }).filter((m) => m.to === to);
    if (!legal.length) return false;
    if (legal[0].promotion) {
      setPromotion({ from, to });
      setSelected(null);
      return false;
    }
    return submit({ from, to });
  }

  function clickSquare(square: string) {
    if (!canMove) return;
    if (selected && attempt(selected, square)) return;
    const piece = game.get(square as Square);
    setSelected(piece?.color === game.turn() && square !== selected ? square : null);
  }

  function reveal() {
    reset();
    setStatus("waiting");
    const board = new Chess(puzzle.fen);
    puzzle.solution.forEach((san, i) =>
      later(500 + i * 900, () => {
        setLastMove(board.move(san));
        setFen(board.fen());
        if (i === puzzle.solution.length - 1) setStatus("revealed");
      }),
    );
  }

  const hint = hintLevel && status === "playing" ? expectedMove(puzzle, topic.mateIn, fen, ply) : null;

  const squareStyles: Record<string, CSSProperties> = {};
  const paint = (square: string, color: string) => (squareStyles[square] = { backgroundColor: color });
  if (lastMove) {
    const color =
      status === "wrong" ? "rgba(230, 70, 60, 0.65)" : status === "solved" ? "rgba(120, 220, 60, 0.7)" : HIGHLIGHT;
    paint(lastMove.from, color);
    paint(lastMove.to, color);
  }
  if (hint) paint(hint.from, "rgba(60, 170, 255, 0.7)");
  if (selected) {
    paint(selected, "rgba(255, 235, 60, 0.65)");
    for (const move of game.moves({ square: selected as Square, verbose: true })) {
      squareStyles[move.to] = {
        ...squareStyles[move.to],
        backgroundImage: move.captured
          ? "radial-gradient(circle, transparent 58%, rgba(0,0,0,0.2) 60%)"
          : "radial-gradient(circle, rgba(0,0,0,0.2) 22%, transparent 24%)",
      };
    }
  }

  return (
    <>
      <div className="board">
        <Chessboard
          options={{
            ...boardTheme,
            id: "trainer",
            position: fen,
            squareStyles,
            arrows: hint && hintLevel > 1 ? [{ startSquare: hint.from, endSquare: hint.to, color: "#2f9be0" }] : [],
            allowDrawingArrows: false,
            animationDurationInMs: 250,
            canDragPiece: ({ piece }) => canMove && piece.pieceType[0] === game.turn(),
            onPieceDrop: ({ sourceSquare, targetSquare }) =>
              targetSquare ? attempt(sourceSquare, targetSquare) : false,
            onSquareClick: ({ square }) => clickSquare(square),
          }}
        />
        {promotion && (
          <div className="promotion" onClick={() => setPromotion(null)}>
            <div className="promotion-box" onClick={(e) => e.stopPropagation()}>
              <p>Phong cấp thành</p>
              {PROMOTIONS.map((piece) => (
                <button
                  key={piece}
                  aria-label={`Phong ${piece}`}
                  onClick={() => {
                    setPromotion(null);
                    submit({ ...promotion, promotion: piece });
                  }}
                >
                  {pieces[`${game.turn()}${piece.toUpperCase()}`]()}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="controls">
        <p className={`status ${status}`} role="status">
          {MESSAGES[status]}
        </p>
        <button onClick={() => setHintLevel((level) => Math.min(level + 1, 2))} disabled={status !== "playing"}>
          💡 Gợi ý
        </button>
        <button onClick={reset}>↺ Làm lại</button>
        <button onClick={reveal}>👁 Lời giải</button>
      </div>

      {celebrating && (
        <SolvedDialog
          onNext={onNext}
          onTopics={() => {
            setCelebrating(false);
            onTopics();
          }}
          onRetry={reset}
          onClose={() => setCelebrating(false)}
        />
      )}
    </>
  );
}
