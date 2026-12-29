import { useEffect, useRef, useState } from "react";
import { extract } from "./extract";
import type { EditorMode, StudyDocument } from "./model";
import { prepare } from "./text";
import { StudyError } from "./validation";
import { StudyBook } from "./book";

export function useStudy() {
  const [book, setBook] = useState<StudyBook>();
  const [previous, setPrevious] = useState<StudyBook>();
  const doc = book?.doc;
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

  function ready(value: StudyBook) {
    if (
      book &&
      (previous || book.done || Object.keys(book.edits).length) &&
      !confirm("Replace the current document and its in-memory progress?")
    )
      return;
    setPrevious(undefined);
    setTitle("");
    setText("");
    setBook(value);
    setView("ready");
    setError("");
  }

  function load(files: FileList) {
    if (!files.length) return;
    cancel();
    if (files.length !== 1) return setError("Choose one document at a time.");
    const file = files[0];
    return processDocument((signal) => extract(file, signal));
  }

  async function processDocument(
    read: (signal: AbortSignal) => Promise<StudyDocument>,
  ) {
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
      const value = await read(controller.signal);
      controller.signal.throwIfAborted();
      const prepared = await StudyBook.open(value, controller.signal);
      if (!controller.signal.aborted) ready(prepared);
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
    cancel();
    return processDocument(async () =>
      prepare({ originalText: text }, { mode, title }),
    );
  }

  function show(next: typeof view) {
    cancel();
    setTitle("");
    setText("");
    setView(next);
  }

  return {
    book,
    previous,
    swap(next: StudyBook) {
      setPrevious(book);
      setBook(next);
    },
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
      if (
        book &&
        (book.done || Object.keys(book.edits).length) &&
        !confirm("Remove this document and its in-memory progress?")
      )
        return;
      setBook(previous);
      setPrevious(undefined);
      show(previous ? "ready" : "input");
    },
  };
}
