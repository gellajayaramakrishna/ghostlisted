import type { BoardJob } from "../../board/types";

export const WATCHLIST_KEY = "ghostlisted:watchlist:v1";

/** What we keep per saved job. Nothing else is stored, and nothing is sent anywhere. */
export type SavedJob = { uid: string; title: string; company: string; url: string; savedAt: string };

export type StorageLike = Pick<Storage, "getItem" | "setItem">;

function isHttpUrl(value: string): boolean {
  try {
    const protocol = new URL(value).protocol;
    return protocol === "https:" || protocol === "http:";
  } catch {
    return false;
  }
}

function isSavedJob(value: unknown): value is SavedJob {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.uid === "string" &&
    v.uid !== "" &&
    typeof v.title === "string" &&
    typeof v.company === "string" &&
    typeof v.savedAt === "string" &&
    typeof v.url === "string" &&
    isHttpUrl(v.url)
  );
}

/**
 * Parse stored text. Anything invalid is ignored: bad JSON gives an empty list,
 * bad entries are dropped, repeated uids keep the first. Only http(s) links are
 * kept, because the link is shown to the visitor and followed on click.
 */
export function parseWatchlist(raw: string | null): SavedJob[] {
  if (raw === null) return [];
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(value)) return [];

  const seen = new Set<string>();
  const list: SavedJob[] = [];
  for (const item of value) {
    if (!isSavedJob(item) || seen.has(item.uid)) continue;
    seen.add(item.uid);
    list.push({ uid: item.uid, title: item.title, company: item.company, url: item.url, savedAt: item.savedAt });
  }
  return list;
}

/** Read the saved list. A missing, blocked or invalid store gives an empty list. */
export function loadWatchlist(storage: StorageLike | null): SavedJob[] {
  try {
    return parseWatchlist(storage?.getItem(WATCHLIST_KEY) ?? null);
  } catch {
    return [];
  }
}

export function isSaved(list: readonly SavedJob[], uid: string): boolean {
  return list.some((item) => item.uid === uid);
}

/** Remove the job if it is saved, otherwise add it at the front. Returns a new list. */
export function toggleSaved(
  list: readonly SavedJob[],
  job: Pick<BoardJob, "uid" | "title" | "company" | "url">,
  savedAt: string,
): SavedJob[] {
  if (isSaved(list, job.uid)) return removeSaved(list, job.uid);
  return [{ uid: job.uid, title: job.title, company: job.company, url: job.url, savedAt }, ...list];
}

export function removeSaved(list: readonly SavedJob[], uid: string): SavedJob[] {
  return list.filter((item) => item.uid !== uid);
}

/** The browser's localStorage, or null when it is missing or blocked. Safe on the server. */
export function browserStorage(): StorageLike | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/**
 * A small store for the saved list, shaped for React's useSyncExternalStore.
 * It writes through to `storage`. If storage is missing or a write fails, it keeps
 * working in memory and `isPersistent()` turns false so the page can say so (6.5).
 * `getItems()` returns the same array until something changes.
 */
export function createWatchlist(storage: StorageLike | null, now: () => string = () => new Date().toISOString()) {
  let persistent = storage !== null;
  let items: SavedJob[] = [];
  try {
    items = parseWatchlist(storage?.getItem(WATCHLIST_KEY) ?? null);
  } catch {
    persistent = false;
  }
  const listeners = new Set<() => void>();

  function commit(next: SavedJob[]): void {
    items = next;
    if (storage) {
      try {
        storage.setItem(WATCHLIST_KEY, JSON.stringify(next));
        persistent = true;
      } catch {
        persistent = false;
      }
    }
    for (const listener of listeners) listener();
  }

  return {
    getItems: (): SavedJob[] => items,
    isPersistent: (): boolean => persistent,
    toggle: (job: Pick<BoardJob, "uid" | "title" | "company" | "url">): void => commit(toggleSaved(items, job, now())),
    remove: (uid: string): void => commit(removeSaved(items, uid)),
    subscribe: (listener: () => void): (() => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export type Watchlist = ReturnType<typeof createWatchlist>;
