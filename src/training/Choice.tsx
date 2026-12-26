import { useId, useLayoutEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

export function Choice({
  label,
  options,
  index,
  change,
}: {
  label: string;
  options: string[];
  index: number;
  change: (index: number) => void;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [active, highlight] = useState<number | null>(null);
  const open = active !== null;
  const close = () => highlight(null);

  // The top layer keeps the list clear of the scrolling glass panel.
  useLayoutEffect(() => {
    const menu = list.current!;
    const button = trigger.current!;
    if (!open) {
      menu.hidePopover?.();
      return;
    }
    function position() {
      const rect = button.getBoundingClientRect();
      const below = innerHeight - rect.bottom;
      const up = rect.top > below;
      const width = Math.min(innerWidth - 24, Math.max(185, rect.width));
      Object.assign(menu.style, {
        width: width + "px",
        left:
          Math.max(12, Math.min(innerWidth - width - 12, rect.right - width)) +
          "px",
        top: up ? "auto" : rect.bottom + 6 + "px",
        bottom: up ? innerHeight - rect.top + 6 + "px" : "auto",
        maxHeight: Math.min(318, Math.max(rect.top, below) - 18) + "px",
      });
    }
    function outside(e: Event) {
      if (
        !button.contains(e.target as Node) &&
        !menu.contains(e.target as Node)
      )
        close();
    }
    position();
    menu.showPopover?.();
    document.addEventListener("pointerdown", outside, true);
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
    };
  }, [open]);
  useLayoutEffect(() => {
    if (active !== null)
      list.current?.children[active]?.scrollIntoView?.({ block: "nearest" });
  }, [active]);
  function select(i: number) {
    change(i);
    close();
    trigger.current?.focus({ preventScroll: true });
  }
  return (
    <div className="practice-choice">
      <span>{label}</span>
      <button
        ref={trigger}
        role="combobox"
        aria-label={label}
        aria-controls={id}
        aria-expanded={open}
        aria-activedescendant={open ? id + active : undefined}
        onClick={() => highlight(open ? null : index)}
        onBlur={close}
        onKeyDown={(e) => {
          const current = active ?? index;
          switch (e.key) {
            case "ArrowDown":
              highlight(Math.min(options.length - 1, current + 1));
              break;
            case "ArrowUp":
              highlight(Math.max(0, current - 1));
              break;
            case "Home":
              highlight(0);
              break;
            case "End":
              highlight(options.length - 1);
              break;
            case "Escape":
              if (!open) return;
              close();
              break;
            case "Enter":
            case " ":
              if (!open) return;
              select(current);
              break;
            default:
              return;
          }
          e.preventDefault();
          e.stopPropagation();
        }}
      >
        {options[index]}
        <ChevronDown />
      </button>
      <div
        ref={list}
        popover="manual"
        className="practice-list"
        id={id}
        role="listbox"
        aria-label={label}
        aria-hidden={!open}
        onMouseDown={(e) => e.preventDefault()}
      >
        {options.map((option, i) => (
          <div
            key={option}
            id={id + i}
            role="option"
            aria-selected={index === i}
            data-active={active === i}
            onClick={() => select(i)}
          >
            {option}
            {i === index && <Check />}
          </div>
        ))}
      </div>
    </div>
  );
}
