// "Ask AI" button: opens a small dialog to pick ChatGPT or Claude, which then opens in a new tab
// with the prompt already written (prompts and site links: lib/askAI.ts). Web only.
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AI_SITES } from "../lib/askAI";

export function AskAIButton({ label, prompt }: { label: string; prompt: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="ask-ai" onClick={() => setOpen(true)}>{label}</button>
      {/* At the page root, out of the light "paper" area, so it gets the dialog colours. */}
      {open && createPortal(<AskAIDialog prompt={prompt} onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}

function AskAIDialog({ prompt, onClose }: { prompt: string; onClose: () => void }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);

  return (
    <div className="backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dialog ask-ai-dialog" role="dialog" aria-modal="true" aria-labelledby="ask-ai-heading">
        <h2 id="ask-ai-heading">Ask an AI</h2>
        <div>Opens in a new tab with your question already written.</div>
        <div className="choices">
          {AI_SITES.map((site) => (
            <a key={site.name} href={site.url(prompt)} target="_blank" rel="noopener noreferrer" onClick={onClose}>
              Ask {site.name}
            </a>
          ))}
        </div>
        <div className="buttons">
          <button onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  );
}
