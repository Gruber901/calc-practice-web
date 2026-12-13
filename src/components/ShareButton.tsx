// "Share" button: the phone's share sheet, or copies the link and says so for a moment.
// If the browser won't copy, a small dialog shows the link to copy by hand.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { shareRoute, shareUrl } from "../lib/share";

export default function ShareButton({ route, title, text, className = "" }: {
  route: string; title: string; text?: string; className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(t);
  }, [copied]);

  const onClick = async () => {
    const r = await shareRoute(route, title, text);
    if (r === "copied") setCopied(true);
    else if (r === "failed") setManual(true);
  };

  return (
    <>
      <button className={`share ${className}`} onClick={onClick} title="Share a link to this">
        {copied ? "Link copied ✓" : "Share"}
      </button>
      <span className="visually-hidden" aria-live="polite">{copied ? "Link copied" : ""}</span>
      {manual && createPortal(<ManualCopy url={shareUrl(route)} onClose={() => setManual(false)} />, document.body)}
    </>
  );
}

function ManualCopy({ url, onClose }: { url: string; onClose: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    input.current?.select();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  return (
    <div className="backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="share-heading" style={{ width: "min(520px, 100%)" }}>
        <h2 id="share-heading">Share this link</h2>
        <input ref={input} readOnly value={url} onFocus={(e) => e.currentTarget.select()} aria-label="Link" />
        <div className="buttons">
          <button className="primary" onClick={onClose}>Done</button>
        </div>
      </div>
    </div>
  );
}
