// A card that flips in 3D. Front: name (as math if
// name_latex); back: latex (or formula text) with the note under it.
import { useLayoutEffect, useRef, type RefObject } from "react";
import { Tex } from "./Math";
import { breakableText } from "../lib/math";

export interface CardFace {
  front: string;
  formula?: string;
  explanation?: string;
  latex?: string | string[];
  nameLatex?: string;
}

/** Smallest a formula line may shrink to, as a share of its normal size; past that it scrolls sideways. */
export const MIN_FIT = 0.6;
/** Below this, a too-wide line breaks after its relations and operators (=, ⇔, +) instead of shrinking more. */
const WRAP_AT = 0.8;

/** Fits each `.fit-line` in the card to the width of its face: shrink it, then let it break, then shrink
 *  again down to MIN_FIT. KaTeX sizes everything in em, so the line's font-size scales the whole formula. */
function useFitWidth(root: RefObject<HTMLElement | null>, key: unknown) {
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const fit = () => {
      for (const line of el.querySelectorAll<HTMLElement>(".fit-line")) {
        line.classList.remove("wrap");
        line.style.fontSize = "";
        const box = line.parentElement!.clientWidth - 2; // the .big-math box (the face minus its padding)
        if (box <= 0 || line.scrollWidth <= box + 2) continue;
        const scale = box / line.scrollWidth;
        if (scale >= WRAP_AT) { line.style.fontSize = `${scale}em`; continue; }
        line.classList.add("wrap");
        line.style.fontSize = `${WRAP_AT}em`;
        if (line.scrollWidth > box + 2) line.style.fontSize = `${Math.max(MIN_FIT, (WRAP_AT * box) / line.scrollWidth)}em`;
      }
    };
    fit();
    document.fonts?.ready.then(fit); // KaTeX's fonts change the widths once they load
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [root, key]);
}

export default function FlipCard({ card, back, onFlip }: { card: CardFace; back: boolean; onFlip: () => void }) {
  const latex = Array.isArray(card.latex) ? card.latex : card.latex ? [card.latex] : [];
  const root = useRef<HTMLDivElement>(null);
  useFitWidth(root, card);
  return (
    <div
      ref={root}
      className={`flipcard ${back ? "back" : ""}`}
      onClick={onFlip}
      onKeyDown={(e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        e.stopPropagation(); // the card's own flip, not the screen's Enter/Space shortcut as well
        onFlip();
      }}
      tabIndex={0}
      role="button"
      aria-label={back ? "Card back: click to flip" : "Card front: click to flip"}
    >
      <div className="inner">
        <div className="face" aria-hidden={back}>
          <div className="face-body">
            {card.nameLatex ? (
              <div className="big-math"><Tex className="fit-line" tex={breakableText(card.nameLatex)} /></div>
            ) : (
              <div className="front-text">{card.front}</div>
            )}
          </div>
        </div>
        <div className="face backface" aria-hidden={!back}>
          <div className="face-body">
            {latex.length ? (
              <div className="big-math">{latex.map((l, i) => <div key={i} className="fit-line"><Tex tex={breakableText(l)} /></div>)}</div>
            ) : (
              card.formula && <div className="answer-text">{card.formula}</div>
            )}
            {card.explanation?.trim() && <div className="note">{card.explanation}</div>}
          </div>
        </div>
      </div>
    </div>
  );
}
