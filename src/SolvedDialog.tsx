/** The popup shown after a puzzle is solved. */
import { useEffect, useRef, type CSSProperties } from "react";
import trophyUrl from "./assets/trophy.webp";

const CONFETTI = ["#a9dc6c", "#ffd54a", "#6ec1ff", "#ff7b6e", "#c99bff"];

interface Props {
  /** null on the last puzzle of a topic */
  onNext: (() => void) | null;
  onTopics: () => void;
  onRetry: () => void;
  onClose: () => void;
}

export default function SolvedDialog({ onNext, onTopics, onRetry, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  return (
    <dialog ref={dialog} className="solved-dialog" aria-labelledby="solved-title" onCancel={onClose}>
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
      <div className="trophy-wrap">
        <div className="trophy-aura" aria-hidden="true" />
        <div className="trophy-rays" aria-hidden="true" />
        <img className="trophy" src={trophyUrl} alt="" width={109} height={140} />
      </div>
      <h2 id="solved-title">Chúc mừng!</h2>
      <p>{onNext ? "Bạn đã giải thành công bài này." : "Bạn đã giải xong bài cuối của chủ đề này."}</p>
      <button className="primary" onClick={onNext ?? onTopics}>
        {onNext ? "Bài tiếp theo →" : "Chọn chủ đề khác"}
      </button>
      <div className="secondary">
        <button onClick={onRetry}>↺ Làm lại</button>
        <button onClick={onClose}>Xem bàn cờ</button>
      </div>
    </dialog>
  );
}
