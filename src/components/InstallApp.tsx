// Home's "Install app" button. Hidden when the browser can't install the site or it already is.
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { install, useInstallMode } from "../lib/install";

/** With `menuItem`, a plain entry for the phone's More menu (`onPick` closes the menu). */
export default function InstallApp({ menuItem = false, onPick }: { menuItem?: boolean; onPick?: () => void }) {
  const mode = useInstallMode();
  const [howTo, setHowTo] = useState(false);
  if (!mode) return null;
  return (
    <>
      <button role={menuItem ? "menuitem" : undefined} onClick={() => { onPick?.(); if (mode === "prompt") install(); else setHowTo(true); }} title="Add Calculus Practice to your home screen or app list">
        Install app
      </button>
      {howTo && createPortal(<IOSHowTo onClose={() => setHowTo(false)} />, document.body)}
    </>
  );
}

function IOSHowTo({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  return (
    <div className="backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="install-heading" style={{ width: "min(420px, 100%)" }}>
        <h2 id="install-heading">Install on iPhone or iPad</h2>
        <ol className="install-steps">
          <li>Tap the <b>Share</b> button (the square with an arrow pointing up).</li>
          <li>Scroll down and tap <b>Add to Home Screen</b>.</li>
          <li>Tap <b>Add</b>.</li>
        </ol>
        <div>It opens full screen from your home screen, and works offline once you've used it.</div>
        <div className="buttons">
          <button className="primary" autoFocus onClick={onClose}>OK</button>
        </div>
      </div>
    </div>
  );
}
