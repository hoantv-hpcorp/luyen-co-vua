import { useEffect, useRef, type MouseEvent, type ReactNode } from "react";

interface Props {
  title: string;
  description: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmDialog({
  title,
  description,
  confirmLabel,
  cancelLabel = "Hủy",
  onConfirm,
  onCancel,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const cancelBtn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    cancelBtn.current?.focus();
    return () => element.close();
  }, []);

  function handleBackdropClick(e: MouseEvent<HTMLDialogElement>) {
    if (e.target === dialog.current) onCancel();
  }

  return (
    <dialog
      ref={dialog}
      className="confirm-dialog"
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-desc"
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      onClick={handleBackdropClick}
    >
      <div className="confirm-dialog-inner">
        <div className="confirm-dialog-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
            <path d="M3 3v5h5" />
            <path d="M12 8v5" />
            <circle cx="12" cy="16.5" r="0.75" fill="currentColor" stroke="none" />
          </svg>
        </div>
        <h2 id="confirm-dialog-title">{title}</h2>
        <div id="confirm-dialog-desc" className="confirm-dialog-desc">
          {description}
        </div>
        <footer className="confirm-dialog-actions">
          <button ref={cancelBtn} type="button" className="confirm-cancel" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button type="button" className="confirm-danger" onClick={onConfirm}>
            {confirmLabel}
          </button>
        </footer>
      </div>
    </dialog>
  );
}
