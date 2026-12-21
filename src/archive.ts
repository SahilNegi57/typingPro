import { entries, merge, validDay, type History } from "./history";
import { record, save } from "./storage";

export function openArchive(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("typingpro-history", 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore("reports", { keyPath: "id" });
      req.result.createObjectStore("metadata");
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () =>
      reject(Error("Close other TypingPRo tabs to upgrade history."));
  });
}

function complete(tx: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? Error("History transaction aborted"));
  });
}

const stores = ["reports", "metadata"];
export async function loadArchive(db: IDBDatabase): Promise<History> {
  const tx = db.transaction(stores);
  const rows = tx.objectStore("reports").getAll();
  const metadata = tx.objectStore("metadata").get("activity");
  await complete(tx);
  const m = metadata.result;
  return {
    reports: entries(rows.result),
    days: record(m) && Array.isArray(m.days) ? m.days.filter(validDay) : [],
    legacy:
      record(m) && Array.isArray(m.legacy)
        ? m.legacy.filter((v): v is string => typeof v === "string")
        : [],
  };
}

export async function appendArchive(db: IDBDatabase, delta: History) {
  const tx = db.transaction(stores, "readwrite");
  const store = tx.objectStore("reports");
  for (const r of delta.reports) store.add(r);
  if (delta.days.length || delta.legacy.length) {
    const meta = tx.objectStore("metadata");
    const req = meta.get("activity");
    req.onsuccess = () => {
      const current = req.result;
      const days = Array.isArray(current?.days)
        ? current.days.filter(validDay)
        : [];
      const legacy = Array.isArray(current?.legacy)
        ? current.legacy.filter((s: unknown) => typeof s === "string")
        : [];
      meta.put(
        {
          days: [...new Set([...days, ...delta.days])],
          legacy: [...new Set([...legacy, ...delta.legacy])],
        },
        "activity",
      );
    };
  }
  await complete(tx);
}

export async function migrate(
  local: History,
  read: () => Promise<History>,
  write: (delta: History) => Promise<void>,
) {
  const saved = await read();
  const ids = new Set(saved.reports.map((r) => r.id));
  const missing = local.reports.filter((r) => !ids.has(r.id));
  if (
    missing.length ||
    local.days.some((d) => !saved.days.includes(d)) ||
    local.legacy.some((s) => !saved.legacy.includes(s))
  ) {
    await write({ ...local, reports: missing });
    const verified = await read();
    const copied = new Map(verified.reports.map((r) => [r.id, r]));
    if (
      missing.some(
        (r) => JSON.stringify(copied.get(r.id)) !== JSON.stringify(r),
      ) ||
      local.days.some((d) => !verified.days.includes(d)) ||
      local.legacy.some((s) => !verified.legacy.includes(s))
    )
      throw Error("Could not verify history migration");
    return merge(verified, local);
  }
  return merge(saved, local);
}

export function fallback(h: History) {
  // A single atomic write keeps fallback data separate from unverified originals.
  if (!save("archive", h)) return false;
  try {
    // Preserve the legacy reader on a fresh device without replacing prior records.
    if (
      localStorage.getItem("tp:reports") === null &&
      localStorage.getItem("tp:history") === null
    )
      save("reports", h.reports.slice(0, 30));
    if (localStorage.getItem("tp:days") === null) save("days", h.days);
  } catch {
    /* The full fallback snapshot already succeeded. */
  }
  return true;
}

export async function clearArchive(db: IDBDatabase | null) {
  if (db) {
    const tx = db.transaction(stores, "readwrite");
    for (const name of stores) tx.objectStore(name).clear();
    await complete(tx);
  }
  for (const key of ["reports", "history", "archive", "days"])
    localStorage.removeItem("tp:" + key);
}
