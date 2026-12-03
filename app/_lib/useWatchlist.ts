import { useMemo, useSyncExternalStore } from "react";
import { browserStorage, createWatchlist, type SavedJob, type Watchlist } from "./watchlist";

// One store per page load, created in the browser on first use.
let store: Watchlist | null = null;
function getStore(): Watchlist {
  return (store ??= createWatchlist(browserStorage()));
}

const NO_ITEMS: SavedJob[] = [];
const subscribe = (onChange: () => void) => getStore().subscribe(onChange);
const toggle: Watchlist["toggle"] = (job) => getStore().toggle(job);
const remove: Watchlist["remove"] = (uid) => getStore().remove(uid);

/**
 * The saved list for a component. The server render and the first client render
 * both see an empty list, so hydration matches. The saved list appears right after.
 */
export function useWatchlist() {
  const items = useSyncExternalStore(subscribe, () => getStore().getItems(), () => NO_ITEMS);
  const persistent = useSyncExternalStore(subscribe, () => getStore().isPersistent(), () => true);
  const savedUids = useMemo(() => new Set(items.map((item) => item.uid)), [items]);
  return { items, savedUids, persistent, toggle, remove };
}
