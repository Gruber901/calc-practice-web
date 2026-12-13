// About the app on top, a feedback / suggestion form below.
// The screen it was opened from becomes the form's Where answer; that screen's lesson or
// graph name and the version are added to the end of the message, so a bug report says
// exactly where it happened.
import { useEffect, useState } from "react";
import { useDialogFocus } from "../lib/useDialogFocus";
import { setPaper, usePrefs } from "../lib/prefs";
import { useLocation } from "react-router-dom";
import { store } from "../lib/content";
import { graphById } from "../graphs/registry";
import {
  APP_TITLE, APP_VERSION, AUTHOR, DESKTOP_URL, REPO_URL, TYPES, WHERE_CHOICES, sendFeedback,
} from "../lib/feedback";

/** [screen key, detail] for the current route, e.g. ["learn", "Trig Substitution"]. */
export function whereAmI(pathname: string): [string, string] {
  const [, screen = "", id] = pathname.split("/");
  const key = screen in WHERE_CHOICES ? screen : "home";
  let detail = "";
  if (key === "learn" && id && id !== "topic") detail = store().titles.get(decodeURIComponent(id)) ?? "";
  if (key === "graphs" && id) detail = graphById(decodeURIComponent(id))?.title ?? "";
  return [key, detail];
}

export default function AboutDialog({ onClose }: { onClose: () => void }) {
  const dialog = useDialogFocus();
  const { paper } = usePrefs();
  const { pathname } = useLocation();
  const [screen, detail] = whereAmI(pathname);
  const where = WHERE_CHOICES[screen];
  const context = [where, detail].filter(Boolean).join(" > ");
  const [type, setType] = useState<string>(TYPES[0]);
  const [message, setMessage] = useState("");
  const [contact, setContact] = useState("");
  const [status, setStatus] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);

  const send = async () => {
    setSending(true);
    setStatus("Sending…");
    const ok = await sendFeedback({
      type,
      message: `${message.trim()}\n\n[${context} | v${APP_VERSION}]`,
      where,
      contact: contact.trim(),
    });
    setStatus(ok ? "Thanks! Your feedback was sent." : "Couldn't reach the feedback form (no internet?). It was saved and will be sent next time you open the app.");
    setMessage(""); // either sent or safely in the outbox: ready for the next one
    setSending(false);
  };

  return (
    <div className="backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={dialog} className="dialog about-dialog" role="dialog" aria-modal="true" aria-labelledby="about-heading">
        <h2 id="about-heading" className="about-title">{APP_TITLE}</h2>
        <div>
          Version {APP_VERSION} · Made by {AUTHOR} ·{" "}
          <a href={REPO_URL} target="_blank" rel="noopener noreferrer">Source on GitHub</a>
        </div>
        <div className="hint">
          Study derivatives, integrals, trig and series with lessons, flashcards, quizzes and interactive graphs. Also available as a{" "}
          <a href={DESKTOP_URL} target="_blank" rel="noopener noreferrer">Windows app</a>.
        </div>
        <div className="row pages-pref" role="group" aria-labelledby="pages-label">
          <span id="pages-label">Pages (lessons, quizzes and cards):</span>
          {(["light", "dark"] as const).map((p) => (
            <button key={p} className={paper === p ? "checked" : ""} aria-pressed={paper === p} onClick={() => setPaper(p)}>
              {p === "light" ? "Light" : "Dark"}
            </button>
          ))}
        </div>
        <hr />
        <h3>Send feedback or a suggestion</h3>
        <div className="about-form">
          <label htmlFor="fb-type">Type</label>
          <select id="fb-type" value={type} onChange={(e) => setType(e.target.value)}>
            {TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
          <label htmlFor="fb-message">Message</label>
          <textarea id="fb-message" rows={6} value={message} onChange={(e) => setMessage(e.target.value)}
            placeholder="What's confusing, broken, or missing? Ideas welcome." />
          <label htmlFor="fb-contact">Contact (optional)</label>
          <input id="fb-contact" type="text" value={contact} onChange={(e) => setContact(e.target.value)}
            placeholder="Name or email, only if you'd like a reply" />
        </div>
        <div className="hint">Also sent: {context} · version {APP_VERSION}</div>
        {status && <div role="status">{status}</div>}
        <div className="buttons">
          <button onClick={onClose}>Close</button>
          <button className="primary" disabled={sending || !message.trim()} onClick={send}>Send</button>
        </div>
      </div>
    </div>
  );
}
