import { describe, expect, it } from "vitest";
import {
  WATCHLIST_KEY,
  createWatchlist,
  isSaved,
  loadWatchlist,
  parseWatchlist,
  removeSaved,
  toggleSaved,
  type SavedJob,
  type StorageLike,
} from "../app/_lib/watchlist";

const job = (n: number) => ({ uid: `u${n}`, title: `Title ${n}`, company: "Acme", url: `https://example.com/${n}` });
const saved = (n: number): SavedJob => ({ ...job(n), savedAt: "2025-06-01T00:00:00.000Z" });

function fakeStorage(initial: Record<string, string> = {}) {
  const data = { ...initial };
  const storage: StorageLike & { data: Record<string, string> } = {
    data,
    getItem: (key) => data[key] ?? null,
    setItem: (key, value) => {
      data[key] = value;
    },
  };
  return storage;
}

describe("parseWatchlist and loadWatchlist (requirements 6.2, 6.5)", () => {
  it("returns an empty list for nothing stored", () => {
    expect(parseWatchlist(null)).toEqual([]);
    expect(loadWatchlist(fakeStorage())).toEqual([]);
    expect(loadWatchlist(null)).toEqual([]);
  });

  it("reads a valid list", () => {
    expect(parseWatchlist(JSON.stringify([saved(1), saved(2)]))).toEqual([saved(1), saved(2)]);
  });

  it("ignores invalid JSON and non-array values", () => {
    expect(parseWatchlist("{not json")).toEqual([]);
    expect(parseWatchlist('{"uid":"x"}')).toEqual([]);
    expect(parseWatchlist('"text"')).toEqual([]);
    expect(parseWatchlist("null")).toEqual([]);
  });

  it("drops invalid entries and keeps the valid ones", () => {
    const raw = JSON.stringify([saved(1), null, 5, { uid: "x" }, { ...saved(2), title: 7 }, { ...saved(3), uid: "" }, saved(4)]);
    expect(parseWatchlist(raw).map((i) => i.uid)).toEqual(["u1", "u4"]);
  });

  it("keeps only http and https links", () => {
    const raw = JSON.stringify([
      { ...saved(1), url: "javascript:alert(1)" },
      { ...saved(2), url: "data:text/html,x" },
      { ...saved(3), url: "not a url" },
      { ...saved(4), url: "http://example.com/4" },
      saved(5),
    ]);
    expect(parseWatchlist(raw).map((i) => i.uid)).toEqual(["u4", "u5"]);
  });

  it("keeps the first of a repeated uid", () => {
    const raw = JSON.stringify([saved(1), { ...saved(1), title: "Other" }]);
    expect(parseWatchlist(raw)).toEqual([saved(1)]);
  });

  it("keeps only the stored fields", () => {
    const [item] = parseWatchlist(JSON.stringify([{ ...saved(1), extra: "x" }]));
    expect(Object.keys(item!).sort()).toEqual(["company", "savedAt", "title", "uid", "url"]);
  });

  it("gives an empty list when reading throws", () => {
    const blocked: StorageLike = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {},
    };
    expect(loadWatchlist(blocked)).toEqual([]);
  });
});

describe("toggleSaved, removeSaved, isSaved", () => {
  it("adds a job at the front with the given date", () => {
    const list = toggleSaved([saved(1)], job(2), "2025-07-01T00:00:00.000Z");
    expect(list.map((i) => i.uid)).toEqual(["u2", "u1"]);
    expect(list[0]?.savedAt).toBe("2025-07-01T00:00:00.000Z");
  });

  it("removes a job that is already saved", () => {
    expect(toggleSaved([saved(1), saved(2)], job(1), "x").map((i) => i.uid)).toEqual(["u2"]);
  });

  it("stores only uid, title, company, url and savedAt", () => {
    const withExtra = { ...job(1), score: 90, signals: [], description: "never stored" };
    const [item] = toggleSaved([], withExtra, "d");
    expect(Object.keys(item!).sort()).toEqual(["company", "savedAt", "title", "uid", "url"]);
  });

  it("removeSaved removes by uid and ignores unknown uids", () => {
    expect(removeSaved([saved(1), saved(2)], "u1").map((i) => i.uid)).toEqual(["u2"]);
    expect(removeSaved([saved(1)], "nope")).toEqual([saved(1)]);
  });

  it("does not change the list it was given", () => {
    const list = [saved(1)];
    toggleSaved(list, job(2), "d");
    removeSaved(list, "u1");
    expect(list).toEqual([saved(1)]);
  });

  it("isSaved reports membership", () => {
    expect(isSaved([saved(1)], "u1")).toBe(true);
    expect(isSaved([saved(1)], "u2")).toBe(false);
  });
});

describe("createWatchlist", () => {
  const now = () => "2025-06-01T12:00:00.000Z";

  it("starts from what is stored", () => {
    const storage = fakeStorage({ [WATCHLIST_KEY]: JSON.stringify([saved(1)]) });
    expect(createWatchlist(storage, now).getItems()).toEqual([saved(1)]);
  });

  it("saves, removes and writes through to storage", () => {
    const storage = fakeStorage();
    const list = createWatchlist(storage, now);
    list.toggle(job(1));
    list.toggle(job(2));
    expect(list.getItems().map((i) => i.uid)).toEqual(["u2", "u1"]);
    expect(JSON.parse(storage.data[WATCHLIST_KEY]!)).toHaveLength(2);
    list.remove("u2");
    expect(JSON.parse(storage.data[WATCHLIST_KEY]!).map((i: SavedJob) => i.uid)).toEqual(["u1"]);
    list.toggle(job(1));
    expect(list.getItems()).toEqual([]);
  });

  it("stamps savedAt from the clock it is given", () => {
    const list = createWatchlist(fakeStorage(), now);
    list.toggle(job(1));
    expect(list.getItems()[0]?.savedAt).toBe("2025-06-01T12:00:00.000Z");
  });

  it("returns the same array until something changes", () => {
    const list = createWatchlist(fakeStorage(), now);
    const first = list.getItems();
    expect(list.getItems()).toBe(first);
    list.toggle(job(1));
    expect(list.getItems()).not.toBe(first);
  });

  it("notifies subscribers on change, and stops after unsubscribe", () => {
    const list = createWatchlist(fakeStorage(), now);
    let calls = 0;
    const unsubscribe = list.subscribe(() => calls++);
    list.toggle(job(1));
    list.remove("u1");
    expect(calls).toBe(2);
    unsubscribe();
    list.toggle(job(2));
    expect(calls).toBe(2);
  });

  it("keeps working in memory when storage is missing", () => {
    const list = createWatchlist(null, now);
    expect(list.isPersistent()).toBe(false);
    list.toggle(job(1));
    expect(list.getItems()).toHaveLength(1);
  });

  it("keeps working in memory when a write fails, and reports it", () => {
    const storage: StorageLike = {
      getItem: () => null,
      setItem: () => {
        throw new Error("quota exceeded");
      },
    };
    const list = createWatchlist(storage, now);
    expect(list.isPersistent()).toBe(true);
    list.toggle(job(1));
    expect(list.getItems()).toHaveLength(1);
    expect(list.isPersistent()).toBe(false);
  });

  it("ignores invalid stored data and starts empty", () => {
    const storage = fakeStorage({ [WATCHLIST_KEY]: "{broken" });
    expect(createWatchlist(storage, now).getItems()).toEqual([]);
  });

  it("starts empty and not persistent when reading throws", () => {
    const storage: StorageLike = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {},
    };
    const list = createWatchlist(storage, now);
    expect(list.getItems()).toEqual([]);
    expect(list.isPersistent()).toBe(false);
  });
});
