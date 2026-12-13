// A typed math answer: MathLive's <math-field>. Screens load it with React.lazy (see
// Quiz.tsx), so MathLive lands in the same lazy chunk as the checker (vite.config.ts).
import { useEffect, useRef } from "react";
import { MathfieldElement } from "mathlive";

// MathLive draws with the KaTeX fonts, which the app's KaTeX CSS already declares (and the
// service worker keeps), so it never fetches its own copies. No keyboard sounds.
MathfieldElement.fontsDirectory = null;
MathfieldElement.soundsDirectory = null;

export default function MathAnswer({ value, onChange, onEnter, locked = false, label }: {
  value: string;
  onChange: (latex: string) => void;
  onEnter?: () => void;
  locked?: boolean;
  label: string;
}) {
  const host = useRef<HTMLDivElement>(null);
  const field = useRef<MathfieldElement | null>(null);
  const latest = useRef({ onChange, onEnter });
  latest.current = { onChange, onEnter };

  useEffect(() => {
    const mf = new MathfieldElement();
    mf.setAttribute("aria-label", label);
    mf.addEventListener("input", () => latest.current.onChange(mf.value));
    mf.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        latest.current.onEnter?.();
      }
    });
    host.current!.appendChild(mf); // options can only be set once it's in the page
    mf.smartFence = true;
    mf.menuItems = [];
    mf.mathVirtualKeyboardPolicy = "auto"; // the on-screen keyboard on touch screens
    field.current = mf;
    return () => {
      mf.remove();
      field.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const mf = field.current;
    if (mf && mf.value !== value) mf.value = value;
  }, [value]);

  useEffect(() => {
    const mf = field.current;
    if (!mf) return;
    mf.readOnly = locked;
    if (locked) window.mathVirtualKeyboard?.hide();
    else if (matchMedia("(pointer: fine)").matches) mf.focus(); // no surprise keyboard on phones
  }, [locked]);

  return <div className={`math-answer ${locked ? "locked" : ""}`} ref={host} />;
}
