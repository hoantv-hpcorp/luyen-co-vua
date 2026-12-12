/** Play against the built-in 3-level chess bot. Renders both <main> and the right <aside className="panel">. */
import { Chess, type Color, type Move, type PieceSymbol, type Square } from "chess.js";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Chessboard } from "react-chessboard";
import { avatarById } from "./avatars";
import { boardTheme } from "./boardTheme";
import { DIFFICULTIES, materialBalance, pickBotMove, suggestMove, type Difficulty } from "./bot";
import BotResultDialog, { type GameOutcome } from "./BotResultDialog";
import { pieces } from "./pieces";
import { playCorrect, playHop, playWrong } from "./sounds";

type ColorChoice = "w" | "b" | "random";

interface PendingPromotion {
  from: string;
  to: string;
}

const PROMOTIONS = ["q", "r", "b", "n"] as const;
const LAST_MOVE_HIGHLIGHT = "rgba(255, 235, 60, 0.5)";
const CAPTURED_SYMBOLS: Record<Color, Record<PieceSymbol, string>> = {
  // Pieces captured BY White (black pieces)
  w: { q: "♛", r: "♜", b: "♝", n: "♞", p: "♟", k: "♚" },
  // Pieces captured BY Black (white pieces)
  b: { q: "♕", r: "♖", b: "♗", n: "♘", p: "♙", k: "♔" },
};

function resolveColor(choice: ColorChoice): Color {
  if (choice === "random") return Math.random() < 0.5 ? "w" : "b";
  return choice;
}

function findKingSquare(game: Chess, color: Color): Square | null {
  const board = game.board();
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const cell = board[row][col];
      if (cell && cell.type === "k" && cell.color === color) {
        return cell.square;
      }
    }
  }
  return null;
}

function describeGameEnd(
  game: Chess,
  playerColor: Color,
  resigned: boolean,
): { outcome: GameOutcome; reason: string } | null {
  if (resigned) {
    return { outcome: "loss", reason: "Bạn đã đầu hàng. Thử lại ván mới nhé!" };
  }
  if (!game.isGameOver()) return null;

  if (game.isCheckmate()) {
    const winner: Color = game.turn() === "w" ? "b" : "w";
    if (winner === playerColor) {
      return { outcome: "win", reason: "Chiếu hết! Bạn đã đánh bại máy." };
    }
    return { outcome: "loss", reason: "Bạn đã bị chiếu hết. Cố gắng ở ván sau nhé!" };
  }
  if (game.isStalemate()) {
    return { outcome: "draw", reason: "Hòa cờ do hết nước đi hợp lệ (Pat)." };
  }
  if (game.isThreefoldRepetition()) {
    return { outcome: "draw", reason: "Hòa cờ do lặp lại thế cờ 3 lần." };
  }
  if (game.isInsufficientMaterial()) {
    return { outcome: "draw", reason: "Hòa cờ do không đủ quân để chiếu hết." };
  }
  return { outcome: "draw", reason: "Ván cờ kết thúc hòa." };
}

export default function PlayBot() {
  const [difficulty, setDifficulty] = useState<Difficulty>("easy");
  const [colorChoice, setColorChoice] = useState<ColorChoice>("w");
  const [playerColor, setPlayerColor] = useState<Color>("w");
  const [moves, setMoves] = useState<string[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [promotion, setPromotion] = useState<PendingPromotion | null>(null);
  const [hintLevel, setHintLevel] = useState(0);
  const [thinking, setThinking] = useState(false);
  const [resigned, setResigned] = useState(false);
  const [resultDialogOpen, setResultDialogOpen] = useState(false);

  const botTimerRef = useRef<number | null>(null);
  const dialogTimerRef = useRef<number | null>(null);
  const moveListRef = useRef<HTMLDivElement | null>(null);

  const botAvatar = avatarById("robot");
  const difficultyInfo = DIFFICULTIES.find((d) => d.id === difficulty) ?? DIFFICULTIES[0];

  const { game, history, fen, balance } = useMemo(() => {
    const g = new Chess();
    for (const san of moves) {
      g.move(san);
    }
    return {
      game: g,
      history: g.history({ verbose: true }) as Move[],
      fen: g.fen(),
      balance: materialBalance(g),
    };
  }, [moves]);

  const gameEnd = useMemo(() => describeGameEnd(game, playerColor, resigned), [game, playerColor, resigned]);
  const isPlayerTurn = !gameEnd && game.turn() === playerColor;
  const canMove = isPlayerTurn && !thinking && !promotion;
  const lastMove = history[history.length - 1] ?? null;

  const canUndo = useMemo(() => {
    if (moves.length === 0) return false;
    if (thinking) return true;
    // If playing Black and only White's opening move has been played, nothing to undo
    if (playerColor === "b" && moves.length === 1) return false;
    return true;
  }, [moves.length, thinking, playerColor]);

  // Compute hint only when requested
  const hint = useMemo(() => {
    if (hintLevel === 0 || !isPlayerTurn || thinking) return null;
    return suggestMove(fen);
  }, [hintLevel, isPlayerTurn, thinking, fen]);

  function clearTimers() {
    if (botTimerRef.current !== null) {
      window.clearTimeout(botTimerRef.current);
      botTimerRef.current = null;
    }
    if (dialogTimerRef.current !== null) {
      window.clearTimeout(dialogTimerRef.current);
      dialogTimerRef.current = null;
    }
  }

  useEffect(() => clearTimers, []);

  // Auto-scroll move history to latest move
  useEffect(() => {
    if (moveListRef.current) {
      moveListRef.current.scrollTop = moveListRef.current.scrollHeight;
    }
  }, [moves.length]);

  // Trigger bot move whenever it's the bot's turn
  useEffect(() => {
    if (gameEnd || game.turn() === playerColor) {
      setThinking(false);
      return;
    }

    setThinking(true);
    const delay = difficulty === "hard" ? 450 : 550;
    const timer = window.setTimeout(() => {
      botTimerRef.current = null;
      const botMove = pickBotMove(fen, difficulty);
      setThinking(false);
      if (!botMove) return;

      const afterBot = new Chess(fen);
      afterBot.move(botMove);
      setMoves((prev) => [...prev, botMove.san]);
      setHintLevel(0);

      if (afterBot.isCheckmate()) {
        playWrong();
      } else {
        playHop();
      }
    }, delay);

    botTimerRef.current = timer;
    return () => {
      window.clearTimeout(timer);
      if (botTimerRef.current === timer) botTimerRef.current = null;
    };
  }, [fen, playerColor, difficulty, game, gameEnd]);

  // Open result dialog shortly after the game ends
  useEffect(() => {
    if (!gameEnd) {
      setResultDialogOpen(false);
      return;
    }
    const delay = resigned ? 0 : 600;
    const timer = window.setTimeout(() => {
      dialogTimerRef.current = null;
      setResultDialogOpen(true);
    }, delay);
    dialogTimerRef.current = timer;
    return () => {
      window.clearTimeout(timer);
      if (dialogTimerRef.current === timer) dialogTimerRef.current = null;
    };
  }, [gameEnd, resigned]);

  function startNewGame(nextColorChoice: ColorChoice = colorChoice) {
    clearTimers();
    setPlayerColor(resolveColor(nextColorChoice));
    setMoves([]);
    setSelected(null);
    setPromotion(null);
    setHintLevel(0);
    setThinking(false);
    setResigned(false);
    setResultDialogOpen(false);
  }

  function handleColorChange(choice: ColorChoice) {
    setColorChoice(choice);
    startNewGame(choice);
  }

  function commitMove(from: string, to: string, promo?: "q" | "r" | "b" | "n"): boolean {
    const next = new Chess(fen);
    try {
      const played = next.move({ from, to, promotion: promo });
      if (!played) return false;
      setMoves((prev) => [...prev, played.san]);
      setSelected(null);
      setHintLevel(0);

      if (next.isCheckmate()) {
        playCorrect();
      } else {
        playHop();
      }
      return true;
    } catch {
      return false;
    }
  }

  function attempt(from: string, to: string): boolean {
    if (!canMove) return false;
    const legal = game.moves({ square: from as Square, verbose: true }).filter((m) => m.to === to);
    if (!legal.length) return false;
    if (legal[0].promotion) {
      setPromotion({ from, to });
      setSelected(null);
      return false;
    }
    return commitMove(from, to);
  }

  function clickSquare(square: string) {
    if (!canMove) return;
    if (selected && attempt(selected, square)) return;
    const piece = game.get(square as Square);
    setSelected(piece?.color === playerColor && square !== selected ? square : null);
  }

  function handleUndo() {
    if (!canUndo) return;
    clearTimers();
    setSelected(null);
    setPromotion(null);
    setHintLevel(0);
    setResigned(false);
    setResultDialogOpen(false);

    if (thinking) {
      setThinking(false);
      setMoves((prev) => prev.slice(0, -1));
      return;
    }

    // If it's currently player's turn (or bot just finished the game), undo both bot's and player's last moves.
    // Otherwise (e.g., player just ended the game on their move), undo 1 move.
    const stepsToUndo = game.turn() === playerColor ? 2 : 1;
    setMoves((prev) => prev.slice(0, Math.max(0, prev.length - stepsToUndo)));
  }

  function handleResign() {
    if (gameEnd || moves.length === 0) return;
    clearTimers();
    setThinking(false);
    setSelected(null);
    setPromotion(null);
    setResigned(true);
    playWrong();
  }

  // Build square highlight styles
  const squareStyles: Record<string, CSSProperties> = {};
  const paint = (square: string, color: string) => {
    squareStyles[square] = { ...squareStyles[square], backgroundColor: color };
  };

  if (lastMove) {
    paint(lastMove.from, LAST_MOVE_HIGHLIGHT);
    paint(lastMove.to, LAST_MOVE_HIGHLIGHT);
  }

  if (game.inCheck()) {
    const kingSquare = findKingSquare(game, game.turn());
    if (kingSquare) {
      squareStyles[kingSquare] = {
        ...squareStyles[kingSquare],
        backgroundImage: "radial-gradient(circle, rgba(235, 64, 52, 0.85) 0%, rgba(235, 64, 52, 0.35) 65%, transparent 80%)",
      };
    }
  }

  if (hint) {
    paint(hint.from, "rgba(60, 170, 255, 0.7)");
  }

  if (selected) {
    paint(selected, "rgba(255, 235, 60, 0.65)");
    for (const move of game.moves({ square: selected as Square, verbose: true })) {
      squareStyles[move.to] = {
        ...squareStyles[move.to],
        backgroundImage: move.captured
          ? "radial-gradient(circle, transparent 58%, rgba(0,0,0,0.22) 60%)"
          : "radial-gradient(circle, rgba(0,0,0,0.22) 22%, transparent 24%)",
      };
    }
  }

  // Pair moves for the history table
  const movePairs: { number: number; white: string; black?: string }[] = [];
  for (let i = 0; i < moves.length; i += 2) {
    movePairs.push({
      number: Math.floor(i / 2) + 1,
      white: moves[i],
      black: moves[i + 1],
    });
  }

  // Status text & tone
  let statusText = "Đến lượt bạn";
  let statusClass = "playing";
  if (gameEnd) {
    statusText = gameEnd.reason;
    statusClass = gameEnd.outcome === "win" ? "solved" : gameEnd.outcome === "loss" ? "wrong" : "draw";
  } else if (thinking) {
    statusText = "Máy đang suy nghĩ…";
    statusClass = "waiting";
  } else if (game.inCheck()) {
    statusText = "Chiếu! Hãy bảo vệ Vua của bạn";
    statusClass = "wrong";
  }

  // Bot speech bubble
  let botMessage = `Chào bạn! Mình đang chơi ở mức ${difficultyInfo.label}. Chúc bạn có ván cờ vui nhé!`;
  if (gameEnd) {
    if (gameEnd.outcome === "win") botMessage = "Bạn chơi hay quá! Mình chịu thua rồi 🏆";
    else if (gameEnd.outcome === "draw") botMessage = "Một ván hòa cân tài cân sức! Làm ván nữa nhé?";
    else botMessage = "Đừng nản nhé! Bạn có thể bấm «Đi lại» hoặc chơi ván mới.";
  } else if (thinking) {
    botMessage = "Để mình tính nước tiếp theo nhé…";
  } else if (game.inCheck()) {
    botMessage = "Chiếu rồi! Chú ý bảo vệ Vua nhé.";
  } else if (hint) {
    botMessage =
      hintLevel === 1
        ? `Gợi ý: thử xem quân ở ô ${hint.from.toUpperCase()}. Bấm «Gợi ý» lần nữa để xem mũi tên.`
        : `Gợi ý nước đi: ${hint.from.toUpperCase()} → ${hint.to.toUpperCase()} (${hint.san}).`;
  } else if (moves.length > 0 && lastMove) {
    botMessage = `Mình vừa đi ${lastMove.san}. Đến lượt bạn đấy!`;
  }

  const botColor: Color = playerColor === "w" ? "b" : "w";
  const playerAdvantage = playerColor === "w" ? balance.whiteAdvantage : -balance.whiteAdvantage;

  return (
    <>
      <main>
        <header>
          <h1>
            Chơi với máy · Mức {difficultyInfo.label}
          </h1>
          <p>
            Bạn cầm quân {playerColor === "w" ? "Trắng (đi trước)" : "Đen (đi sau)"} · {difficultyInfo.tagline}
          </p>
        </header>

        <div className="board">
          <Chessboard
            options={{
              ...boardTheme,
              id: "play-bot",
              position: fen,
              boardOrientation: playerColor === "w" ? "white" : "black",
              squareStyles,
              arrows: hint && hintLevel > 1 ? [{ startSquare: hint.from, endSquare: hint.to, color: "#2f9be0" }] : [],
              allowDrawingArrows: false,
              animationDurationInMs: 250,
              canDragPiece: ({ piece }) => canMove && piece.pieceType[0] === playerColor,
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
                      const target = promotion;
                      setPromotion(null);
                      commitMove(target.from, target.to, piece);
                    }}
                  >
                    {pieces[`${playerColor}${piece.toUpperCase()}`]()}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="controls">
          <p className={`status ${statusClass}`} role="status">
            {statusText}
          </p>
          <button
            onClick={() => setHintLevel((level) => Math.min(level + 1, 2))}
            disabled={!isPlayerTurn || thinking}
          >
            💡 Gợi ý
          </button>
          <button onClick={handleUndo} disabled={!canUndo}>
            ↩ Đi lại
          </button>
          <button onClick={() => startNewGame()}>↺ Ván mới</button>
        </div>

        {resultDialogOpen && gameEnd && (
          <BotResultDialog
            outcome={gameEnd.outcome}
            reason={gameEnd.reason}
            onNewGame={() => startNewGame()}
            onUndo={canUndo ? handleUndo : undefined}
            onClose={() => setResultDialogOpen(false)}
          />
        )}
      </main>

      <aside className="panel bot-panel">
        <h2>🤖 Chơi với máy</h2>

        <div className="coach">
          <img className="avatar bot-avatar-img" src={botAvatar.src} alt={botAvatar.label} width={52} height={52} />
          <p>{botMessage}</p>
        </div>

        <div className="bot-panel-body">
          <section className="bot-section">
            <span className="bot-section-label">Độ khó của máy</span>
            <div className="bot-difficulty-grid" role="radiogroup" aria-label="Độ khó">
              {DIFFICULTIES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={difficulty === item.id}
                  className={difficulty === item.id ? "bot-pill active" : "bot-pill"}
                  onClick={() => setDifficulty(item.id)}
                  title={item.tagline}
                >
                  <strong>{item.label}</strong>
                </button>
              ))}
            </div>
          </section>

          <section className="bot-section">
            <span className="bot-section-label">Bạn cầm quân</span>
            <div className="bot-color-grid" role="radiogroup" aria-label="Chọn màu quân">
              <button
                type="button"
                role="radio"
                aria-checked={colorChoice === "w"}
                className={colorChoice === "w" ? "bot-pill active" : "bot-pill"}
                onClick={() => handleColorChange("w")}
              >
                ♔ Trắng
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={colorChoice === "b"}
                className={colorChoice === "b" ? "bot-pill active" : "bot-pill"}
                onClick={() => handleColorChange("b")}
              >
                ♚ Đen
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={colorChoice === "random"}
                className={colorChoice === "random" ? "bot-pill active" : "bot-pill"}
                onClick={() => handleColorChange("random")}
              >
                🎲 Ngẫu nhiên
              </button>
            </div>
          </section>

          <section className="bot-section bot-captures">
            <div className="capture-row">
              <span className="capture-who">Máy ăn:</span>
              <span className="capture-pieces">
                {balance.capturedBy[botColor].length > 0
                  ? balance.capturedBy[botColor].map((p, i) => (
                      <span key={i}>{CAPTURED_SYMBOLS[botColor][p]}</span>
                    ))
                  : <span className="capture-empty">—</span>}
              </span>
              {playerAdvantage < 0 && <span className="capture-score">+{Math.abs(playerAdvantage)}</span>}
            </div>
            <div className="capture-row">
              <span className="capture-who">Bạn ăn:</span>
              <span className="capture-pieces">
                {balance.capturedBy[playerColor].length > 0
                  ? balance.capturedBy[playerColor].map((p, i) => (
                      <span key={i}>{CAPTURED_SYMBOLS[playerColor][p]}</span>
                    ))
                  : <span className="capture-empty">—</span>}
              </span>
              {playerAdvantage > 0 && <span className="capture-score positive">+{playerAdvantage}</span>}
            </div>
          </section>

          <section className="bot-section bot-moves-section">
            <span className="bot-section-label">Lịch sử nước đi ({moves.length})</span>
            <div className="move-list" ref={moveListRef}>
              {movePairs.length === 0 ? (
                <p className="move-list-empty">Chưa có nước đi nào.</p>
              ) : (
                movePairs.map((pair) => (
                  <div className="move-row" key={pair.number}>
                    <span className="move-num">{pair.number}.</span>
                    <span className="move-san">{pair.white}</span>
                    <span className="move-san">{pair.black ?? ""}</span>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>

        <footer>
          <div className="actions">
            {!gameEnd && moves.length > 0 && (
              <button className="bot-resign" onClick={handleResign}>
                🏳 Đầu hàng
              </button>
            )}
            <button className="primary" onClick={() => startNewGame()}>
              Ván mới
            </button>
          </div>
        </footer>
      </aside>
    </>
  );
}
