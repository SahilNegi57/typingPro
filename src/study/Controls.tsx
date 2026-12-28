import { useLayoutEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { Choice } from "../training/Choice";

export function Picker({
  label,
  options,
  index,
  change,
  values = options,
}: {
  label: string;
  options: string[];
  index: number;
  change: (i: number) => void;
  values?: string[];
}) {
  // Keep the platform picker on touch screens and without top-layer support.
  if (
    !HTMLElement.prototype.showPopover ||
    window.matchMedia?.("(pointer: coarse)").matches
  )
    return (
      <select
        aria-label={label}
        value={values[index]}
        onChange={(e) => change(e.target.selectedIndex)}
      >
        {options.map((v, i) => (
          <option value={values[i]} key={i}>
            {v}
          </option>
        ))}
      </select>
    );
  return (
    <Choice label={label} options={options} index={index} change={change} />
  );
}

export function Toggle({
  label,
  checked,
  change,
  disabled = false,
}: {
  label: string;
  checked: boolean;
  change: () => void;
  disabled?: boolean;
}) {
  return (
    <label className="st-toggle">
      {label}
      <input
        type="checkbox"
        role="switch"
        disabled={disabled}
        checked={checked}
        onChange={change}
      />
    </label>
  );
}

export function Panel({
  name,
  close,
  children,
}: {
  name: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    const trigger = document.activeElement;
    if (el.showModal) el.showModal();
    else el.open = true;
    return () => {
      el.close?.();
      if (trigger instanceof HTMLElement)
        trigger.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      className="st-panel"
      aria-label={name}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="st-panel-head">
        <h2>{name}</h2>
        <button aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
