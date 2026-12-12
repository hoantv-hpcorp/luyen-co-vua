import { describe, expect, it } from "vitest";
import { AVATARS, DEFAULT_AVATAR_ID } from "./avatars";
import {
  PROFILES_KEY,
  createProfile,
  deleteProfile,
  getActiveProfile,
  loadProfiles,
  resetActiveProgress,
  saveProfiles,
  switchProfile,
  updateActiveProgress,
  updateProfile,
} from "./profiles";

function memoryStorage(initial: Record<string, string> = {}): Storage {
  const map = new Map(Object.entries(initial));
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (key) => map.get(key) ?? null,
    key: (index) => [...map.keys()][index] ?? null,
    removeItem: (key) => {
      map.delete(key);
    },
    setItem: (key, value) => {
      map.set(key, value);
    },
  };
}

describe("profiles", () => {
  it("loads all 24 avatars", () => {
    expect(AVATARS).toHaveLength(24);
  });

  it("creates a default profile when storage is empty", () => {
    const store = loadProfiles(memoryStorage());
    expect(store.profiles).toHaveLength(1);
    expect(getActiveProfile(store)).toMatchObject({
      id: "default",
      avatarId: DEFAULT_AVATAR_ID,
      solved: [],
      topic: null,
    });
  });

  it("migrates legacy single-profile progress on first load", () => {
    const storage = memoryStorage({
      "luyen-co:v1": JSON.stringify({ solved: [1, 2, 5], topic: "mate-in-1" }),
    });
    const store = loadProfiles(storage);
    expect(store.profiles).toHaveLength(1);
    expect(getActiveProfile(store).solved).toEqual([1, 2, 5]);
    expect(getActiveProfile(store).topic).toBe("mate-in-1");
  });

  it("creates, switches, edits, isolates progress, and deletes profiles", () => {
    const storage = memoryStorage();
    let store = loadProfiles(storage);
    store = updateActiveProgress(store, { solved: [1, 2], topic: "mate-in-1" });

    store = createProfile(store, { name: "  Minh Anh  ", avatarId: "fox" });
    expect(store.profiles).toHaveLength(2);
    const second = getActiveProfile(store);
    expect(second.name).toBe("Minh Anh");
    expect(second.avatarId).toBe("fox");
    expect(second.solved).toEqual([]);

    store = updateActiveProgress(store, { solved: [10], topic: "mate-in-2" });
    store = switchProfile(store, "default");
    expect(getActiveProfile(store).solved).toEqual([1, 2]);
    expect(getActiveProfile(store).topic).toBe("mate-in-1");

    store = updateProfile(store, second.id, { name: "Bé Bông", avatarId: "bunny" });
    expect(store.profiles.find((p) => p.id === second.id)).toMatchObject({
      name: "Bé Bông",
      avatarId: "bunny",
      solved: [10],
    });

    store = resetActiveProgress(store);
    expect(getActiveProfile(store).solved).toEqual([]);
    expect(store.profiles.find((p) => p.id === second.id)?.solved).toEqual([10]);

    saveProfiles(store, storage);
    expect(storage.getItem(PROFILES_KEY)).toBeTruthy();
    const reloaded = loadProfiles(storage);
    expect(reloaded).toEqual(store);

    store = deleteProfile(store, "default");
    expect(store.profiles).toHaveLength(1);
    expect(store.activeId).toBe(second.id);

    // cannot delete the last remaining profile
    const unchanged = deleteProfile(store, second.id);
    expect(unchanged.profiles).toHaveLength(1);
  });
});
