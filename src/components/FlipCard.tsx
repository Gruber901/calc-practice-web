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

export type SwipeDirection = "left" | "right";

/** How far a finger must move sideways, in px, for a swipe. */
const SWIPE_MIN = 50;

/** Sideways swipes on a touch screen. The card follows the finger and springs back when the swipe is
 *  too short or `onSwipe` returns false. Vertical moves are left to the page (scrolling a tall card), as
 *  are swipes that start on a formula wide enough to scroll sideways. Mouse input is unaffected. */
function useSwipe(root: RefObject<HTMLElement | null>, onSwipe?: (dir: SwipeDirection) => boolean) {
  const drag = useRef<{ x: number; y: number; dx: number; sideways: boolean | null } | null>(null);
  const lastSwipe = useRef(0);
  const place = (dx: number, animate: boolean) => {
    const el = root.current;
    if (!el) return;
    el.style.transition = animate ? "transform 0.2s ease-out" : "none";
    el.style.transform = dx ? `translateX(${dx}px) rotate(${dx / 40}deg)` : "";
  };
  if (!onSwipe) return {};
  const end = (e: React.TouchEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d?.sideways) return;
    lastSwipe.current = Date.now();
    const done = e.type === "touchend" && Math.abs(d.dx) >= SWIPE_MIN && onSwipe(d.dx < 0 ? "left" : "right");
    if (!done) place(0, true); // a new card remounts when it's done
  };
  return {
    onTouchStart: (e: React.TouchEvent) => {
      if (e.touches.length !== 1) { drag.current = null; return; }
      const wide = (e.target as Element).closest?.(".big-math");
      if (wide && wide.scrollWidth > wide.clientWidth + 2) return;
      drag.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, dx: 0, sideways: null };
    },
    onTouchMove: (e: React.TouchEvent) => {
      const d = drag.current;
      if (!d) return;
      const dx = e.touches[0].clientX - d.x, dy = e.touches[0].clientY - d.y;
      if (d.sideways === null && Math.max(Math.abs(dx), Math.abs(dy)) > 10) d.sideways = Math.abs(dx) > Math.abs(dy);
      if (!d.sideways) return;
      d.dx = dx;
      place(dx, false);
    },
    onTouchEnd: end,
    onTouchCancel: end,
    /** True right after a swipe, so the tap that ends it doesn't also flip the card. */
    justSwiped: () => Date.now() - lastSwipe.current < 400,
  };
}

export default function FlipCard({ card, back, onFlip, onSwipe, enterFrom = "right" }: {
  card: CardFace;
  back: boolean;
  onFlip: () => void;
  /** Touch swipes: left for the next card, right for the previous one. Return false if nothing happened. */
  onSwipe?: (dir: SwipeDirection) => boolean;
  enterFrom?: SwipeDirection; // the side a newly dealt card slides in from
}) {
  const latex = Array.isArray(card.latex) ? card.latex : card.latex ? [card.latex] : [];
  const root = useRef<HTMLDivElement>(null);
  useFitWidth(root, card);
  const { justSwiped, ...touch } = useSwipe(root, onSwipe);
  return (
    <div
      ref={root}
      className={`flipcard ${back ? "back" : ""} ${enterFrom === "left" ? "from-left" : ""}`}
      onClick={() => { if (!justSwiped?.()) onFlip(); }}
      {...touch}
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
