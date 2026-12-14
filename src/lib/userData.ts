// Everything the app remembers about the user: level, Custom deck, their own cards,
// quiz history, the last lesson opened and progress (what they've got right). One store the screens read through
// `useUserData()`; it saves to localStorage, and when signed in it also syncs to
// Supabase (see sync.ts), which plugs in through `setRemote`.
import { useSyncExternalStore } from "react";
import { type LevelSetting, type Topic, normalizeLevel } from "./content";
import { tourActive } from "./tour";

export interface QuizResult {
  question_id: string;
  topic_ids: string[];
  unit: string;
  correct: boolean;
}

export interface QuizEntry {
  date: string; // ISO time
  level: LevelSetting;
  units: string[];
  results: QuizResult[];
}

/** What counts toward Home's progress bars. Ids only ever get added (until a reset). */
export interface Progress {
  quiz: string[]; // question ids answered correctly on the Quiz tab
  cards: string[]; // flashcard ids graded Correct
  lessonQs: string[]; // lesson question ids ("<lessonId>#<n>") answered right in Learn
  seeded: boolean; // the quiz list has been filled from quizHistory once
}
export type ProgressKind = "quiz" | "cards" | "lessonQs";

export interface UserData {
  level: LevelSetting | null; // null until the user picks one (the app then shows everything, as Calc 2)
  customDeck: string[] | null; // null = never saved, so the first Custom click opens the picker
  userCards: Topic[];
  quizHistory: QuizEntry[];
  lastLesson: string | null;
  tourSeen: boolean;
  progress: Progress;
  updatedAt: string; // newest change, used when merging guest data into an account
}

export const HISTORY_CAP = 200;
const KEY = "calc-practice/user-data";

export const EMPTY: UserData = {
  level: null,
  customDeck: null,
  userCards: [],
  quizHistory: [],
  lastLesson: null,
  tourSeen: false,
  progress: { quiz: [], cards: [], lessonQs: [], seeded: true }, // nothing to backfill; clean() checks the saved value
  updatedAt: new Date(0).toISOString(),
};

/** What a remote backend gets told after each local change. */
export interface Remote {
  push(change: Partial<UserData>, data: UserData): void;
}

// Generated problems ("gen:…") aren't in the progress totals and would grow the list forever;
// their results still go into quizHistory, where weak topics learn from them.
const correctIds = (entries: QuizEntry[]) =>
  entries.flatMap((q) => q.results.filter((r) => r.correct && !r.question_id.startsWith("gen:")).map((r) => r.question_id));
const union = (a: string[], b: Iterable<string>) => [...new Set([...a, ...b])];

// Saved data comes from localStorage and, when signed in, from the account, where anyone can
// write their own rows through the API. So only well-formed values are kept: a bad one is
// dropped instead of breaking the screens that read it.
const isStr = (v: unknown): v is string => typeof v === "string";
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter(isStr) : []);
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** A user card with the fields the app draws, each of the right type. */
export function isCard(c: unknown): c is Topic {
  if (!isObj(c) || !isStr(c.id) || !isStr(c.name)) return false;
  for (const k of ["name_latex", "category", "formula", "explanation", "video", "source"])
    if (c[k] !== undefined && !isStr(c[k])) return false;
  if (c.latex !== undefined && !isStr(c.latex) && !(Array.isArray(c.latex) && c.latex.every(isStr))) return false;
  return true;
}

/** A quiz history entry with its results well-formed (bad results are dropped). */
export function cleanQuizEntry(q: unknown): QuizEntry | null {
  if (!isObj(q) || !isStr(q.date) || !Array.isArray(q.results)) return null;
  const results = q.results.filter((r): r is QuizResult =>
    isObj(r) && isStr(r.question_id) && isStr(r.unit) && typeof r.correct === "boolean" && Array.isArray(r.topic_ids))
    .map((r) => ({ ...r, topic_ids: strings(r.topic_ids) }));
  return { ...q, units: strings(q.units), results, level: normalizeLevel(q.level) ?? "calc2" } as QuizEntry;
}

/** Missing fields filled in; the quiz list starts from past quizzes' correct answers. */
export function cleanProgress(p: Partial<Progress> | null | undefined, history: QuizEntry[]): Progress {
  const out: Progress = { quiz: strings(p?.quiz), cards: strings(p?.cards), lessonQs: strings(p?.lessonQs), seeded: !!p?.seeded };
  if (!out.seeded) return { ...out, quiz: union(out.quiz, correctIds(history)), seeded: true };
  return out;
}

/** Fill in missing fields and turn an old "both" level into Calc 2. */
export function clean(d: Partial<UserData>): UserData {
  const out = { ...EMPTY, ...d };
  out.level = normalizeLevel(out.level);
  out.customDeck = Array.isArray(out.customDeck) ? strings(out.customDeck) : null;
  out.lastLesson = isStr(out.lastLesson) ? out.lastLesson : null;
  out.tourSeen = out.tourSeen === true;
  out.userCards = Array.isArray(out.userCards) ? out.userCards.filter(isCard) : [];
  out.quizHistory = (Array.isArray(out.quizHistory) ? out.quizHistory : []).map(cleanQuizEntry).filter((q): q is QuizEntry => q !== null);
  out.progress = cleanProgress(d.progress, out.quizHistory);
  return out;
}

function readLocal(): UserData {
  try {
    const raw = typeof localStorage !== "undefined" ? localStorage.getItem(KEY) : null;
    return raw ? clean(JSON.parse(raw)) : { ...EMPTY };
  } catch {
    return { ...EMPTY };
  }
}

let data: UserData = readLocal();
let remote: Remote | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

function writeLocal() {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* private mode or full storage: keep working in memory */
  }
}

export function getUserData(): UserData {
  return data;
}

/** Apply a change made by the user: saved locally and pushed to the account if signed in. */
export function update(change: Partial<UserData>) {
  data = { ...data, ...change, updatedAt: new Date().toISOString() };
  writeLocal();
  emit();
  remote?.push(change, data);
}

/** Replace everything (used by sync when the account's data arrives). */
export function replaceAll(next: UserData) {
  data = clean(next);
  writeLocal();
  emit();
}

export function setRemote(r: Remote | null) {
  remote = r;
}

export function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function useUserData(): UserData {
  return useSyncExternalStore(subscribe, getUserData, getUserData);
}

// --- small helpers the screens use ---
export function currentLevel(d: UserData = data): LevelSetting {
  return d.level ?? "calc2";
}

export function setLevel(level: LevelSetting) {
  update({ level });
}

export function saveQuiz(level: LevelSetting, units: string[], results: QuizResult[], now = new Date()): QuizEntry {
  const entry: QuizEntry = { date: now.toISOString(), level, units: [...units], results: [...results] };
  if (tourActive()) return entry;
  update({
    quizHistory: [...data.quizHistory, entry].slice(-HISTORY_CAP),
    progress: { ...data.progress, quiz: union(data.progress.quiz, correctIds([entry])) },
  });
  return entry;
}

/** Count these ids as done (Flashcards "Correct", a lesson question answered right). */
export function markProgress(kind: ProgressKind, ids: string[]) {
  if (tourActive()) return;
  const have = new Set(data.progress[kind]);
  if (ids.every((id) => have.has(id))) return;
  update({ progress: { ...data.progress, [kind]: union(data.progress[kind], ids) } });
}

/** Clear progress only (quiz history and cards stay); seeded so old quizzes don't refill it. */
export function resetProgress() {
  update({ progress: { quiz: [], cards: [], lessonQs: [], seeded: true } });
}
