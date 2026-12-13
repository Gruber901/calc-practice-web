// The nav-bar search box (Ctrl+K), over lessons, sections, topics and graphs.
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { levelIncludes, levelLabel, store } from "../lib/content";
import { KIND_LABELS, type SearchHit, buildIndex, search } from "../lib/search";
import { currentLevel, useUserData } from "../lib/userData";
import { GRAPHS } from "../graphs/registry";
import { topicPath } from "../screens/Learn";

export function hitPath(hit: SearchHit): string {
  switch (hit.kind) {
    case "lesson": return `/learn/${hit.target}`;
    case "section": { const [l, i] = hit.target as [string, number]; return `/learn/${l}?heading=${i}`; }
    case "topic": return topicPath(hit.target as string);
    case "graph": return `/graphs/${hit.target}`;
  }
}

/** The nav-bar box, or with `overlay` the phone's full-width search (focused at once, closed by `onClose`). */
export default function SearchBar({ overlay = false, onClose }: { overlay?: boolean; onClose?: () => void }) {
  const index = useMemo(() => buildIndex(store(), GRAPHS), []);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const level = currentLevel(useUserData());
  const hits = useMemo(() => search(query, index), [query, index]);

  useEffect(() => {
    if (overlay) { input.current?.focus(); return; } // the nav-bar copy owns Ctrl+K
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        input.current?.focus();
        input.current?.select();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [overlay]);

  const go = (hit: SearchHit) => {
    navigate(hitPath(hit));
    setQuery("");
    setOpen(false);
    input.current?.blur();
    onClose?.();
  };

  return (
    <div className={overlay ? "search search-overlay" : "search"} data-tour={overlay ? undefined : "search"}>
      <input
        ref={input}
        type="text"
        placeholder={overlay ? "Search lessons, rules, graphs" : "Search (Ctrl+K)"}
        aria-label="Search"
        value={query}
        onChange={(e) => { setQuery(e.target.value); setActive(0); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        enterKeyHint="search"
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, hits.length - 1)); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
          else if (e.key === "Enter" && hits[active]) go(hits[active]);
          else if (e.key === "Escape") { setQuery(""); input.current?.blur(); onClose?.(); }
        }}
      />
      {overlay && <button className="search-close" onClick={onClose} aria-label="Close search">Cancel</button>}
      {(open || overlay) && query.trim() && (
        <div className="results" role="listbox">
          {hits.length === 0 && <div className="hint" style={{ padding: 8 }}>No matches</div>}
          {hits.map((h, i) => (
            <button key={`${h.kind}-${String(h.target)}`} className={`hit ${i === active ? "active" : ""}`} onMouseDown={(e) => e.preventDefault()} onClick={() => go(h)} onMouseEnter={() => setActive(i)}>
              <span className="kind">
                {levelIncludes(level, h.level) ? "" : `${levelLabel(h.level)} · `}
                {KIND_LABELS[h.kind]}
              </span>
              {h.title}
              {h.subtitle && <span className="sub">{h.subtitle}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
