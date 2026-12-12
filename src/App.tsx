import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { Chessboard } from "react-chessboard";
import { avatarById } from "./avatars";
import { boardTheme } from "./boardTheme";
import ConfirmDialog from "./ConfirmDialog";
import { puzzles, puzzlesOf, topics } from "./data";
import PlayBot from "./PlayBot";
import ProfileDialog from "./ProfileDialog";
import {
  createProfile,
  deleteProfile,
  getActiveProfile,
  loadProfiles,
  resetActiveProgress,
  saveProfiles,
  switchProfile,
  updateActiveProgress,
  updateProfile,
  type Profile,
} from "./profiles";
import Roadmap from "./Roadmap";
import Trainer from "./Trainer";

/** Index of the first puzzle still to solve (equals the length when all are done). */
function frontier(topicId: string, solved: Set<number>) {
  const list = puzzlesOf(topicId);
  const index = list.findIndex((p) => !solved.has(p.id));
  return index === -1 ? list.length : index;
}

function resumeAt(topicId: string, solved: Set<number>) {
  const list = puzzlesOf(topicId);
  return list[Math.min(frontier(topicId, solved), list.length - 1)].id;
}

const SIDEBAR_WIDTH_KEY = "luyen-co:sidebar-width";
const DEFAULT_SIDEBAR_WIDTH = 220;
const MIN_SIDEBAR_WIDTH = 150;
const MAX_SIDEBAR_WIDTH = 420;
const SIDEBAR_KEYBOARD_STEP = 16;

function clampSidebarWidth(width: number) {
  const viewportLimit = typeof window === "undefined" ? MAX_SIDEBAR_WIDTH : window.innerWidth - 700;
  const max = Math.max(MIN_SIDEBAR_WIDTH, Math.min(MAX_SIDEBAR_WIDTH, viewportLimit));
  return Math.round(Math.min(max, Math.max(MIN_SIDEBAR_WIDTH, width)));
}

function loadSidebarWidth() {
  try {
    const saved = Number(localStorage.getItem(SIDEBAR_WIDTH_KEY));
    if (Number.isFinite(saved) && saved > 0) return clampSidebarWidth(saved);
  } catch {
    // unreadable storage: use default width
  }
  return DEFAULT_SIDEBAR_WIDTH;
}

function validTopicId(topicId: string | null) {
  return topics.find((t) => t.id === topicId)?.id ?? null;
}

function GraduationCapIcon() {
  return (
    <svg
      className="cap-icon"
      viewBox="0 0 24 24"
      width="20"
      height="20"
      aria-hidden="true"
    >
      <path d="M12 3 2 8.5 12 14l10-5.5L12 3Z" fill="#dfe7ef" />
      <path d="M5.5 11.2V16c0 1.6 3 3 6.5 3s6.5-1.4 6.5-3v-4.8L12 14.8l-6.5-3.6Z" fill="#b4c4d4" />
      <path d="M20 9.6v5.2" stroke="#ffd54a" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="20" cy="15.8" r="1.4" fill="#ffd54a" />
    </svg>
  );
}

type AppMode = "learn" | "play";

export default function App() {
  const [mode, setMode] = useState<AppMode>("learn");
  const [profileStore, setProfileStore] = useState(loadProfiles);
  const activeProfile = getActiveProfile(profileStore);
  const activeAvatar = avatarById(activeProfile.avatarId);
  const solved = useMemo(() => new Set(activeProfile.solved), [activeProfile.solved]);
  const topicId = validTopicId(activeProfile.topic);

  const [puzzleId, setPuzzleId] = useState(() => (topicId ? resumeAt(topicId, solved) : 0));
  const [choosing, setChoosing] = useState(!topicId);
  const [profileDialogOpen, setProfileDialogOpen] = useState(false);
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(loadSidebarWidth);
  const [resizing, setResizing] = useState(false);
  const dragRef = useRef<{ startX: number; startWidth: number } | null>(null);

  useEffect(() => saveProfiles(profileStore), [profileStore]);
  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_WIDTH_KEY, String(sidebarWidth));
    } catch {
      // private mode or full storage: keep going without saving
    }
  }, [sidebarWidth]);

  function startResize(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const currentWidth = e.currentTarget.parentElement?.getBoundingClientRect().width ?? sidebarWidth;
    dragRef.current = { startX: e.clientX, startWidth: currentWidth };
    setResizing(true);
  }

  function moveResize(e: PointerEvent<HTMLDivElement>) {
    if (!dragRef.current) return;
    const nextWidth = dragRef.current.startWidth + (e.clientX - dragRef.current.startX);
    setSidebarWidth(clampSidebarWidth(nextWidth));
  }

  function endResize(e: PointerEvent<HTMLDivElement>) {
    if (!dragRef.current) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragRef.current = null;
    setResizing(false);
  }

  function onResizerKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const step = e.shiftKey ? SIDEBAR_KEYBOARD_STEP * 2 : SIDEBAR_KEYBOARD_STEP;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      setSidebarWidth((w) => clampSidebarWidth(w - step));
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      setSidebarWidth((w) => clampSidebarWidth(w + step));
    } else if (e.key === "Home") {
      e.preventDefault();
      setSidebarWidth(MIN_SIDEBAR_WIDTH);
    } else if (e.key === "End") {
      e.preventDefault();
      setSidebarWidth(clampSidebarWidth(MAX_SIDEBAR_WIDTH));
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setSidebarWidth(DEFAULT_SIDEBAR_WIDTH);
    }
  }

  const topic = topics.find((t) => t.id === topicId);
  const list = topic ? puzzlesOf(topic.id) : [];
  const index = list.findIndex((p) => p.id === puzzleId);
  const puzzle = list[index];
  const doneIn = (id: string) => puzzlesOf(id).filter((p) => solved.has(p.id)).length;
  // the next puzzle opens only once this one has been solved
  const nextId = puzzle && solved.has(puzzle.id) ? list[index + 1]?.id : undefined;

  function syncViewToProfile(profile: Profile) {
    const nextTopic = validTopicId(profile.topic);
    const nextSolved = new Set(profile.solved);
    setPuzzleId(nextTopic ? resumeAt(nextTopic, nextSolved) : 0);
    setChoosing(!nextTopic);
  }

  function openTopic(id: string) {
    setMode("learn");
    setProfileStore((old) =>
      updateActiveProgress(old, { solved: getActiveProfile(old).solved, topic: id }),
    );
    setPuzzleId(resumeAt(id, solved));
    setChoosing(false);
  }

  function markSolved(id: number) {
    setProfileStore((old) => {
      const current = getActiveProfile(old);
      if (current.solved.includes(id)) return old;
      return updateActiveProgress(old, {
        solved: [...current.solved, id],
        topic: current.topic,
      });
    });
  }

  function handleSelectProfile(id: string) {
    const nextStore = switchProfile(profileStore, id);
    if (nextStore === profileStore) return;
    setProfileStore(nextStore);
    syncViewToProfile(getActiveProfile(nextStore));
  }

  function handleCreateProfile(input: { name: string; avatarId: string }) {
    const nextStore = createProfile(profileStore, input);
    setProfileStore(nextStore);
    syncViewToProfile(getActiveProfile(nextStore));
  }

  function handleUpdateProfile(id: string, patch: { name: string; avatarId: string }) {
    setProfileStore((old) => updateProfile(old, id, patch));
  }

  function handleDeleteProfile(id: string) {
    const nextStore = deleteProfile(profileStore, id);
    if (nextStore === profileStore) return;
    setProfileStore(nextStore);
    if (nextStore.activeId !== profileStore.activeId) {
      syncViewToProfile(getActiveProfile(nextStore));
    }
  }

  function confirmResetProgress() {
    setProfileStore((old) => resetActiveProgress(old));
    setPuzzleId(0);
    setChoosing(true);
    setResetDialogOpen(false);
  }

  return (
    <div
      className={resizing ? "app resizing" : "app"}
      style={{ "--sidebar-width": `${sidebarWidth}px` } as CSSProperties}
    >
      <nav className="sidebar">
        <div className="brand">
          <span>♞</span> Luyện Cờ
        </div>
        <button
          className="profile-switcher"
          onClick={() => setProfileDialogOpen(true)}
          title="Chuyển hoặc quản lý hồ sơ"
        >
          <img
            className="profile-switcher-avatar"
            src={activeAvatar.src}
            alt={activeAvatar.label}
            width={36}
            height={36}
          />
          <span className="profile-switcher-meta">
            <strong className="profile-switcher-name">{activeProfile.name}</strong>
            <small>
              {activeProfile.solved.length}/{puzzles.length} bài
            </small>
          </span>
          <span className="profile-switcher-chevron" aria-hidden="true">
            ▾
          </span>
        </button>
        <div className="mode-nav" role="tablist" aria-label="Chế độ chơi">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "learn"}
            className={mode === "learn" ? "mode-btn active" : "mode-btn"}
            onClick={() => setMode("learn")}
          >
            <span className="mode-label">
              <GraduationCapIcon />
              <span>Luyện tập</span>
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "play"}
            className={mode === "play" ? "mode-btn active" : "mode-btn"}
            onClick={() => setMode("play")}
          >
            <span>🤖 Chơi với máy</span>
          </button>
        </div>
        {mode === "learn" && (
          <div className="sidebar-topics">
            <span className="sidebar-section-label">Chủ đề bài tập</span>
            {topics.map((t) => (
              <button
                key={t.id}
                className={t.id === topicId && !choosing ? "active" : ""}
                onClick={() => openTopic(t.id)}
              >
                <span>{t.title}</span>
                <small>
                  {doneIn(t.id)}/{t.count}
                </small>
              </button>
            ))}
          </div>
        )}
        <button type="button" className="reset-all" onClick={() => setResetDialogOpen(true)}>
          <svg
            className="reset-all-icon"
            viewBox="0 0 24 24"
            width="16"
            height="16"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
            <path d="M3 3v5h5" />
          </svg>
          <span>Xóa tiến độ</span>
        </button>
        <div
          className="sidebar-resizer"
          role="separator"
          aria-orientation="vertical"
          aria-label="Điều chỉnh độ rộng thanh bên"
          aria-valuemin={MIN_SIDEBAR_WIDTH}
          aria-valuemax={MAX_SIDEBAR_WIDTH}
          aria-valuenow={sidebarWidth}
          tabIndex={0}
          title="Kéo để chỉnh độ rộng (nhấp đúp để đặt lại)"
          onPointerDown={startResize}
          onPointerMove={moveResize}
          onPointerUp={endResize}
          onPointerCancel={endResize}
          onDoubleClick={() => setSidebarWidth(DEFAULT_SIDEBAR_WIDTH)}
          onKeyDown={onResizerKeyDown}
        />
      </nav>

      {mode === "play" ? (
        <PlayBot />
      ) : (
        <>
          <main>
            {topic && puzzle ? (
              <>
                <header>
                  <h1>
                    {topic.title} · Bài {index + 1}/{list.length}
                  </h1>
                  <p>{topic.goal}</p>
                </header>
                <Trainer
                  key={`${activeProfile.id}:${puzzle.id}`}
                  puzzle={puzzle}
                  topic={topic}
                  onSolved={() => markSolved(puzzle.id)}
                  onNext={list[index + 1] ? () => setPuzzleId(list[index + 1].id) : null}
                  onTopics={() => setChoosing(true)}
                />
              </>
            ) : (
              <>
                <header>
                  <h1>Chọn một chủ đề để bắt đầu</h1>
                </header>
                <div className="board">
                  <Chessboard options={{ ...boardTheme, id: "idle", allowDragging: false }} />
                </div>
              </>
            )}
          </main>

          <aside className="panel">
            <h2 className="panel-title-with-icon">
              <GraduationCapIcon />
              <span>Luyện tập</span>
            </h2>
            {topic && puzzle && !choosing ? (
              <>
                <div className="coach">
                  <span className="avatar">♞</span>
                  <p>{puzzle.hint}</p>
                </div>
                <Roadmap
                  key={`${activeProfile.id}:${topic.id}`}
                  puzzles={list}
                  solved={solved}
                  currentId={puzzle.id}
                  unlocked={frontier(topic.id, solved)}
                  onSelect={setPuzzleId}
                />
                <footer>
                  <h3>{doneIn(topic.id) === list.length ? `${topic.title}: hoàn thành! 🏆` : topic.title}</h3>
                  <div className="actions">
                    <button className="list" onClick={() => setChoosing(true)} aria-label="Danh sách chủ đề">
                      ☰
                    </button>
                    <button className="primary" disabled={!nextId} onClick={() => setPuzzleId(nextId!)}>
                      Bài tiếp theo
                    </button>
                  </div>
                </footer>
              </>
            ) : (
              <div className="topics">
                {topics.map((t) => (
                  <button key={t.id} onClick={() => openTopic(t.id)}>
                    <strong>{t.title}</strong>
                    <span>{t.goal}</span>
                    <progress value={doneIn(t.id)} max={t.count} />
                    <small>
                      Đã giải {doneIn(t.id)}/{t.count}
                    </small>
                  </button>
                ))}
              </div>
            )}
          </aside>
        </>
      )}

      {profileDialogOpen && (
        <ProfileDialog
          profiles={profileStore.profiles}
          activeId={profileStore.activeId}
          totalPuzzles={puzzles.length}
          onSelect={handleSelectProfile}
          onCreate={handleCreateProfile}
          onUpdate={handleUpdateProfile}
          onDelete={handleDeleteProfile}
          onClose={() => setProfileDialogOpen(false)}
        />
      )}

      {resetDialogOpen && (
        <ConfirmDialog
          title="Xóa toàn bộ tiến độ?"
          description={
            <>
              <div className="confirm-profile-pill">
                <img src={activeAvatar.src} alt="" width={28} height={28} />
                <strong>{activeProfile.name}</strong>
                <span>
                  {activeProfile.solved.length}/{puzzles.length} bài
                </span>
              </div>
              <p>Tất cả các bài đã giải của hồ sơ này sẽ được đặt lại từ đầu. Hành động này không thể hoàn tác.</p>
            </>
          }
          confirmLabel="Xóa tiến độ"
          onConfirm={confirmResetProgress}
          onCancel={() => setResetDialogOpen(false)}
        />
      )}
    </div>
  );
}
