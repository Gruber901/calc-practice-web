// Flashcards the user writes (port of app/user_cards.py). Stored in the user-data store.
import type { Topic } from "./content";
import { texError } from "./math";
import { UNICODE_TEX } from "./mathSymbols";
import { getUserData, update } from "./userData";

export const CATEGORY = "mine";

const ESCAPES: Record<string, string> = {
  "\\": "\\backslash ", "{": "\\{", "}": "\\}", $: "\\$", "%": "\\%",
  "#": "\\#", "&": "\\&", _: "\\_", " ": "\\ ",
};

/** The front drawn in the math font (e.g. "Area of π" → \mathrm{Area\ of\ }\pi), or "" if it can't be drawn. */
export function frontLatex(name: string): string {
  name = name.trim();
  if (!name) return "";
  const parts: string[] = [];
  let run = "";
  for (const ch of name) {
    if (ch in UNICODE_TEX) {
      if (run) {
        parts.push("\\mathrm{" + run + "}");
        run = "";
      }
      parts.push(UNICODE_TEX[ch] + " ");
    } else run += ESCAPES[ch] ?? ch;
  }
  if (run) parts.push("\\mathrm{" + run + "}");
  const tex = parts.join("").trim();
  return texError(tex) ? "" : tex;
}

export function isUserCard(card: Topic): boolean {
  return !!card.user;
}

function makeCard(id: string, front: string, answer: string, isMath: boolean, note: string): Topic {
  const card: Topic = {
    id, name: front.trim(), name_latex: frontLatex(front), formula: answer.trim(),
    explanation: note.trim(), category: CATEGORY, user: true, level: "calc1",
  };
  if (isMath) card.latex = answer.trim();
  return card;
}

export function load(): Topic[] {
  return getUserData().userCards;
}

export function add(front: string, answer: string, isMath: boolean, note = ""): Topic {
  const cards = load();
  const ids = new Set(cards.map((c) => c.id));
  let id: string;
  do id = "user-" + crypto.randomUUID().replace(/-/g, "").slice(0, 8);
  while (ids.has(id));
  const card = makeCard(id, front, answer, isMath, note);
  update({ userCards: [...cards, card] });
  return card;
}

export function edit(id: string, front: string, answer: string, isMath: boolean, note = ""): Topic {
  const card = makeCard(id, front, answer, isMath, note);
  update({ userCards: load().map((c) => (c.id === id ? card : c)) });
  return card;
}

export function remove(id: string) {
  update({ userCards: load().filter((c) => c.id !== id) });
}
