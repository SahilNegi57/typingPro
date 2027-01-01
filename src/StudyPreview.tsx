import { ArrowLeft, BookOpen } from "lucide-react";
import { useLayoutEffect, useRef, type CSSProperties } from "react";
import type { StudyProps } from "./study/StudyMode";
import { TrainingHeader } from "./training/Shared";
import "./study-preview.css";

export function StudyMode({
  active, blocked, p, practice, pages, progress, open, toggleSound, soundOpen,
}: StudyProps) {
  const title = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    if (active) title.current?.focus({ preventScroll: true });
  }, [active]);
  if (!active) return null;
  return (
    <main
      className={"training study-preview " + p.theme.split(" ")[0]}
      data-background={p.background}
      style={{ "--dim": p.dim / 100 } as CSSProperties}
    >
      <TrainingHeader
        current="Study"
        inert={blocked}
        p={p}
        open={open}
        practice={practice}
        pages={pages}
        study={() => title.current?.focus()}
        progress={progress}
        toggleSound={toggleSound}
        soundOpen={soundOpen}
      />
      <div className="study-notice glass" inert={blocked}>
        <BookOpen aria-hidden="true" />
        <h1 ref={title} tabIndex={-1}>Study Mode</h1>
        <p>Type what you study. Remember what you type.</p>
        <p>Turn your notes, PDFs and documents into personalized typing practice.</p>
        <span>Coming Soon</span>
        <button onClick={practice}>
          <ArrowLeft aria-hidden="true" />
          Back to Practice
        </button>
      </div>
    </main>
  );
}
