/** Multi-profile storage kept in the browser; nothing is sent anywhere. */
import { AVATARS, DEFAULT_AVATAR_ID, isAvatarId } from "./avatars";

export const PROFILES_KEY = "luyen-co:profiles:v1";
const LEGACY_KEY = "luyen-co:v1";
const DEFAULT_PROFILE_NAME = "Người chơi 1";

export interface Profile {
  id: string;
  name: string;
  avatarId: string;
  solved: number[];
  topic: string | null;
}

export interface ProfileStore {
  activeId: string;
  profiles: Profile[];
}

function getStorage(storage?: Storage): Storage | null {
  if (storage) return storage;
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch {
    return null;
  }
}

function sanitizeSolved(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  const unique = new Set<number>();
  for (const item of raw) {
    if (typeof item === "number" && Number.isInteger(item)) unique.add(item);
  }
  return [...unique];
}

function sanitizeName(raw: unknown, fallback: string): string {
  if (typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  return trimmed ? trimmed.slice(0, 32) : fallback;
}

function defaultProfile(solved: number[] = [], topic: string | null = null): Profile {
  return {
    id: "default",
    name: DEFAULT_PROFILE_NAME,
    avatarId: DEFAULT_AVATAR_ID,
    solved,
    topic,
  };
}

function generateId(existing: Profile[]): string {
  const used = new Set(existing.map((p) => p.id));
  for (let i = 0; i < 16; i++) {
    const candidate = `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    if (!used.has(candidate)) return candidate;
  }
  return `p_${existing.length + 1}_${Date.now()}`;
}

export function suggestNextAvatar(profiles: Profile[]): string {
  const used = new Set(profiles.map((p) => p.avatarId));
  const unused = AVATARS.find((a) => !used.has(a.id));
  return unused ? unused.id : AVATARS[profiles.length % AVATARS.length].id;
}

export function loadProfiles(storage?: Storage): ProfileStore {
  const store = getStorage(storage);
  if (store) {
    try {
      const saved = JSON.parse(store.getItem(PROFILES_KEY) ?? "null");
      if (Array.isArray(saved?.profiles) && saved.profiles.length > 0) {
        const seen = new Set<string>();
        const profiles: Profile[] = [];
        for (let i = 0; i < saved.profiles.length; i++) {
          const item = saved.profiles[i];
          if (!item || typeof item !== "object") continue;
          const id = typeof item.id === "string" && item.id.trim() && !seen.has(item.id)
            ? item.id
            : `p_${i + 1}`;
          seen.add(id);
          profiles.push({
            id,
            name: sanitizeName(item.name, `Người chơi ${profiles.length + 1}`),
            avatarId: isAvatarId(item.avatarId) ? item.avatarId : DEFAULT_AVATAR_ID,
            solved: sanitizeSolved(item.solved),
            topic: typeof item.topic === "string" ? item.topic : null,
          });
        }
        if (profiles.length > 0) {
          const activeId =
            typeof saved.activeId === "string" && profiles.some((p) => p.id === saved.activeId)
              ? saved.activeId
              : profiles[0].id;
          return { activeId, profiles };
        }
      }
    } catch {
      // unreadable profile store: fall through to legacy migration
    }

    try {
      const legacy = JSON.parse(store.getItem(LEGACY_KEY) ?? "null");
      if (Array.isArray(legacy?.solved)) {
        const migrated = defaultProfile(
          sanitizeSolved(legacy.solved),
          typeof legacy.topic === "string" ? legacy.topic : null,
        );
        return { activeId: migrated.id, profiles: [migrated] };
      }
    } catch {
      // unreadable legacy storage: start fresh
    }
  }

  const initial = defaultProfile();
  return { activeId: initial.id, profiles: [initial] };
}

export function saveProfiles(data: ProfileStore, storage?: Storage): void {
  const store = getStorage(storage);
  if (!store) return;
  try {
    store.setItem(PROFILES_KEY, JSON.stringify(data));
  } catch {
    // private mode or full storage: keep going without saving
  }
}

export function getActiveProfile(store: ProfileStore): Profile {
  return store.profiles.find((p) => p.id === store.activeId) ?? store.profiles[0];
}

export function switchProfile(store: ProfileStore, id: string): ProfileStore {
  if (store.activeId === id || !store.profiles.some((p) => p.id === id)) return store;
  return { ...store, activeId: id };
}

export function createProfile(
  store: ProfileStore,
  input: { name: string; avatarId: string },
): ProfileStore {
  const next: Profile = {
    id: generateId(store.profiles),
    name: sanitizeName(input.name, `Người chơi ${store.profiles.length + 1}`),
    avatarId: isAvatarId(input.avatarId) ? input.avatarId : suggestNextAvatar(store.profiles),
    solved: [],
    topic: null,
  };
  return {
    activeId: next.id,
    profiles: [...store.profiles, next],
  };
}

export function updateProfile(
  store: ProfileStore,
  id: string,
  patch: { name?: string; avatarId?: string },
): ProfileStore {
  return {
    ...store,
    profiles: store.profiles.map((p) => {
      if (p.id !== id) return p;
      return {
        ...p,
        name: patch.name !== undefined ? sanitizeName(patch.name, p.name) : p.name,
        avatarId: patch.avatarId !== undefined && isAvatarId(patch.avatarId) ? patch.avatarId : p.avatarId,
      };
    }),
  };
}

export function deleteProfile(store: ProfileStore, id: string): ProfileStore {
  if (store.profiles.length <= 1) return store;
  const profiles = store.profiles.filter((p) => p.id !== id);
  if (profiles.length === store.profiles.length) return store;
  const activeId = store.activeId === id ? profiles[0].id : store.activeId;
  return { activeId, profiles };
}

export function updateActiveProgress(
  store: ProfileStore,
  progress: { solved: number[]; topic: string | null },
): ProfileStore {
  return {
    ...store,
    profiles: store.profiles.map((p) =>
      p.id === store.activeId ? { ...p, solved: [...progress.solved], topic: progress.topic } : p,
    ),
  };
}

export function resetActiveProgress(store: ProfileStore): ProfileStore {
  return updateActiveProgress(store, { solved: [], topic: null });
}
