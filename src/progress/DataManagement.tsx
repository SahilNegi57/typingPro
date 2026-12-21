import { useRef, useState } from "react";
import { Database, Download, Upload, Trash2, RotateCcw } from "lucide-react";
import type { usePracticeHistory } from "../usePracticeHistory";
import { backup, csv, parseBackup } from "../history";

function download(content: string, type: "json" | "csv") {
  const url = URL.createObjectURL(
    new Blob([content], {
      type: type === "csv" ? "text/csv;charset=utf-8" : "application/json",
    }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "TypingPRo-history." + type;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function DataManagement({
  archive,
  reset,
}: {
  archive: ReturnType<typeof usePracticeHistory>;
  reset: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [message, notify] = useState("");
  const { reports, days, legacy, busy, loading } = archive;
  async function load(file: File) {
    try {
      const data = parseBackup(await file.text());
      const count = await archive.importData(data);
      notify(
        "Imported " +
          count +
          " new reports. Existing reports and preferences were kept.",
      );
    } catch {
      notify(
        "Could not import this file. Check the backup format and available browser storage.",
      );
    }
  }
  async function clear() {
    if (
      !confirm(
        "Permanently delete all practice history, reports and streaks on this device? Your preferences and profiles will be kept.",
      )
    )
      return;
    try {
      await archive.clear();
      notify("Practice history cleared.");
    } catch {
      notify(
        "Could not clear all browser storage. Reload to check remaining records.",
      );
    }
  }
  return (
    <div className="panel manage">
      <h2>
        <Database />
        Data management
      </h2>
      <p>
        History stays in this browser. JSON backups include reports, active
        dates and earlier scores. Import merges records and skips duplicate IDs.
      </p>
      <fieldset disabled={loading || busy}>
        <button
          onClick={() => download(backup({ reports, days, legacy }), "json")}
        >
          <Download />
          Export JSON
        </button>
        <button onClick={() => download(csv(reports), "csv")}>
          <Download />
          Export CSV
        </button>
        <button onClick={() => input.current?.click()}>
          <Upload />
          Import JSON
        </button>
        <input
          hidden
          type="file"
          ref={input}
          accept=".json,application/json"
          aria-label="History JSON file"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void load(file);
          }}
        />
        <button
          onClick={() => {
            if (
              confirm(
                "Reset appearance, sound and practice preferences? Your history and saved profiles will be kept.",
              )
            ) {
              reset();
              notify(
                "Preferences reset. An active test keeps its current drill.",
              );
            }
          }}
        >
          <RotateCcw />
          Reset preferences
        </button>
        <button className="danger" onClick={clear}>
          <Trash2 />
          Clear practice history
        </button>
      </fieldset>
      {message && <p role="status">{message}</p>}
    </div>
  );
}
