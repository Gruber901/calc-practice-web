// The Custom deck picker: category → unit → card
// checkboxes. Out-of-level cards are dimmed and locked but keep their saved state.
// "My cards" holds the user's own cards; adding/editing/deleting them saves at once,
// while the deck selection waits for OK.
import { useEffect, useRef, useState } from "react";
import { useDialogFocus } from "../lib/useDialogFocus";
import { type LevelSetting, type Topic, levelIncludes, levelLabel, store } from "../lib/content";
import * as userCards from "../lib/userCards";
import { useUserData } from "../lib/userData";
import CardEditor from "./CardEditor";

const MY_CARDS = "My cards";
export const CATEGORIES: [string, string][] = [
  ["derivatives", "Derivatives"], ["integrals", "Integrals"], ["trig", "Trig"],
  ["series", "Series"], [userCards.CATEGORY, MY_CARDS],
];

interface Group {
  key: string;
  label: string;
  children: Group[];
  cards: Topic[];
}

function unitOf(c: Topic): string {
  return userCards.isUserCard(c) ? MY_CARDS : store().cardUnit(c);
}

function buildTree(cards: Topic[]): Group[] {
  const order = store().units;
  const labels = Object.fromEntries(CATEGORIES);
  const cats: Group[] = [];
  for (const [key, label] of CATEGORIES) {
    if (key !== userCards.CATEGORY && !cards.some((c) => c.category === key)) continue;
    const cat: Group = { key, label, children: [], cards: [] };
    const mine = cards.filter((c) => c.category === key);
    const sortKey = (c: Topic) => {
      const u = unitOf(c);
      const own = u === labels[c.category ?? ""];
      return (own ? 0 : 1) * 1000 + (order.includes(u) ? order.indexOf(u) : order.length);
    };
    for (const c of [...mine].sort((a, b) => sortKey(a) - sortKey(b))) {
      const u = unitOf(c);
      if (u === label) cat.cards.push(c); // a unit named like its category adds no level
      else {
        let g = cat.children.find((x) => x.label === u);
        if (!g) cat.children.push((g = { key: `${key}/${u}`, label: u, children: [], cards: [] }));
        g.cards.push(c);
      }
    }
    cats.push(cat);
  }
  return cats;
}

const allCards = (g: Group): Topic[] => [...g.cards, ...g.children.flatMap(allCards)];

function Check({ checked, indeterminate, disabled, onChange }: { checked: boolean; indeterminate: boolean; disabled?: boolean; onChange: (v: boolean) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate;
  }, [indeterminate]);
  return <input ref={ref} type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />;
}

export default function DeckPicker({ builtin, selected: initial, level, onOk, onCancel }: {
  builtin: Topic[];
  selected: Set<string>;
  level: LevelSetting;
  onOk: (ids: Set<string>) => void;
  onCancel: () => void;
}) {
  const dialog = useDialogFocus();
  const mine = useUserData().userCards;
  const [selected, setSelected] = useState(new Set(initial));
  const [current, setCurrent] = useState<string | null>(null);
  const [open, setOpen] = useState<Set<string>>(new Set(CATEGORIES.map(([k]) => k)));
  const [editing, setEditing] = useState<Topic | "new" | null>(null);
  const tree = buildTree([...builtin, ...mine]);
  const playable = (c: Topic) => userCards.isUserCard(c) || levelIncludes(level, c.level ?? "calc1");

  const setMany = (cards: Topic[], on: boolean) => {
    const next = new Set(selected);
    for (const c of cards) if (playable(c)) (on ? next.add(c.id) : next.delete(c.id));
    setSelected(next);
  };
  const count = [...builtin, ...mine].filter((c) => playable(c) && selected.has(c.id)).length;
  const currentCard = mine.find((c) => c.id === current);

  const renderGroup = (g: Group) => {
    const cards = allCards(g);
    const toggleable = cards.filter(playable);
    const basis = toggleable.length ? toggleable : cards;
    const on = basis.filter((c) => selected.has(c.id)).length;
    const isOpen = open.has(g.key);
    return (
      <li key={g.key}>
        <label className={toggleable.length ? "" : "locked"}>
          <button className="caret" onClick={(e) => { e.preventDefault(); const n = new Set(open); isOpen ? n.delete(g.key) : n.add(g.key); setOpen(n); }}>
            {isOpen ? "▾" : "▸"}
          </button>
          <Check checked={on > 0 && on === basis.length} indeterminate={on > 0 && on < basis.length} disabled={!toggleable.length} onChange={(v) => setMany(cards, v)} />
          {g.label}
        </label>
        {isOpen && (
          <ul>
            {g.key === userCards.CATEGORY && !mine.length && <li className="hint">No cards of your own yet. Press + New card.</li>}
            {g.children.map(renderGroup)}
            {g.cards.map((c) => (
              <li key={c.id}>
                <label className={`${playable(c) ? "" : "locked"} ${current === c.id ? "current" : ""}`} onClick={() => setCurrent(c.id)}>
                  <input type="checkbox" checked={selected.has(c.id)} disabled={!playable(c)} onChange={(e) => setMany([c], e.target.checked)} />
                  {playable(c) ? c.name : `${c.name}  (${levelLabel(c.level ?? "calc1")})`}
                </label>
              </li>
            ))}
          </ul>
        )}
      </li>
    );
  };

  return (
    <div className="backdrop">
      <div ref={dialog} className="dialog" role="dialog" aria-modal="true" aria-labelledby="picker-heading">
        <h2 id="picker-heading">Choose the cards in your Custom deck</h2>
        <div className="hint">Your choice is saved. Dimmed cards are outside your level; they stay as they are and come back if you change level.</div>
        <div className="row">
          <button onClick={() => setMany([...builtin, ...mine], true)}>All</button>
          <button onClick={() => setMany([...builtin, ...mine], false)}>None</button>
          <span className="grow" />
          <span className="hint">{count} card{count === 1 ? "" : "s"} at your level</span>
        </div>
        <div className="deck-tree" data-tour="picker-tree"><ul>{tree.map(renderGroup)}</ul></div>
        <div className="row" data-tour="picker-mine">
          <button onClick={() => setEditing("new")}>+ New card</button>
          <button disabled={!currentCard} onClick={() => setEditing(currentCard!)}>Edit</button>
          <button
            disabled={!currentCard}
            onClick={() => {
              if (currentCard && confirm(`Delete your card “${currentCard.name}”? This can't be undone.`)) {
                userCards.remove(currentCard.id);
                const n = new Set(selected);
                n.delete(currentCard.id);
                setSelected(n);
                setCurrent(null);
              }
            }}
          >
            Delete
          </button>
        </div>
        <div className="buttons">
          <button onClick={onCancel}>Cancel</button>
          <button className="primary" disabled={count === 0} onClick={() => onOk(selected)}>OK</button>
        </div>
      </div>
      {editing && (
        <CardEditor
          card={editing === "new" ? undefined : editing}
          onCancel={() => setEditing(null)}
          onSave={(v) => {
            if (editing === "new") {
              const card = userCards.add(v.front, v.answer, v.isMath, v.note);
              setSelected(new Set(selected).add(card.id)); // new cards start checked
              setCurrent(card.id);
            } else userCards.edit(editing.id, v.front, v.answer, v.isMath, v.note);
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}
