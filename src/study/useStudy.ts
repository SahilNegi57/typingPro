import { useEffect, useRef, useState } from "react";
import { extract } from "./extract";
import type { EditorMode, StudyDocument } from "./model";
import { prepare } from "./text";
import { StudyError } from "./validation";

export function useStudy() {
  const [doc, setDoc] = useState<StudyDocument>();
  const [view, setView] = useState<"input" | "ready" | EditorMode>("input");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);

  function cancel() {
    pending.current?.abort();
    pending.current = null;
    setLoading(false);
    setError("");
  }

  function ready(value: StudyDocument) {
    setTitle("");
    setText("");
    setDoc(value);
    setView("ready");
    setError("");
  }

  async function load(files: FileList) {
    if (!files.length) return;
    cancel();
    if (files.length !== 1) return setError("Choose one document at a time.");
    const controller = new AbortController();
    pending.current = controller;
    setLoading(true);
    const timer = setTimeout(() => {
      if (pending.current !== controller) return;
      controller.abort();
      setLoading(false);
      setError("Reading took too long. Try a smaller document.");
    }, 60000);
    try {
      const value = await extract(files[0], controller.signal);
      if (!controller.signal.aborted) ready(value);
    } catch (reason) {
      if (!controller.signal.aborted)
        setError(
          reason instanceof StudyError
            ? reason.message
            : "We couldn’t read this document. Please try another file.",
        );
    } finally {
      clearTimeout(timer);
      if (pending.current === controller) {
        pending.current = null;
        setLoading(false);
      }
    }
  }

  function enter(mode: EditorMode) {
    try {
      ready(prepare({ originalText: text }, { mode, title }));
    } catch (reason) {
      setError(
        reason instanceof StudyError
          ? reason.message
          : "Could not prepare notes.",
      );
    }
  }

  function show(next: typeof view) {
    cancel();
    setTitle("");
    setText("");
    setView(next);
  }

  return {
    doc,
    view,
    loading,
    error,
    load,
    cancel,
    show,
    enter,
    title,
    setTitle,
    text,
    edit(value: string) {
      setError("");
      setText(value);
    },
    remove() {
      setDoc(undefined);
      show("input");
    },
  };
}
