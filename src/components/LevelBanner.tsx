// First visit: an inline "Calc 1 or Calc 2?" bar at the top of the page instead of a pop-up, so a
// shared link opens straight on its content. Until a level is picked the app shows everything (Calc 2).
// While it shows, its height is in --banner-h, which the fixed-height screens subtract.
import { useLayoutEffect, useRef } from "react";
import { type LevelSetting } from "../lib/content";
import { setLevel } from "../lib/userData";

const OPTIONS: [LevelSetting, string, string][] = [
  ["calc1", "Calc 1", "Trig, derivatives, basic integrals, the FTC and trig integrals."],
  ["calc2", "Calc 2", "Everything in Calc 1, plus integration techniques, approximation, improper integrals, applications, sequences and series."],
];

export default function LevelBanner({ onDismiss }: { onDismiss: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = box.current!;
    const root = document.documentElement.style;
    const ro = new ResizeObserver(() => root.setProperty("--banner-h", `${el.offsetHeight}px`));
    ro.observe(el);
    return () => { ro.disconnect(); root.removeProperty("--banner-h"); };
  }, []);
  return (
    <div ref={box} className="level-banner" role="region" aria-label="Your level">
      <span className="grow">Studying for Calc 1 or Calc 2? <span className="hint">Material outside your level is dimmed and left out of practice.</span></span>
      {OPTIONS.map(([key, title, desc]) => (
        <button key={key} title={desc} onClick={() => setLevel(key)}>{title}</button>
      ))}
      <button className="icon-button" aria-label="Not now" title="Not now (you can pick a level on Home)" onClick={onDismiss}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
    </div>
  );
}
