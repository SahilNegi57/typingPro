import { useEffect, useRef, useState } from "react";
import {
  emptyHistory,
  localHistory,
  merge,
  type History,
  type Entry,
} from "./history";
import {
  appendArchive,
  clearArchive,
  fallback,
  loadArchive,
  migrate,
  openArchive,
} from "./archive";
import type { Result } from "./Report";

function hasDatabase() {
  try {
    return !!window.indexedDB;
  } catch {
    return false;
  }
}

export function usePracticeHistory() {
  const [data, display] = useState(() => merge(emptyHistory, localHistory()));
  const current = useRef(data);
  const database = useRef<IDBDatabase | null>(null);
  const [loading, setLoading] = useState(hasDatabase);
  const [warning, warn] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef<Promise<void>>(Promise.resolve());
  function update(next: History) {
    current.current = next;
    display(next);
  }

  useEffect(() => {
    if (!hasDatabase()) {
      warn("IndexedDB is unavailable. History uses limited browser storage.");
      return;
    }
    let closed = false;
    const local = current.current;
    pending.current = (async () => {
      try {
        const db = await openArchive();
        if (closed) {
          db.close();
          return;
        }
        database.current = db;
        const saved = await migrate(
          local,
          () => loadArchive(db),
          (delta) => appendArchive(db, delta),
        );
        if (!closed) update(merge(current.current, saved));
      } catch {
        if (!closed) {
          warn(
            "History storage is limited. Original records have been kept. Export a backup.",
          );
          const db = database.current;
          if (db)
            try {
              update(merge(current.current, await loadArchive(db)));
            } catch {
              /* retain local records */
            }
        }
      } finally {
        if (!closed) setLoading(false);
      }
    })();
    return () => {
      closed = true;
      database.current?.close();
    };
  }, []);

  function add(result: Result, sessionId?: string) {
    if (sessionId && current.current.reports.some((r) => r.id === sessionId))
      return;
    const entry: Entry = {
      ...result,
      id:
        sessionId ?? crypto.randomUUID?.() ?? Date.now() + "-" + Math.random(),
    };
    const delta = { ...emptyHistory, reports: [entry] };
    update(merge(delta, current.current));
    const backup = () => {
      if (!fallback(current.current))
        warn(
          "Some history could not be saved. Export JSON before closing this page.",
        );
    };
    if (!hasDatabase()) backup();
    else
      pending.current = pending.current.then(async () => {
        try {
          if (!database.current) return backup();
          await appendArchive(database.current, delta);
        } catch {
          warn("IndexedDB write failed. History uses limited browser storage.");
          backup();
        }
      });
  }

  async function importData(incoming: History) {
    setBusy(true);
    try {
      await pending.current;
      const old = current.current;
      const next = merge(old, incoming);
      const ids = new Set(old.reports.map((r) => r.id));
      const reports = next.reports.filter((r) => !ids.has(r.id));
      if (database.current)
        await appendArchive(database.current, { ...incoming, reports });
      else if (!fallback(next)) throw Error("Insufficient browser storage.");
      // A test may have finished while the import transaction was committing.
      update(current.current === old ? next : merge(current.current, next));
      return reports.length;
    } finally {
      setBusy(false);
    }
  }
  async function clear() {
    setBusy(true);
    try {
      await pending.current;
      await clearArchive(database.current);
      update(emptyHistory);
    } finally {
      setBusy(false);
    }
  }
  return { ...data, loading, busy, warning, add, importData, clear };
}
