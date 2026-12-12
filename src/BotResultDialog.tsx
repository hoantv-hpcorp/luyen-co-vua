/** Popup shown when a game against the computer ends (win, loss, or draw). */
import { useEffect, useRef, type CSSProperties } from "react";
import trophyUrl from "./assets/trophy.webp";

const CONFETTI = ["#a9dc6c", "#ffd54a", "#6ec1ff", "#ff7b6e", "#c99bff"];

export type GameOutcome = "win" | "loss" | "draw";

interface Props {
  outcome: GameOutcome;
  reason: string;
  onNewGame: () => void;
  onUndo?: () => void;
  onClose: () => void;
}

const TITLES: Record<GameOutcome, string> = {
  win: "Bạn đã thắng!",
  loss: "Máy đã thắng",
  draw: "Ván cờ hòa!",
};

export default function BotResultDialog({ outcome, reason, onNewGame, onUndo, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      className={`solved-dialog bot-result-dialog outcome-${outcome}`}
      aria-labelledby="bot-result-title"
      onCancel={onClose}
    >
      {outcome === "win" && (
        <div className="confetti" aria-hidden="true">
          {Array.from({ length: 24 }, (_, i) => (
            <i
              key={i}
              style={
                {
                  left: `${(i * 37) % 100}%`,
                  background: CONFETTI[i % CONFETTI.length],
                  animationDelay: `${(i % 8) * 0.08}s`,
                } as CSSProperties
              }
            />
          ))}
        </div>
      )}

      {outcome === "win" ? (
        <div className="trophy-wrap">
          <div className="trophy-aura" aria-hidden="true" />
          <div className="trophy-rays" aria-hidden="true" />
          <img className="trophy" src={trophyUrl} alt="" width={109} height={140} />
        </div>
      ) : (
        <div className="bot-result-badge" aria-hidden="true">
          {outcome === "draw" ? "🤝" : "🤖"}
        </div>
      )}

      <h2 id="bot-result-title">{TITLES[outcome]}</h2>
      <p>{reason}</p>

      <button className="primary" onClick={onNewGame}>
        Chơi ván mới
      </button>
      <div className="secondary">
        {onUndo && <button onClick={onUndo}>↩ Đi lại</button>}
        <button onClick={onClose}>Xem bàn cờ</button>
      </div>
    </dialog>
  );
}
