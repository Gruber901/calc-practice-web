// The app tour: a shade over the whole app with a hole
// around each step's target and a bubble explaining it. Every click and shortcut under
// the shade is swallowed; Next/Back (or the arrow keys) move, Skip or Esc leaves.
// Steps that look inside the Custom deck picker and the card editor open tour-only
// copies of those dialogs, which never save anything.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { levelIncludes, store } from "../lib/content";
import { currentLevel, getUserData } from "../lib/userData";
import { stopTour } from "../lib/tour";
import { VISIBLE_GRAPHS } from "../graphs/registry";
import DeckPicker from "./DeckPicker";
import CardEditor from "./CardEditor";

const EXAMPLE_CARD = { front: "Derivative of sinh x", answer: String.raw`\cosh x`, isMath: true, note: "sinh and cosh are the hyperbolic functions." };

interface Step {
  path: string | (() => string);
  target: string | null; // data-tour value; every element with it gets a hole
  title: string;
  text: string;
  phoneText?: string; // when the step names a place that looks different on phones
  dialog?: "picker" | "editor";
  prepare?: () => void; // runs once the target is on screen
}

/** The lesson for the "See it:" step: the Continue lesson if it has a graph, else the first in-level one that does. */
export function tourLesson(): string {
  const content = store();
  const level = currentLevel(getUserData());
  const withGraph = VISIBLE_GRAPHS.filter((g) => content.lessonExists(g.lessonId)).map((g) => g.lessonId);
  const last = getUserData().lastLesson;
  if (last && withGraph.includes(last)) return last;
  return withGraph.find((id) => levelIncludes(level, content.levelOfLesson(id) ?? "calc1")) ?? withGraph[0];
}

const scrollMyCards = () => {
  const tree = document.querySelector(".tour-dialogs .deck-tree");
  if (tree) tree.scrollTop = tree.scrollHeight;
};

export const STEPS: Step[] = [
  { path: "/", target: null, title: "Welcome to Calculus Practice",
    text: "This quick tour shows where everything is. Use Next and Back (or the arrow keys), and Skip or Esc to leave at any time." },
  { path: "/", target: "level", title: "Your level",
    text: "Pick Calc 1 or Calc 2 (which includes Calc 1). Material outside your level is dimmed in Learn and left out of flashcards and quizzes. You can change it here any time." },
  { path: "/", target: "continue", title: "Pick up where you left off",
    text: "This button reopens the last lesson you read. Before you've opened one, it starts you at the first lesson." },
  { path: "/learn", target: "sidebar", title: "Lessons",
    text: "Learn has short lessons with worked examples and practice questions. Units outside your level are dimmed and listed last.",
    phoneText: "Learn has short lessons with worked examples and practice questions. Tap ☰ Lessons to see them all; units outside your level are dimmed and listed last." },
  { path: () => `/learn/${tourLesson()}`, target: "see-it", title: "See it in a graph",
    text: "When a lesson has an interactive graph, a link to it sits right under the title. Back on the graph returns you to the lesson." },
  { path: "/flashcards", target: "decks", title: "Flashcard decks",
    text: "Practice the rules by deck: derivatives, integrals, trig, series or all of them. Space flips a card, then grade yourself Incorrect, Almost or Correct; missed cards come back.",
    phoneText: "Practice the rules by deck: derivatives, integrals, trig, series or all of them. Tap a card to flip it, then grade yourself Incorrect, Almost or Correct; missed cards come back. Once you've seen the answer you can also swipe the card: right for Correct, left for Incorrect." },
  { path: "/flashcards", target: "custom", title: "Your own deck",
    text: "Custom plays only the cards you choose. Clicking it the first time (or Edit… next to it later) opens the picker. Let's look inside." },
  { path: "/flashcards", target: "picker-tree", dialog: "picker", title: "Pick your cards",
    text: "Tick a whole category, a unit, or single cards. Cards outside your level are dimmed and locked, but stay in your deck for when you change level." },
  { path: "/flashcards", target: "picker-mine", dialog: "picker", prepare: scrollMyCards, title: "My cards",
    text: "Write your own cards with + New card. They're listed under \"My cards\" in the list; select one to Edit or Delete it." },
  { path: "/flashcards", target: "editor-write", dialog: "editor", title: "Write a card",
    text: "Type the front and the back. The symbol buttons insert π, Σ, fractions, powers and more at the cursor; tick the box to show the answer as math." },
  { path: "/flashcards", target: "editor-preview", dialog: "editor", title: "Live preview",
    text: "The card redraws as you type, turned to the side you're filling in. Save adds it to My cards and your Custom deck. (The tour won't save this example.)" },
  { path: "/quiz", target: "quiz-setup", title: "Quiz",
    text: "Choose units and a length for a mixed review. Your score and the answers come at the end, and topics you keep missing show up on Home as weak topics." },
  { path: "/graphs", target: "gallery", title: "Graphs",
    text: "Interactive graphs: drag points and move sliders to watch the ideas change. Each one links back to its lesson with Learn more." },
  { path: "/", target: "search", title: "Search everything",
    text: "Find any lesson, section, rule or graph. Press Ctrl+K on any screen to jump here.",
    phoneText: "Tap the magnifier on any screen to find a lesson, section, rule or graph." },
  { path: "/", target: "about", title: "About and feedback",
    text: "See the app's version and links, and send feedback, a suggestion or a bug report straight from here.",
    phoneText: "The ⋯ menu has About / Feedback: the app's version and links, and a form for feedback, a suggestion or a bug report." },
  { path: "/", target: null, title: "You're all set",
    text: "Take the tour again any time with Take a tour on Home." },
];

/** Phone layout (bottom tab bar), matching theme.css. */
const isPhone = () => window.matchMedia("(max-width: 700px)").matches;

/** The bottom of the space a bubble may use: above the phone tab bar when it shows. */
function usableHeight(): number {
  const bar = document.querySelector<HTMLElement>(".tabbar");
  const top = bar && bar.getClientRects().length ? bar.getBoundingClientRect().top : window.innerHeight;
  return Math.min(top, window.innerHeight);
}

type Rect = { x: number; y: number; w: number; h: number };
const PAD = 6, BUBBLE_W = 340, GAP = 14;

function measure(target: string | null): Rect[] | null {
  if (!target) return [];
  const els = [...document.querySelectorAll<HTMLElement>(`[data-tour="${target}"]`)].filter((e) => e.offsetParent !== null || e.getClientRects().length);
  if (!els.length) return null; // not rendered yet
  return els.map((e) => {
    const r = e.getBoundingClientRect();
    return { x: r.left - PAD, y: r.top - PAD, w: r.width + 2 * PAD, h: r.height + 2 * PAD };
  });
}

/** Where the bubble goes: below the targets if there's room, else above, else beside, else centered. */
function bubblePos(rects: Rect[], bh: number): React.CSSProperties {
  const vw = window.innerWidth, vh = usableHeight();
  const w = Math.min(BUBBLE_W, vw - 24);
  if (!rects.length) return { left: (vw - w) / 2, top: Math.max(12, (vh - bh) / 2), width: w };
  const top = Math.min(...rects.map((r) => r.y)), bottom = Math.max(...rects.map((r) => r.y + r.h));
  const left = Math.min(...rects.map((r) => r.x)), right = Math.max(...rects.map((r) => r.x + r.w));
  const clampX = (x: number) => Math.max(12, Math.min(x, vw - w - 12));
  const cx = clampX((left + right) / 2 - w / 2);
  if (bottom + GAP + bh < vh - 8) return { left: cx, top: bottom + GAP, width: w };
  if (top - GAP - bh > 8) return { left: cx, top: top - GAP - bh, width: w };
  if (right + GAP + w < vw - 8) return { left: right + GAP, top: Math.max(12, Math.min(top, vh - bh - 12)), width: w };
  if (left - GAP - w > 8) return { left: left - GAP - w, top: Math.max(12, Math.min(top, vh - bh - 12)), width: w };
  return { left: cx, top: vh - bh - 12, width: w };
}

export default function Tour() {
  const navigate = useNavigate();
  const [index, setIndex] = useState(0);
  const [rects, setRects] = useState<Rect[] | null>(null);
  const [bh, setBh] = useState(160);
  const bubble = useRef<HTMLDivElement>(null);
  const step = STEPS[index];
  const last = index === STEPS.length - 1;

  const finish = () => {
    stopTour();
    navigate("/");
  };
  const go = (d: number) => {
    const i = index + d;
    if (i < 0) return;
    if (i >= STEPS.length) finish();
    else setIndex(i);
  };

  // Open the step's screen, then keep measuring its targets (pages load and reflow).
  useEffect(() => {
    navigate(typeof step.path === "function" ? step.path() : step.path);
    setRects(null);
    let prepared = false, scrolled = false;
    const tick = () => {
      const r = measure(step.target);
      if (r && !prepared) {
        prepared = true;
        step.prepare?.();
      }
      if (r && r.length && !scrolled) {
        scrolled = true;
        document.querySelector(`[data-tour="${step.target}"]`)?.scrollIntoView({ block: "nearest" });
      }
      setRects((old) => (JSON.stringify(old) === JSON.stringify(r) ? old : r));
    };
    tick();
    const id = window.setInterval(tick, 120);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  useLayoutEffect(() => {
    if (bubble.current) setBh(bubble.current.offsetHeight);
  });

  // Keys: arrows/Enter move, Esc skips, and nothing reaches the app underneath.
  const keys = useRef((_: KeyboardEvent) => {});
  keys.current = (e: KeyboardEvent) => {
    if (e.key === "Tab") return; // keep keyboard focus moving between the bubble's buttons
    e.stopPropagation();
    if (e.key === "Escape") finish();
    else if (e.key === "ArrowRight") go(1);
    else if (e.key === "ArrowLeft") go(-1);
    else if (e.key === "Enter" && !(e.target instanceof HTMLButtonElement)) go(1);
    else return;
    e.preventDefault();
  };
  useEffect(() => {
    const fn = (e: KeyboardEvent) => keys.current(e);
    window.addEventListener("keydown", fn, true);
    return () => window.removeEventListener("keydown", fn, true);
  }, []);

  const holes = rects ?? [];
  return (
    <div className="tour" role="dialog" aria-modal="true" aria-labelledby="tour-title">
      {step.dialog && (
        <div className="tour-dialogs" aria-hidden="true">
          <DeckPicker builtin={store().topics} selected={new Set(getUserData().customDeck ?? [])} level={currentLevel(getUserData())} onOk={() => {}} onCancel={() => {}} />
          {step.dialog === "editor" && (
            <CardEditor initial={EXAMPLE_CARD} showBack={step.target === "editor-preview"} onSave={() => {}} onCancel={() => {}} />
          )}
        </div>
      )}
      <svg className="tour-shade" width="100%" height="100%" onMouseDown={(e) => e.preventDefault()}>
        <defs>
          <mask id="tour-holes">
            <rect width="100%" height="100%" fill="white" />
            {holes.map((r, i) => <rect key={i} x={r.x} y={r.y} width={r.w} height={r.h} rx={8} fill="black" />)}
          </mask>
        </defs>
        <rect width="100%" height="100%" fill="rgba(0,0,0,0.6)" mask="url(#tour-holes)" />
        {holes.map((r, i) => <rect key={i} x={r.x} y={r.y} width={r.w} height={r.h} rx={8} className="tour-ring" />)}
      </svg>
      <div ref={bubble} className="tour-bubble" style={bubblePos(holes, bh)}>
        <div className="row">
          <h3 id="tour-title" className="grow">{step.title}</h3>
          <span className="hint">{index + 1} / {STEPS.length}</span>
        </div>
        <p>{(isPhone() && step.phoneText) || step.text}</p>
        <div className="row">
          {!last && <button className="link" onClick={finish}>Skip</button>}
          <span className="grow" />
          {index > 0 && <button onClick={() => go(-1)}>Back</button>}
          <button className="primary" autoFocus onClick={() => go(1)}>{last ? "Done" : "Next"}</button>
        </div>
      </div>
    </div>
  );
}
