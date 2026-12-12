/** Progress is kept in the browser; nothing is sent anywhere. */
const KEY = "luyen-co:v1";

export interface Progress {
  solved: number[];
  topic: string | null;
}

export function loadProgress(): Progress {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (Array.isArray(saved?.solved)) return { solved: saved.solved, topic: saved.topic ?? null };
  } catch {
    // unreadable storage: start fresh
  }
  return { solved: [], topic: null };
}

export function saveProgress(progress: Progress) {
  try {
    localStorage.setItem(KEY, JSON.stringify(progress));
  } catch {
    // private mode or full storage: keep going without saving
  }
}
