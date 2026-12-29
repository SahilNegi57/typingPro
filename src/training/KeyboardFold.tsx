import { VirtualKeyboard } from "../Keyboard";
import type { defaults } from "../usePreferences";
import type { ComponentProps, ReactNode } from "react";
import "./fold.css";

export function Fold({
  hidden,
  name,
  children,
}: {
  hidden: boolean;
  name: string;
  children: ReactNode;
}) {
  return (
    <div className={"pg-fold " + name} inert={hidden} aria-hidden={hidden}>
      <div>{children}</div>
    </div>
  );
}

// Keep the board mounted so reversing a transition preserves its key state.
export function KeyboardFold({
  preferences: p,
  expected,
  pages = false,
  pressed,
  modifiers,
  press,
}: Pick<
  ComponentProps<typeof VirtualKeyboard>,
  "expected" | "pages" | "pressed" | "modifiers" | "press"
> & {
  preferences: typeof defaults;
}) {
  const hints = p.feedback !== "Reactive";
  const name = pages ? "pg-keyboard" : "keyboard-slot";
  return (
    <Fold name={"keyboard-fold " + name} hidden={!p.keyboard}>
      <VirtualKeyboard
        pages={pages}
        extended={!p.lettersOnly}
        guidance={p.guidance}
        hints={hints}
        expected={p.keyboard && (hints || p.guidance) ? expected : undefined}
        pressed={pressed}
        modifiers={modifiers}
        press={press}
      />
    </Fold>
  );
}
