import { useEffect, useRef, useState, type FormEvent, type MouseEvent } from "react";
import { AVATARS, avatarById } from "./avatars";
import { suggestNextAvatar, type Profile } from "./profiles";

interface Props {
  profiles: Profile[];
  activeId: string;
  totalPuzzles: number;
  onSelect: (id: string) => void;
  onCreate: (input: { name: string; avatarId: string }) => void;
  onUpdate: (id: string, patch: { name: string; avatarId: string }) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

type Mode = { kind: "list" } | { kind: "create" } | { kind: "edit"; profile: Profile };

export default function ProfileDialog({
  profiles,
  activeId,
  totalPuzzles,
  onSelect,
  onCreate,
  onUpdate,
  onDelete,
  onClose,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<Mode>({ kind: "list" });
  const [name, setName] = useState("");
  const [avatarId, setAvatarId] = useState(() => suggestNextAvatar(profiles));

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  useEffect(() => {
    if (mode.kind !== "list") {
      nameInput.current?.focus();
    }
  }, [mode]);

  function openCreate() {
    setName("");
    setAvatarId(suggestNextAvatar(profiles));
    setMode({ kind: "create" });
  }

  function openEdit(profile: Profile) {
    setName(profile.name);
    setAvatarId(profile.avatarId);
    setMode({ kind: "edit", profile });
  }

  function handleBackdropClick(e: MouseEvent<HTMLDialogElement>) {
    if (e.target === dialog.current) onClose();
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    if (mode.kind === "create") {
      onCreate({ name: trimmed, avatarId });
      onClose();
    } else if (mode.kind === "edit") {
      onUpdate(mode.profile.id, { name: trimmed, avatarId });
      setMode({ kind: "list" });
    }
  }

  function handleDelete(profile: Profile) {
    if (profiles.length <= 1) return;
    if (!window.confirm(`Xóa hồ sơ "${profile.name}" cùng toàn bộ tiến độ của hồ sơ này?`)) return;
    onDelete(profile.id);
    setMode({ kind: "list" });
  }

  const selectedAvatar = avatarById(avatarId);

  return (
    <dialog
      ref={dialog}
      className="profile-dialog"
      aria-labelledby="profile-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        if (mode.kind === "list") onClose();
        else setMode({ kind: "list" });
      }}
      onClick={handleBackdropClick}
    >
      <div className="profile-dialog-inner">
        <header className="profile-dialog-header">
          {mode.kind !== "list" ? (
            <button
              type="button"
              className="icon-btn"
              onClick={() => setMode({ kind: "list" })}
              aria-label="Quay lại danh sách hồ sơ"
            >
              ←
            </button>
          ) : (
            <span className="header-spacer" aria-hidden="true" />
          )}
          <h2 id="profile-dialog-title">
            {mode.kind === "list"
              ? "Chọn hồ sơ"
              : mode.kind === "create"
                ? "Thêm hồ sơ mới"
                : "Chỉnh sửa hồ sơ"}
          </h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Đóng">
            ✕
          </button>
        </header>

        {mode.kind === "list" ? (
          <>
            <div className="profile-grid">
              {profiles.map((profile) => {
                const avatar = avatarById(profile.avatarId);
                const isActive = profile.id === activeId;
                return (
                  <div key={profile.id} className={isActive ? "profile-card active" : "profile-card"}>
                    <button
                      type="button"
                      className="profile-select"
                      onClick={() => {
                        onSelect(profile.id);
                        onClose();
                      }}
                    >
                      <span className="profile-avatar-ring">
                        <img src={avatar.src} alt={avatar.label} width={60} height={60} />
                        {isActive && (
                          <span className="profile-active-check" aria-hidden="true">
                            ✓
                          </span>
                        )}
                      </span>
                      <strong className="profile-card-name">{profile.name}</strong>
                      <small className="profile-card-stats">
                        {profile.solved.length}/{totalPuzzles} bài
                      </small>
                    </button>
                    <button
                      type="button"
                      className="profile-edit-btn"
                      onClick={() => openEdit(profile)}
                      aria-label={`Chỉnh sửa ${profile.name}`}
                      title="Chỉnh sửa hồ sơ"
                    >
                      ✎
                    </button>
                  </div>
                );
              })}
            </div>
            <footer className="profile-dialog-footer">
              <button type="button" className="primary" onClick={openCreate}>
                + Thêm hồ sơ
              </button>
            </footer>
          </>
        ) : (
          <form className="profile-form" onSubmit={handleSubmit}>
            <div className="profile-form-top">
              <img
                className="profile-preview-avatar"
                src={selectedAvatar.src}
                alt={selectedAvatar.label}
                width={76}
                height={76}
              />
              <label className="profile-name-field">
                <span>Tên hồ sơ</span>
                <input
                  ref={nameInput}
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nhập tên người chơi..."
                  maxLength={32}
                  required
                />
              </label>
            </div>

            <div className="avatar-picker-section">
              <span className="avatar-picker-label">Chọn ảnh đại diện</span>
              <div className="avatar-picker-grid" role="radiogroup" aria-label="Chọn ảnh đại diện">
                {AVATARS.map((avatar) => {
                  const selected = avatar.id === avatarId;
                  return (
                    <button
                      key={avatar.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      aria-label={avatar.label}
                      title={avatar.label}
                      className={selected ? "avatar-option selected" : "avatar-option"}
                      onClick={() => setAvatarId(avatar.id)}
                    >
                      <img src={avatar.src} alt="" width={52} height={52} loading="lazy" />
                    </button>
                  );
                })}
              </div>
            </div>

            <footer className="profile-dialog-footer profile-form-actions">
              {mode.kind === "edit" && profiles.length > 1 && (
                <button
                  type="button"
                  className="danger"
                  onClick={() => handleDelete(mode.profile)}
                >
                  Xóa hồ sơ
                </button>
              )}
              <div className="profile-form-right">
                <button type="button" onClick={() => setMode({ kind: "list" })}>
                  Hủy
                </button>
                <button type="submit" className="primary" disabled={!name.trim()}>
                  {mode.kind === "create" ? "Tạo hồ sơ" : "Lưu thay đổi"}
                </button>
              </div>
            </footer>
          </form>
        )}
      </div>
    </dialog>
  );
}
