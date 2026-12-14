// Dialog for writing or editing one of your own flashcards.
import { useEffect, useRef, useState } from "react";
import { useDialogFocus } from "../lib/useDialogFocus";
import type { Topic } from "../lib/content";
import { texError } from "../lib/math";
import { GROUPS, type MathSymbol, QUICK, texInsert } from "../lib/mathSymbols";
import { frontLatex } from "../lib/userCards";
import FlipCard from "./FlipCard";

export interface CardValues {
  front: string;
  answer: string;
  isMath: boolean;
  note: string;
}

type Field = "front" | "answer" | "note";

export default function CardEditor({ card, initial, showBack = false, onSave, onCancel }: {
  card?: Topic;
  initial?: CardValues; // a prefilled new card (the app tour's example)
  showBack?: boolean;
  onSave: (v: CardValues) => void;
  onCancel: () => void;
}) {
  const dialog = useDialogFocus();
  const [front, setFront] = useState(card?.name ?? initial?.front ?? "");
  const [answer, setAnswer] = useState(typeof card?.latex === "string" ? card.latex : card?.formula ?? initial?.answer ?? "");
  const [isMath, setIsMath] = useState(!!card?.latex || !!initial?.isMath);
  const [note, setNote] = useState(card?.explanation ?? initial?.note ?? "");
  const [back, setBack] = useState(showBack);
  useEffect(() => setBack(showBack), [showBack]);
  const [target, setTarget] = useState<Field>("answer");
  const [showAll, setShowAll] = useState(false);
  const refs = {
    front: useRef<HTMLInputElement>(null),
    answer: useRef<HTMLInputElement>(null),
    note: useRef<HTMLTextAreaElement>(null),
  };
  const pendingCursor = useRef<{ field: Field; pos: number } | null>(null);

  useEffect(() => {
    const p = pendingCursor.current;
    if (!p) return;
    pendingCursor.current = null;
    const el = refs[p.field].current!;
    el.focus();
    el.setSelectionRange(p.pos, p.pos);
  });

  const values = { front: front.trim(), answer: answer.trim(), isMath, note: note.trim() };
  const mathError = isMath && values.answer ? texError(values.answer) : null;
  const canSave = !!values.front && !!values.answer && !mathError;

  const focusField = (f: Field) => {
    setTarget(f);
    setBack(f !== "front");
  };

  const insert = (s: MathSymbol) => {
    const field = target;
    if (field !== "answer" && s.template) return;
    const el = refs[field].current!;
    const [value, set] = field === "front" ? [front, setFront] : field === "answer" ? [answer, setAnswer] : [note, setNote];
    const text = field === "answer" ? texInsert(s) : s.text;
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    set(value.slice(0, start) + text + value.slice(end));
    if (field === "answer") setIsMath(true);
    pendingCursor.current = { field, pos: start + text.length - (field === "answer" ? s.back ?? 0 : 0) };
  };

  const symbolButton = (s: MathSymbol) => (
    <button
      key={s.text}
      title={s.name}
      disabled={!!s.template && target !== "answer"}
      onMouseDown={(e) => e.preventDefault()} // keep the cursor in the field
      onClick={() => insert(s)}
    >
      {s.text}
    </button>
  );

  return (
    <div className="backdrop">
      <div ref={dialog} className="dialog" role="dialog" aria-modal="true" aria-labelledby="editor-heading">
        <h2 id="editor-heading">{card ? "Edit your card" : "New card"}</h2>
        <label data-tour="editor-write">
          <b>Front</b> <span className="hint">The question, or the name of the rule.</span>
          <input ref={refs.front} type="text" maxLength={300} style={{ width: "100%" }} placeholder="e.g. Derivative of sinh x"
            value={front} onChange={(e) => setFront(e.target.value)} onFocus={() => focusField("front")} />
        </label>
        <label data-tour="editor-write">
          <b>Back: answer</b> <span className="hint">What you want to remember. Shown big.</span>
          <input ref={refs.answer} type="text" maxLength={2000} style={{ width: "100%" }} placeholder="e.g. cosh x"
            value={answer} onChange={(e) => setAnswer(e.target.value)} onFocus={() => focusField("answer")} />
        </label>
        <div className="symbols" data-tour="editor-write">
          {(showAll ? [] : QUICK).map(symbolButton)}
          <button onClick={() => setShowAll(!showAll)}>{showAll ? "Fewer" : "More…"}</button>
        </div>
        {showAll && GROUPS.map(([name, group]) => (
          <div key={name}>
            <div className="hint">{name}</div>
            <div className="symbols">{group.map(symbolButton)}</div>
          </div>
        ))}
        <label className="row" style={{ gap: 8, flexWrap: "nowrap" }} data-tour="editor-write">
          <input type="checkbox" checked={isMath} onChange={(e) => setIsMath(e.target.checked)} />
          Show my answer as a math equation
        </label>
        {isMath && (
          <div className="hint">
            Click the symbols above, or type it: x^2 for a power, \frac{"{1}{x}"} for a fraction, \sqrt{"{x}"} for a root, \sin x, \pi. Watch the preview.
          </div>
        )}
        {mathError && <div className="math-error">This equation can't be drawn yet: {mathError}</div>}
        <label>
          <b>Back: note (optional)</b> <span className="hint">Shown smaller, under the answer.</span>
          <textarea ref={refs.note} rows={3} maxLength={3000} style={{ width: "100%" }} placeholder="When to use it, a hint, an example…"
            value={note} onChange={(e) => setNote(e.target.value)} onFocus={() => focusField("note")} />
        </label>
        <div className="row">
          <b>Preview</b> <span className="hint grow">Click the card or Flip to see the back.</span>
          <button data-tour="editor-preview" onClick={() => setBack(!back)}>Flip</button>
        </div>
        <div className="editor-preview" data-tour="editor-preview">
          <FlipCard
            back={back}
            onFlip={() => setBack(!back)}
            card={{
              front: values.front || "Front",
              nameLatex: frontLatex(values.front),
              formula: values.answer || "Answer",
              latex: isMath && values.answer && !mathError ? values.answer : "",
              explanation: values.note,
            }}
          />
        </div>
        <div className="buttons">
          <button onClick={onCancel}>Cancel</button>
          <button className="primary" disabled={!canSave} onClick={() => onSave(values)}>Save</button>
        </div>
      </div>
    </div>
  );
}
