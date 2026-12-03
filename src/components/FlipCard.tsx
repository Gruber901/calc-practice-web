// A card that flips in 3D (port of app/widgets/flip_card.py). Front: name (as math if
// name_latex); back: latex (or formula text) with the note under it.
import { Tex } from "./Math";

export interface CardFace {
  front: string;
  formula?: string;
  explanation?: string;
  latex?: string | string[];
  nameLatex?: string;
}

export default function FlipCard({ card, back, onFlip }: { card: CardFace; back: boolean; onFlip: () => void }) {
  const latex = Array.isArray(card.latex) ? card.latex : card.latex ? [card.latex] : [];
  return (
    <div
      className={`flipcard ${back ? "back" : ""}`}
      onClick={onFlip}
      role="button"
      aria-label={back ? "Card back: click to flip" : "Card front: click to flip"}
    >
      <div className="inner">
        <div className="face" aria-hidden={back}>
          {card.nameLatex ? <Tex className="big-math" tex={card.nameLatex} /> : <div className="front-text">{card.front}</div>}
        </div>
        <div className="face backface" aria-hidden={!back}>
          {latex.length ? (
            <div className="big-math">{latex.map((l, i) => <div key={i}><Tex tex={l} /></div>)}</div>
          ) : (
            card.formula && <div className="answer-text">{card.formula}</div>
          )}
          {card.explanation?.trim() && <div className="note">{card.explanation}</div>}
        </div>
      </div>
    </div>
  );
}
