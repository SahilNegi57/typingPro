import { useLayoutEffect, useRef } from "react";
import { Check, Play, VolumeX, X } from "lucide-react";
import { click } from "../practice";
import type { defaults } from "../usePreferences";
import { soundProfiles } from "./sounds";

type Preferences = typeof defaults;

// Preview deliberately ignores the mute preference but never changes it.
function preview(name: string, volume: number) {
  void click(name, "a", volume || 60);
}

export function SoundPopover({
  p,
  set,
  close,
}: {
  p: Preferences;
  set: (next: Preferences) => void;
  close: () => void;
}) {
  const ref = useRef<HTMLElement>(null);
  const update = (patch: Partial<Preferences>) => set({ ...p, ...patch });

  useLayoutEffect(() => {
    const popup = ref.current!;
    const anchor = document.querySelector<HTMLElement>("[data-sound-settings]");
    function position() {
      if (!anchor?.isConnected) return;
      const button = anchor.getBoundingClientRect();
      const width = popup.offsetWidth;
      const height = popup.offsetHeight;
      const gap = 8;
      const margin = 8;
      const left = Math.max(
        margin,
        Math.min(innerWidth - width - margin, button.right - width),
      );
      let top = button.bottom + gap;
      if (top + height > innerHeight - margin)
        top = Math.max(margin, button.top - height - gap);
      Object.assign(popup.style, {
        left: left + "px",
        top: top + "px",
      });
    }
    position();
    popup.focus({ preventScroll: true });
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    return () => {
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
    };
  }, []);

  return (
    <article
      ref={ref}
      tabIndex={-1}
      role="dialog"
      data-panel
      aria-label="Sound settings"
      className="sound-popover"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="sound-head">
        <h2>Keyboard sound</h2>
        <button
          className="sound-close"
          aria-label="Close sound settings"
          title="Close (Esc)"
          onClick={close}
        >
          <X />
        </button>
      </div>
      <label className="sound-volume">
        <span>Volume</span>
        <input
          type="range"
          min={0}
          max={100}
          value={p.volume}
          aria-label="Volume"
          aria-valuetext={p.volume + "%"}
          onChange={(e) => update({ volume: +e.target.value })}
        />
        <output>{p.volume}%</output>
      </label>
      <div className="sound-profile" role="group" aria-label="Sound profile">
        {soundProfiles.map((profile) => {
          const selected = p.sound === profile.name;
          return (
            <div
              key={profile.name}
              className={"sound-option" + (selected ? " selected" : "")}
            >
              <button
                className="sound-pick"
                aria-pressed={selected}
                title={"Use " + profile.name}
                onClick={() => {
                  update({ sound: profile.name });
                  preview(profile.name, p.volume);
                }}
              >
                <span className="sound-name">
                  {profile.name}
                  {selected && <Check aria-hidden />}
                </span>
                <small>{profile.about}</small>
              </button>
              <button
                className="sound-play"
                aria-label={"Preview " + profile.name}
                title={"Preview " + profile.name}
                onClick={() => preview(profile.name, p.volume)}
              >
                <Play />
              </button>
            </div>
          );
        })}
      </div>
      <p className="sound-note">
        {p.muted ? (
          <>
            <VolumeX aria-hidden /> Typing sounds are muted. Previews still play.
          </>
        ) : (
          "Preview a sound without selecting it."
        )}
      </p>
    </article>
  );
}
