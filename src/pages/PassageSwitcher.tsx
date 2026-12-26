import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Check, ChevronDown, Library } from "lucide-react";
import type { Passage } from "./model";
import type { Shelf } from "./storage";

export function PassageSwitcher({
  current,
  library,
  shelf,
  select,
  browse,
}: {
  current: Passage;
  library: Passage[];
  shelf: Shelf;
  select: (passage: Passage) => void;
  browse: () => void;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const popup = useRef<HTMLDivElement>(null);
  const id = useId();

  function dismiss() {
    setOpen(false);
    (returnFocus.current ?? trigger.current)?.focus({ preventScroll: true });
  }

  useLayoutEffect(() => {
    if (open)
      popup.current?.querySelector("button")?.focus({ preventScroll: true });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function outside(e: Event) {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("focusin", outside);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("focusin", outside);
    };
  }, [open]);

  function groups() {
    const byId = new Map(library.map((item) => [item.id, item]));
    const seen = new Set<string>();
    return [
      { label: "Recent", ids: [current.id, ...shelf.recent] },
      { label: "Favourites", ids: shelf.favourites },
      {
        label: "Same category",
        ids: library
          .filter((p) => p.category === current.category)
          .map((p) => p.id),
      },
    ].map(({ label, ids }) => {
      const items: Passage[] = [];
      for (const key of ids) {
        const item = byId.get(key);
        if (!item || seen.has(key)) continue;
        items.push(item);
        seen.add(key);
        if (items.length === 4) break;
      }
      return items.length ? (
        <div role="group" aria-label={label} key={label}>
          <strong>{label}</strong>
          {items.map((item) => (
            <button
              key={item.id}
              aria-current={item.id === current.id || undefined}
              onClick={() => {
                setOpen(false);
                if (item.id !== current.id) select(item);
                document
                  .querySelector<HTMLElement>(".pg-reader")
                  ?.focus({ preventScroll: true });
              }}
            >
              {item.title}
              {item.id === current.id && <Check aria-hidden />}
            </button>
          ))}
        </div>
      ) : null;
    });
  }

  return (
    <div
      className="pg-switcher"
      ref={root}
      onKeyDown={(e) => {
        if (!open) {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            returnFocus.current = null;
            setOpen(true);
          }
          return;
        }
        // Navigation and activation must never reach the typing listener.
        e.stopPropagation();
        if (e.key === "Escape") {
          e.preventDefault();
          dismiss();
          return;
        }
        if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
        e.preventDefault();
        const buttons = Array.from(popup.current!.querySelectorAll("button"));
        const index = buttons.indexOf(
          document.activeElement as HTMLButtonElement,
        );
        const next =
          e.key === "Home"
            ? 0
            : e.key === "End"
              ? buttons.length - 1
              : (index + (e.key === "ArrowDown" ? 1 : -1) + buttons.length) %
                buttons.length;
        buttons[next].focus();
      }}
    >
      <button
        className="pg-top-title"
        ref={trigger}
        aria-label={"Switch passage · " + current.title}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onPointerDown={() => {
          // Capture the reader before the pointer moves focus to the title.
          if (!open)
            returnFocus.current = document.querySelector<HTMLElement>(".pg-reader:focus");
        }}
        onClick={(e) => {
          if (open) return dismiss();
          if (!e.detail) returnFocus.current = null;
          setOpen(true);
        }}
      >
        <span>{current.title}</span>
        <ChevronDown aria-hidden />
      </button>
      {open && (
        <div
          className="pg-quick"
          id={id}
          ref={popup}
          role="group"
          aria-label="Quick passages"
        >
          {groups()}
          <button
            className="pg-browse"
            onClick={() => {
              setOpen(false);
              trigger.current?.focus({ preventScroll: true });
              browse();
            }}
          >
            <Library aria-hidden /> Browse full library
          </button>
        </div>
      )}
    </div>
  );
}
