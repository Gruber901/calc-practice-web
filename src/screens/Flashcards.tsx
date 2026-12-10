// Flashcards: decks, flip, grade, back, shortcuts.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import DeckPicker from "../components/DeckPicker";
import FlipCard from "../components/FlipCard";
import { NON_CARD_SOURCES, type Topic, levelIncludes, store } from "../lib/content";
import { isUserCard } from "../lib/userCards";
import { currentLevel, markProgress, update, useUserData } from "../lib/userData";
import { topicPath } from "./Learn";

const CUSTOM = "custom";
const ALL = "all";
const DECKS: [string, string][] = [
  ["Derivatives", "derivatives"], ["Integrals", "integrals"], ["Trig", "trig"],
  ["Series", "series"], ["All", ALL], ["Custom", CUSTOM],
];
const ALMOST_GAP = 3; // "Almost" cards come back this many cards later

interface Session {
  topics: Topic[];
  queue: Topic[];
  missed: Set<string>;
  history: { queue: Topic[]; missed: Set<string> }[];
}

const shuffled = <T,>(xs: T[]) => {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const newSession = (topics: Topic[]): Session => ({ topics, queue: shuffled(topics), missed: new Set(), history: [] });

export default function Flashcards() {
  const user = useUserData();
  const level = currentLevel(user);
  const navigate = useNavigate();
  const builtin = useMemo(() => store().topics.filter((t) => !NON_CARD_SOURCES.has(t.source ?? "")), []);
  const allTopics = useMemo(() => [...builtin, ...user.userCards], [builtin, user.userCards]);
  const inLevel = useMemo(() => allTopics.filter((t) => isUserCard(t) || levelIncludes(level, t.level ?? "calc1")), [allTopics, level]);
  const [deck, setDeck] = useState(ALL);
  const [picker, setPicker] = useState<null | { previous: string }>(null);

  const enabled = (key: string) => key === ALL || key === CUSTOM || inLevel.some((t) => t.category === key);
  const activeDeck = enabled(deck) ? deck : ALL;

  const deckCards = useMemo(() => {
    if (activeDeck === CUSTOM) {
      const picked = new Set(user.customDeck ?? []);
      return inLevel.filter((t) => picked.has(t.id));
    }
    return inLevel.filter((t) => activeDeck === ALL || t.category === activeDeck);
  }, [activeDeck, inLevel, user.customDeck]);

  // A new session whenever the deck's cards change (deck, level, Custom picks, own cards).
  const deckKey = deckCards.map((t) => `${t.id}:${t.name}:${t.formula}:${t.explanation}`).join("|");
  const [session, setSession] = useState<Session>(() => newSession(deckCards));
  const lastKey = useRef(deckKey);
  useEffect(() => {
    if (lastKey.current !== deckKey) {
      lastKey.current = deckKey;
      setSession(newSession(deckCards));
      setBack(false);
      setDeal((d) => d + 1);
      setRevealed(false);
    }
  }, [deckKey, deckCards]);

  const [back, setBack] = useState(false);
  const [revealed, setRevealed] = useState(false);
  // Bumped whenever a different card is dealt: the FlipCard remounts on its front instead of
  // rotating back from the answer side (which showed the next card's answer mid-turn).
  const [deal, setDeal] = useState(0);
  const card = session.queue[0];

  const flip = useCallback(() => {
    if (!session.queue.length) return;
    setBack((b) => {
      if (!b) setRevealed(true); // seen the answer: grading allowed from now on
      return !b;
    });
  }, [session.queue.length]);

  const grade = useCallback((result: "incorrect" | "almost" | "correct") => {
    if (!session.queue.length || !revealed) return;
    const [first, ...rest] = session.queue;
    if (result === "correct") markProgress("cards", [first.id]);
    const missed = new Set(session.missed);
    if (result !== "correct") missed.add(first.id);
    const queue = [...rest];
    if (result === "incorrect") queue.push(first);
    else if (result === "almost") queue.splice(Math.min(ALMOST_GAP, queue.length), 0, first);
    setSession({ ...session, queue, missed, history: [...session.history, { queue: session.queue, missed: session.missed }] });
    setBack(false);
    setDeal((d) => d + 1);
    setRevealed(false);
  }, [session, revealed]);

  const goBack = useCallback(() => {
    const prev = session.history.at(-1);
    if (!prev) return;
    setSession({ ...session, queue: prev.queue, missed: prev.missed, history: session.history.slice(0, -1) });
    setBack(false);
    setDeal((d) => d + 1);
    setRevealed(false);
  }, [session]);

  const restart = () => {
    setSession(newSession(session.topics));
    setBack(false);
    setDeal((d) => d + 1);
    setRevealed(false);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (picker || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === " ") { e.preventDefault(); flip(); }
      else if (e.key === "ArrowLeft") goBack();
      else if (e.key === "1") grade("incorrect");
      else if (e.key === "2") grade("almost");
      else if (e.key === "3") grade("correct");
      else if (e.key === "ArrowRight" || e.key === "Enter") {
        e.preventDefault();
        if (revealed) grade("correct");
        else flip();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [flip, grade, goBack, revealed, picker]);

  const chooseDeck = (key: string) => {
    if (key === CUSTOM && user.customDeck === null) setPicker({ previous: activeDeck });
    setDeck(key);
  };

  const total = session.topics.length;
  let face;
  if (!card && !total) face = { front: "No cards in your Custom deck at this level.\nPress Edit… to choose some." };
  else if (!card) face = { front: `Deck done!\n${total} cards, ${total - session.missed.size} right the first time.`, explanation: "Press Restart to go through the deck again." };
  else face = { front: card.name, formula: card.formula, explanation: card.explanation, latex: card.latex, nameLatex: card.name_latex };

  return (
    <div className="flash">
      <div className="row" style={{ gap: 8 }} data-tour="decks">
        {DECKS.map(([label, key]) => (
          <button key={key} data-tour={key === CUSTOM ? "custom" : undefined} className={activeDeck === key ? "checked" : ""} disabled={!enabled(key)} onClick={() => chooseDeck(key)}>
            {label}
          </button>
        ))}
        {activeDeck === CUSTOM && <button onClick={() => setPicker({ previous: CUSTOM })}>Edit…</button>}
      </div>
      <div className="row">
        <span>Mastered {total - session.queue.length} / {total}</span>
        <span className="grow" />
        <button onClick={restart}>Restart</button>
      </div>
      <FlipCard key={deal} card={face} back={back && !!card} onFlip={flip} />
      <div className="row" style={{ justifyContent: "center", gap: 16 }}>
        <button className="grade" disabled={!session.history.length} onClick={goBack}>Back</button>
        <button className="grade incorrect" disabled={!revealed} onClick={() => grade("incorrect")}>Incorrect</button>
        <button className="grade almost" disabled={!revealed} onClick={() => grade("almost")}>Almost</button>
        <button className="grade correct" disabled={!revealed} onClick={() => grade("correct")}>Correct</button>
        <button className="grade" disabled={!card || isUserCard(card)} onClick={() => navigate(topicPath(card.id))}>Info</button>
      </div>
      <div className="hint" style={{ textAlign: "center" }}>Space: flip    1: Incorrect    2: Almost    3 or →: Correct    ←: Back</div>
      {picker && (
        <DeckPicker
          builtin={builtin}
          level={level}
          selected={new Set(user.customDeck ?? [])}
          onOk={(ids) => {
            update({ customDeck: [...ids].sort() });
            setPicker(null);
          }}
          onCancel={() => {
            if (user.customDeck === null) setDeck(picker.previous === CUSTOM ? ALL : picker.previous);
            setPicker(null);
          }}
        />
      )}
    </div>
  );
}
