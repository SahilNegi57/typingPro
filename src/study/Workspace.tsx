import {
  useMemo,
  useState,
  useRef,
  useReducer,
  type CSSProperties,
} from "react";
import type { Study, StudyProps } from "./StudyMode";
import { TrainingHeader } from "../training/Shared";
import { StudyBook } from "./book";
import { Prepare } from "./Prepare";
import { Edit } from "./Edit";
import { Typing } from "./Typing";
import { Results } from "./Results";
import { accept } from "./validation";
import "./workspace.css";

export function Workspace({
  book: b,
  state,
  props,
}: {
  book: StudyBook;
  state: Study;
  props: StudyProps;
}) {
  const [screen, go] = useState<"prepare" | "type" | "results" | "edit">(
    "prepare",
  );
  const [, refresh] = useReducer((n) => n + 1, 0);
  const picker = useRef<HTMLInputElement>(null);
  const { p, active, set, reports, blocked, ...header } = props;
  const wpm = useMemo(() => {
    let time = 0,
      weighted = 0;
    for (const r of reports)
      if (r.duration > 0 && r.wpm > 0) {
        weighted += r.duration * r.wpm;
        time += r.duration;
      }
    return time ? Math.round(weighted / time) : 0;
  }, [reports]);
  const back = () => go("prepare");
  const upload = () => state.show("input");
  const play = () => go("type");
  if (screen === "type")
    return (
      <Typing book={b} props={props} back={back} finish={() => go("results")} />
    );
  return (
    <div hidden={!active}>
      <main
        className={"training study st-work " + p.theme.split(" ")[0]}
        data-background={p.background}
        style={{ "--dim": p.dim / 100 } as CSSProperties}
      >
        {active && (
          <TrainingHeader
            {...header}
            p={p}
            current="Study"
            inert={blocked}
            study={() =>
              document.querySelector<HTMLElement>(".study-space")?.focus()
            }
          />
        )}
        <div
          className={"study-space glass st-" + screen}
          tabIndex={-1}
          role="region"
          aria-label="Study workspace"
          inert={blocked}
        >
          <input
            hidden
            ref={picker}
            type="file"
            accept={accept}
            onChange={(e) => {
              if (e.target.files) void state.load(e.target.files);
              e.target.value = "";
            }}
          />
          {screen === "prepare" ? (
            <Prepare
              book={b}
              refresh={refresh}
              wpm={wpm}
              start={() => {
                b.start();
                play();
              }}
              edit={() => go("edit")}
              back={upload}
              browse={() => picker.current?.click()}
              remove={state.remove}
              restore={
                state.previous ? () => state.swap(state.previous!) : undefined
              }
            />
          ) : screen === "edit" ? (
            <Edit
              book={b}
              close={back}
              copy={(pages) => {
                if (
                  state.previous &&
                  !confirm("Replace the other in-memory copy?")
                )
                  return;
                const next = new StudyBook({
                  ...b.doc,
                  id: crypto.randomUUID(),
                  title: b.doc.title + " (copy)",
                  createdAt: Date.now(),
                });
                next.version = b.version;
                next.edit(pages);
                state.swap(next);
              }}
            />
          ) : (
            <Results book={b} play={play} back={back} upload={upload} />
          )}
          {state.error && <div role="alert">{state.error}</div>}
        </div>
      </main>
    </div>
  );
}
