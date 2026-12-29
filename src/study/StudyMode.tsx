import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type CSSProperties,
} from "react";
import { ClipboardPaste, FileUp, PenLine } from "lucide-react";
import { TrainingHeader } from "../training/Shared";
import type { EditorMode, StudyDocument } from "./model";
import { counts } from "./text";
import { useStudy } from "./useStudy";
import { accept } from "./validation";
import { Workspace } from "./Workspace";
import type { Result } from "../Report";
import type { defaults } from "../usePreferences";
import "./study.css";
export type StudyProps = Omit<
  ComponentProps<typeof TrainingHeader>,
  "current" | "inert" | "study"
> & {
  reports: readonly Result[];
  set: (p: typeof defaults) => void;
  active: boolean;
  blocked: boolean;
};
export type Study = ReturnType<typeof useStudy>;

function Counts({
  wordCount,
  characterCount,
  pageCount,
}: Pick<StudyDocument, "wordCount" | "characterCount" | "pageCount">) {
  const label = (n: number, unit: string) =>
    n.toLocaleString() + " " + unit + (n === 1 ? "" : "s");
  return (
    <span className="study-counts">
      {label(wordCount, "word")} · {label(characterCount, "character")}
      {pageCount && " · " + label(pageCount, "page")}
    </span>
  );
}

function Editor({ mode, state }: { mode: EditorMode; state: Study }) {
  const { title, setTitle, text, edit } = state;
  const stats = useMemo(() => counts(text), [text]);
  const writing = mode === "Write Notes";
  return (
    <>
      <h1>{mode}</h1>
      {writing && (
        <input
          autoFocus
          placeholder="Document title"
          aria-label="Document title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      )}
      <textarea
        spellCheck={false}
        autoFocus={!writing}
        aria-label="Document text"
        value={text}
        placeholder={
          writing ? "Write your notes here…" : "Paste your text here…"
        }
        onChange={(e) => edit(e.target.value)}
      />
      <Counts {...stats} />
      <div className="study-actions">
        <button onClick={() => state.show("input")}>Cancel</button>
        <button className="study-primary" onClick={() => state.enter(mode)}>
          Continue
        </button>
      </div>
    </>
  );
}

export function StudyMode(props: StudyProps) {
  const { active, blocked, set, reports, ...header } = props;
  const state = useStudy();
  const { doc, view, loading, load } = state;
  const picker = useRef<HTMLInputElement>(null);
  const workspace = useRef<HTMLDivElement>(null);
  const [dragging, drag] = useState(false);
  const browse = () => picker.current?.click();
  useEffect(() => {
    if (!active) return;
    function prevent(e: DragEvent) {
      if (e.dataTransfer?.types.includes("Files")) e.preventDefault();
      if (e.type === "drop") drag(false);
    }
    window.addEventListener("dragover", prevent);
    window.addEventListener("drop", prevent);
    return () => {
      window.removeEventListener("dragover", prevent);
      window.removeEventListener("drop", prevent);
    };
  }, [active]);
  useEffect(() => {
    if (active && (view === "ready" || view === "input" || loading))
      workspace.current?.focus({ preventScroll: true });
  }, [active, view, loading]);

  if (view === "ready" && state.book && !loading)
    return (
      <Workspace
        key={state.book.doc.id}
        book={state.book}
        state={state}
        props={props}
      />
    );
  if (!active) return null;
  return (
    <main
      className={"training study " + header.p.theme.split(" ")[0]}
      data-background={header.p.background}
      style={{ "--dim": header.p.dim / 100 } as CSSProperties}
    >
      <TrainingHeader
        {...header}
        current="Study"
        inert={blocked}
        study={() => workspace.current?.focus()}
      />
      <div
        className="study-space glass"
        inert={blocked}
        ref={workspace}
        tabIndex={-1}
        role="region"
        aria-label="Study workspace"
      >
        <input
          hidden
          ref={picker}
          type="file"
          accept={accept}
          onChange={(e) => {
            if (e.target.files) void load(e.target.files);
            e.target.value = "";
          }}
        />
        {loading ? (
          <>
            <h1 role="status">Reading document…</h1>
            <div className="study-actions">
              <button onClick={state.cancel}>Cancel</button>
              <button onClick={browse}>Select another file</button>
            </div>
          </>
        ) : view === "Paste Text" || view === "Write Notes" ? (
          <Editor mode={view} state={state} />
        ) : (
          <>
            <div>
              <h1>Study</h1>
              <p>Turn your notes into typing practice.</p>
            </div>
            <button
              className="study-drop"
              data-drag={dragging}
              onClick={browse}
              onDragOver={(e) => {
                if (!e.dataTransfer.types.includes("Files")) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = "copy";
                drag(true);
              }}
              onDragLeave={() => drag(false)}
              onDrop={(e) => {
                e.preventDefault();
                drag(false);
                void load(e.dataTransfer.files);
              }}
            >
              <FileUp />
              <span>
                Drop your notes here or <b>browse files</b>
              </span>
              <small>PDF · DOCX · TXT · MD</small>
            </button>
            <div className="study-actions">
              <button onClick={() => state.show("Paste Text")}>
                <ClipboardPaste />
                Paste Text
              </button>
              <button onClick={() => state.show("Write Notes")}>
                <PenLine />
                Write Notes
              </button>
            </div>
            {doc && (
              <button onClick={() => state.show("ready")}>
                Return to document
              </button>
            )}
          </>
        )}
        {state.error && <div role="alert">{state.error}</div>}
      </div>
    </main>
  );
}
