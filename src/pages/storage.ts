import type { Passage } from "./model";
import { PageSession, type Snapshot, type Limit } from "./engine";
import { passages } from "./passages";
import { read, save } from "../storage";
export type Shelf = {
  limit?: Limit;
  custom: Passage[];
  recent: string[];
  bookmarks: Record<string, Snapshot>;
  favourites: string[];
  activity: Record<
    string,
    { last: number; total: number; remaining: number; percent: number }
  >;
};
export const empty = (): Shelf => ({
  custom: [],
  recent: [],
  bookmarks: {},
  favourites: [],
  activity: {},
});

export function recordProgress(shelf: Shelf, session: PageSession) {
  if (!session.lastPractised) return;
  const { total, completed, percent } = session.info();
  shelf.activity[session.passage.id] = {
    last: session.lastPractised,
    total,
    remaining: total - completed,
    percent,
  };
}
const key = "tp:pages-tab";
const pendingKey = "tp:pages-pending";

// A navigation can abort an outstanding IndexedDB transaction. Keep just the
// active bookmark in this tab until the next reader has recovered it.
export function checkpoint(s: Shelf) {
  const id = s.recent[0];
  const bookmark = s.bookmarks[id];
  try {
    if (bookmark)
      sessionStorage.setItem(
        pendingKey,
        JSON.stringify({ ...bookmark, activity: s.activity[id] }),
      );
    else sessionStorage.removeItem(pendingKey);
  } catch {
    // The regular IndexedDB checkpoint is still available.
  }
}
let db: Promise<IDBDatabase> | undefined;
function open() {
  return (db ??= new Promise((resolve, reject) => {
    const req = indexedDB.open("typingpro-pages", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("shelf");
    req.onsuccess = () => resolve(req.result);
    req.onerror = req.onblocked = () =>
      reject(Error("Pages storage unavailable"));
  }));
}
async function access(data?: Shelf) {
  const database = await open();
  return new Promise<Shelf | undefined>((resolve, reject) => {
    const tx = database.transaction("shelf", data ? "readwrite" : "readonly");
    const store = tx.objectStore("shelf");
    const req = data ? store.put(data, "library") : store.get("library");
    tx.oncomplete = () => resolve(data ?? req.result);
    tx.onabort = () => reject(tx.error);
  });
}
export function privateText(p: Passage) {
  return p.category === "Custom Text" && !p.saved;
}
export async function loadShelf() {
  let data: Shelf | undefined;
  if (typeof indexedDB !== "undefined") data = await access();
  else data = read("pages-shelf") as Shelf;
  const shelf = data ?? empty();
  shelf.favourites ??= [];
  shelf.activity ??= {};
  if (
    !Array.isArray(shelf.custom) ||
    !Array.isArray(shelf.recent) ||
    !shelf.bookmarks
  )
    throw Error("Unreadable shelf");
  try {
    const tab = JSON.parse(sessionStorage.getItem(key) ?? "null");
    if (tab?.custom?.length) {
      shelf.custom.push(...tab.custom);
      Object.assign(shelf.bookmarks, tab.bookmarks);
      Object.assign(shelf.activity, tab.activity);
      shelf.favourites.push(...(tab.favourites ?? []));
      if (tab.current) shelf.recent.unshift(tab.current);
    }
    const pending:
      (Snapshot & { activity?: Shelf["activity"][string] }) | null = JSON.parse(
      sessionStorage.getItem(pendingKey) ?? "null",
    );
    if (pending && typeof pending.passage === "string") {
      const id = pending.passage;
      if ((shelf.bookmarks[id]?.updated ?? 0) <= pending.updated) {
        const { activity, ...bookmark } = pending;
        shelf.bookmarks[id] = bookmark;
        if (activity) shelf.activity[id] = activity;
        else delete shelf.activity[id];
        shelf.recent = [id, ...shelf.recent.filter((x) => x !== id)];
      }
      sessionStorage.removeItem(pendingKey);
    }
  } catch {
    /* Browser may disable session storage. */
  }
  // Older shelves only have bookmarks. Recover their progress without
  // changing the stored text or counting a library visit as practice.
  for (const p of [...shelf.custom, ...passages]) {
    const saved = shelf.bookmarks[p.id];
    if (!saved || shelf.activity[p.id]) continue;
    try {
      recordProgress(shelf, PageSession.restore(p, saved));
    } catch {
      // Keep an unreadable bookmark available for an explicit restart.
    }
  }
  return shelf;
}
export async function saveShelf(s: Shelf) {
  const tab = empty(),
    saved = empty();
  const temporary = new Set(s.custom.filter(privateText).map((p) => p.id));
  for (const p of s.custom) (temporary.has(p.id) ? tab : saved).custom.push(p);
  saved.limit = s.limit;
  saved.recent = s.recent.filter((id) => !temporary.has(id));
  for (const [id, b] of Object.entries(s.bookmarks))
    (temporary.has(id) ? tab : saved).bookmarks[id] = b;
  for (const [id, progress] of Object.entries(s.activity))
    (temporary.has(id) ? tab : saved).activity[id] = progress;
  for (const id of s.favourites)
    (temporary.has(id) ? tab : saved).favourites.push(id);
  let failed = false;
  try {
    if (tab.custom.length)
      sessionStorage.setItem(
        key,
        JSON.stringify({
          ...tab,
          current: temporary.has(s.recent[0]) ? s.recent[0] : null,
        }),
      );
    else sessionStorage.removeItem(key);
  } catch {
    failed = !!tab.custom.length;
  }
  if (typeof indexedDB !== "undefined") await access(saved);
  else if (!save("pages-shelf", saved)) failed = true;
  if (failed) throw Error("Storage unavailable");
}
