import { createContext, useContext, useLayoutEffect, useRef, useState } from "react";

type Device = "desktop" | "tablet" | "phone";
export const DeviceContext = createContext<Device>("desktop");
export const useDevice = () => useContext(DeviceContext);

export function deviceType(coarse: boolean, width: number, height: number, screenWidth: number, screenHeight: number): Device {
  if (!coarse) return "desktop";
  // Check the physical screen too, so a split window or an IME resize on
  // a large touch device cannot switch it into the phone layout.
  return Math.min(width, height) <= 600 && Math.min(screenWidth, screenHeight) <= 600
    ? "phone" : "tablet";
}

export function useDeviceType() {
  const query = "(pointer: coarse) and (hover: none)";
  const read = () => deviceType(!!window.matchMedia?.(query).matches,
    window.innerWidth, window.innerHeight, window.screen.width, window.screen.height);
  const [device, setDevice] = useState(read);
  useLayoutEffect(() => {
    const pointer = window.matchMedia?.(query);
    const update = () => setDevice(read());
    pointer?.addEventListener?.("change", update);
    window.addEventListener("resize", update);
    return () => {
      pointer?.removeEventListener?.("change", update);
      window.removeEventListener("resize", update);
    };
  }, []);
  return device;
}

// A space keeps Backspace available even after the buffer has been drained.
// Keep the textarea uncontrolled. Resetting it during composition breaks IMEs.
const anchor = " ";
const blocked = /^(insertFromPaste|insertFromDrop|insertFromYank|insertFromDictation|history|deleteBy)/;
// Explicit suggestion/replacement events are not fresh word attempts.
// A single committed symbol can also arrive via the replacement path.
function assisted(type: string, text: string | null) {
  return blocked.test(type) ||
    (type === "insertReplacementText" && Array.from(text ?? "").length !== 1);
}

export function bindEdits(field: HTMLTextAreaElement, press: (key: string) => void) {
  let composing = false;
  let echo = "";
  let timer: number | undefined;
  let pending: InputEvent | undefined;
  const reset = () => {
    field.value = anchor;
    field.setSelectionRange(1, 1);
    pending = undefined;
  };
  function cancel() {
    composing = false;
    echo = "";
    window.clearTimeout(timer);
    reset();
  }
  function commit(text: string) {
    for (const char of text.normalize("NFC").replace(/\r\n?/g, "\n"))
      press(char === "\n" ? "Enter" : char === "\t" ? "Tab" : char);
  }
  function start() {
    echo = "";
    composing = true;
  }
  function end(e: CompositionEvent) {
    if (document.activeElement !== field || document.hidden) return cancel();
    composing = false;
    reset();
    if (!e.data) return;
    commit(e.data);
    // WebKit can send a matching final insertion after compositionend.
    echo = e.data;
    window.clearTimeout(timer);
    timer = window.setTimeout(() => { echo = ""; }, 0);
  }
  function before(e: InputEvent) {
    if (assisted(e.inputType, e.data)) {
      e.preventDefault();
      return;
    }
    pending = e;
  }
  function input(event: Event) {
    const e = event as InputEvent;
    const type = e.inputType || pending?.inputType;
    const data = e.data ?? pending?.data;
    pending = undefined;
    if (composing || e.isComposing) return;
    const value = field.value;
    const text = data ?? (value.startsWith(anchor) ? value.slice(1) : value);
    reset();
    const duplicate = echo && text === echo;
    echo = "";
    if (duplicate || assisted(type ?? "", text) || document.hidden || document.activeElement !== field) return;
    if (type === "deleteContentBackward" || type === "deleteWordBackward" || (!type && !value))
      press("Backspace");
    else if (type === "insertParagraph" || type === "insertLineBreak")
      press("Enter");
    else if (!type || type === "insertText" || type === "insertReplacementText" || type === "insertCompositionText" || type === "insertFromComposition")
      commit(text);
  }
  reset();
  field.addEventListener("beforeinput", before);
  field.addEventListener("input", input);
  field.addEventListener("compositionstart", start);
  field.addEventListener("compositionend", end);
  field.addEventListener("blur", cancel);
  return () => {
    cancel();
    field.removeEventListener("beforeinput", before);
    field.removeEventListener("input", input);
    field.removeEventListener("compositionstart", start);
    field.removeEventListener("compositionend", end);
    field.removeEventListener("blur", cancel);
  };
}

export function NativeTyping({ press, restore, pages = false }: {
  press: (key: string) => void;
  restore: () => void;
  pages?: boolean;
}) {
  const input = useRef<HTMLTextAreaElement>(null);
  const device = useDevice();
  useLayoutEffect(() => {
    const field = input.current!;
    const main = field.closest("main")!;
    const unbind = bindEdits(field, press);
    const viewport = window.visualViewport;
    const passage = (e: MouseEvent) => e.target instanceof Element &&
      e.target.closest(".copy, .practice-start-tip, .pg-reader");
    function hold(e: MouseEvent) {
      if (passage(e)) e.preventDefault();
    }
    function tap(e: MouseEvent) {
      if (!passage(e) || main.closest("[inert]")) return;
      if (document.activeElement !== field) {
        width = window.innerWidth;
        fullHeight = window.innerHeight;
      }
      field.focus({ preventScroll: true });
    }
    let frame = 0;
    let compact = false;
    let width = window.innerWidth;
    let fullHeight = window.innerHeight;
    function fit() {
      frame = 0;
      const focused = document.activeElement === field;
      const height = viewport?.height ?? window.innerHeight;
      const rotated = width !== window.innerWidth;
      width = window.innerWidth;
      if (rotated || !focused) fullHeight = window.innerHeight;
      // Android Back can restore the viewport without blurring the field.
      // Release focus then so the next tap can request the keyboard again.
      const reduced = height < Math.max(fullHeight, window.innerHeight) - 90;
      const next = focused && reduced && (!viewport || viewport.scale === 1);
      if (compact && !next && focused && !rotated && (!viewport || viewport.scale === 1)) field.blur();
      compact = next;
      main.toggleAttribute("data-compact", next);
      main.toggleAttribute("data-short", next && height < 235);
      main.style.setProperty("--visible-height", height + "px");
      main.style.setProperty("--visible-top", (viewport?.offsetTop ?? 0) + "px");
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(fit);
    }
    function leave() {
      if (document.hidden) field.blur();
    }
    main.addEventListener("mousedown", hold);
    main.addEventListener("click", tap);
    field.addEventListener("focus", schedule);
    field.addEventListener("blur", schedule);
    window.addEventListener("resize", schedule);
    viewport?.addEventListener("resize", schedule);
    viewport?.addEventListener("scroll", schedule);
    document.addEventListener("visibilitychange", leave);
    return () => {
      field.blur();
      unbind();
      cancelAnimationFrame(frame);
      main.removeEventListener("mousedown", hold);
      main.removeEventListener("click", tap);
      field.removeEventListener("focus", schedule);
      field.removeEventListener("blur", schedule);
      window.removeEventListener("resize", schedule);
      viewport?.removeEventListener("resize", schedule);
      viewport?.removeEventListener("scroll", schedule);
      document.removeEventListener("visibilitychange", leave);
      main.removeAttribute("data-compact");
      main.removeAttribute("data-short");
      main.style.removeProperty("--visible-height");
      main.style.removeProperty("--visible-top");
    };
  }, [press, device]);
  return (
    <textarea ref={input} className="native-typing" rows={1}
      aria-label={pages ? "Type the reading passage" : "Type the practice passage"}
      autoCorrect="off" autoCapitalize="off" spellCheck={false}
      autoComplete="off" inputMode="text" onBlur={restore}
      onPaste={e => e.preventDefault()} onDrop={e => e.preventDefault()}
      onKeyDown={e => {
        if (e.key === "Escape" && !e.nativeEvent.isComposing) e.currentTarget.blur();
      }}
    />
  );
}
