// Keyboard focus for a modal dialog: on open, move focus to its first control (unless something
// inside already has it, e.g. autoFocus); on close, give it back to whatever had it before.
// The tour's look-only copies of dialogs (inside .tour-dialogs) are left alone.
import { useEffect, useRef } from "react";

const FOCUSABLE = 'input:not([type="hidden"]):not(:disabled), select:not(:disabled), textarea:not(:disabled), button:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])';

export function useDialogFocus<T extends HTMLElement = HTMLDivElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || el.closest(".tour-dialogs")) return;
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!el.contains(document.activeElement)) el.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    return () => {
      if (before && before.isConnected) before.focus();
    };
  }, []);
  return ref;
}
