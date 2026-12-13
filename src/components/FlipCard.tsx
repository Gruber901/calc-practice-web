// A card that flips in 3D. Front: name (as math if
// name_latex); back: latex (or formula text) with the note under it.
import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { createPortal } from "react-dom";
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

/** How far a finger must move sideways, in px, for a swipe to count. */
const SWIPE_MIN = 70;
const FLY_MS = 200;

/** Sideways swipes on a touch screen. While `ready`, the card follows the finger and the screen edge it
 *  moves toward glows (stronger as it nears SWIPE_MIN); letting go past that flies the card off and then
 *  calls `onSwipe`. While not ready (answer not seen yet) the card only gives a little, with no glow,
 *  springs back and calls `onBlocked`. Vertical moves are left to the page (scrolling a tall card), as are
 *  swipes that start on a formula wide enough to scroll sideways. Mouse input is unaffected. */
function useSwipe(root: RefObject<HTMLElement | null>, ready: boolean, onSwipe?: (dir: SwipeDirection) => void, onBlocked?: () => void) {
  const drag = useRef<{ x: number; y: number; dx: number; sideways: boolean | null } | null>(null);
  const flying = useRef(false);
  const lastSwipe = useRef(0);
  const glows = useRef<Record<SwipeDirection, HTMLDivElement | null>>({ left: null, right: null });
  const tint = useRef<HTMLDivElement | null>(null); // the space behind the card, tinted as the card uncovers it

  const place = (dx: number, animate: boolean) => {
    const el = root.current;
    if (!el) return;
    el.style.transition = animate ? `transform ${FLY_MS}ms ease-out` : "none";
    el.style.transform = dx ? `translateX(${dx}px) rotate(${dx / 40}deg)` : "";
  };
  const glow = (dx: number, animate: boolean) => {
    for (const side of ["left", "right"] as const) {
      const g = glows.current[side];
      if (!g) continue;
      const toward = side === "right" ? dx > 0 : dx < 0;
      g.style.transition = animate ? `opacity ${FLY_MS}ms ease-out` : "none";
      g.style.opacity = toward ? String(Math.min(1, Math.abs(dx) / SWIPE_MIN)) : "0";
    }
    const t = tint.current;
    if (t) {
      if (dx) t.dataset.dir = dx < 0 ? "left" : "right";
      t.style.transition = animate ? `opacity ${FLY_MS}ms ease-out` : "none";
      t.style.opacity = String(Math.min(1, Math.abs(dx) / SWIPE_MIN));
    }
  };

  /** Flies the card off to that side, the space behind it in the side's colour, then calls `onSwipe`. */
  const fly = (dir: SwipeDirection, fromButton = false) => {
    if (!onSwipe || flying.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { glow(0, false); onSwipe(dir); return; }
    flying.current = true;
    const el = root.current!;
    const sign = dir === "left" ? -1 : 1;
    if (fromButton) {
      // No finger brought the colour in: the edge strip lights at once, then fades as the card leaves.
      const r = el.getBoundingClientRect();
      for (const g of Object.values(glows.current)) if (g) { g.style.top = `${r.top}px`; g.style.height = `${r.height}px`; }
      glow(sign * SWIPE_MIN, false);
      void el.offsetWidth; // apply that before the fade starts
    }
    el.style.transition = `transform ${FLY_MS}ms ease-in, opacity ${FLY_MS}ms ease-in`;
    el.style.transform = `translateX(${sign * window.innerWidth}px) rotate(${sign * 18}deg)`;
    el.style.opacity = "0";
    glow(0, true);
    if (tint.current) { tint.current.dataset.dir = dir; tint.current.style.transition = "none"; tint.current.style.opacity = "1"; } // stays until the flash takes over
    window.setTimeout(() => onSwipe(dir), FLY_MS); // the next card mounts in its place
  };

  if (!onSwipe) return { glows: null, tint: null, fly };
  const end = (e: React.TouchEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d?.sideways) return;
    lastSwipe.current = Date.now();
    const far = e.type === "touchend" && Math.abs(d.dx) >= (ready ? SWIPE_MIN : SWIPE_MIN / 4);
    const dir: SwipeDirection = d.dx < 0 ? "left" : "right";
    if (!ready || !far) {
      place(0, true);
      glow(0, true);
      if (far) onBlocked?.();
      return;
    }
    fly(dir);
  };
  return {
    glows,
    tint,
    fly,
    handlers: {
      onTouchStart: (e: React.TouchEvent) => {
        if (flying.current || e.touches.length !== 1) { drag.current = null; return; }
        const wide = (e.target as Element).closest?.(".big-math");
        if (wide && wide.scrollWidth > wide.clientWidth + 2) return;
        drag.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, dx: 0, sideways: null };
        // The glows run beside the card, from its top to its bottom.
        const r = root.current!.getBoundingClientRect();
        for (const g of Object.values(glows.current)) if (g) { g.style.top = `${r.top}px`; g.style.height = `${r.height}px`; }
      },
      onTouchMove: (e: React.TouchEvent) => {
        const d = drag.current;
        if (!d) return;
        const dx = e.touches[0].clientX - d.x, dy = e.touches[0].clientY - d.y;
        if (d.sideways === null && Math.max(Math.abs(dx), Math.abs(dy)) > 10) d.sideways = Math.abs(dx) > Math.abs(dy);
        if (!d.sideways) return;
        d.dx = dx;
        if (ready) { place(dx, false); glow(dx, false); }
        else place(Math.sign(dx) * Math.min(Math.abs(dx) / 4, 24), false); // gives a little: it won't grade yet
      },
      onTouchEnd: end,
      onTouchCancel: end,
    },
    /** True right after a swipe, so the tap that ends it doesn't also flip the card. */
    justSwiped: () => Date.now() - lastSwipe.current < 400,
  };
}

export default function FlipCard({ card, back, onFlip, onSwipe, swipeReady = false, onSwipeBlocked, enterFrom = "right", solidEnter = false, flyTo = null }: {
  card: CardFace;
  back: boolean;
  onFlip: () => void;
  /** Touch swipes once `swipeReady`: called after the card has flown off to that side. */
  onSwipe?: (dir: SwipeDirection) => void;
  swipeReady?: boolean;
  /** A swipe while not `swipeReady`: the card sprang back. */
  onSwipeBlocked?: () => void;
  enterFrom?: SwipeDirection; // the side a newly dealt card slides in from
  solidEnter?: boolean; // after a swipe: comes in opaque (no fade), so the colour flash behind it never shows through
  /** Set (by the Correct/Incorrect buttons or keys): the card flies off that way as if swiped, then `onSwipe`. */
  flyTo?: SwipeDirection | null;
}) {
  const latex = Array.isArray(card.latex) ? card.latex : card.latex ? [card.latex] : [];
  const root = useRef<HTMLDivElement>(null);
  useFitWidth(root, card);
  const { glows, tint, handlers, justSwiped, fly } = useSwipe(root, swipeReady, onSwipe, onSwipeBlocked);
  const flyRef = useRef(fly);
  flyRef.current = fly;
  useEffect(() => { if (flyTo) flyRef.current(flyTo, true); }, [flyTo]);
  return (
    <>
      {glows && createPortal(
        <>
          <div ref={(g) => { glows.current.left = g; }} className="swipe-glow left" aria-hidden="true" />
          <div ref={(g) => { glows.current.right = g; }} className="swipe-glow right" aria-hidden="true" />
        </>,
        document.body,
      )}
      {tint && <div ref={tint} className="swipe-tint" aria-hidden="true" />}
      <div
        ref={root}
        className={`flipcard ${back ? "back" : ""} ${solidEnter ? "solid-in" : enterFrom === "left" ? "from-left" : ""}`}
        onClick={() => { if (!justSwiped?.()) onFlip(); }}
        {...handlers}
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
    </>
  );
}
