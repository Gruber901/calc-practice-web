// The phone top bar's "⋯" button and its menu: About / Feedback, Install app, and the account.
// The menu stays mounted while closed (just hidden), so a dialog opened from it keeps its state.
import { useEffect, useRef, useState } from "react";
import InstallApp from "./InstallApp";
import { AccountMenuItems } from "./Account";

export default function MoreMenu({ onAbout }: { onAbout: () => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const close = () => setOpen(false);

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) close(); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { close(); button.current?.focus(); } };
    document.addEventListener("pointerdown", outside);
    window.addEventListener("keydown", esc);
    box.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus();
    return () => { document.removeEventListener("pointerdown", outside); window.removeEventListener("keydown", esc); };
  }, [open]);

  return (
    <div className="more-menu phone-only" ref={box}>
      <button ref={button} className="icon-button" data-tour="about" aria-label="More" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" /></svg>
      </button>
      <div className="menu-pop" role="menu" hidden={!open}>
        <button role="menuitem" onClick={() => { close(); onAbout(); }}>About / Feedback</button>
        <InstallApp menuItem onPick={close} />
        <AccountMenuItems onPick={close} />
      </div>
    </div>
  );
}
