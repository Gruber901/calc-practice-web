// Everything the app remembers about the user: level, Custom deck, their own cards,
// quiz history and the last lesson opened. One store the screens read through
// `useUserData()`; it saves to localStorage, and when signed in it also syncs to
// Supabase (see sync.ts), which plugs in through `setRemote`.
import { useSyncExternalStore } from "react";
import { type LevelSetting, type Topic, normalizeLevel } from "./content";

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

export interface UserData {
  level: LevelSetting | null; // null until the user picks one (the app then shows everything, as Calc 2)
  customDeck: string[] | null; // null = never saved, so the first Custom click opens the picker
  userCards: Topic[];
  quizHistory: QuizEntry[];
  lastLesson: string | null;
  tourSeen: boolean;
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
  updatedAt: new Date(0).toISOString(),
};

/** What a remote backend gets told after each local change. */
export interface Remote {
  push(change: Partial<UserData>, data: UserData): void;
}

/** Fill in missing fields and turn an old "both" level into Calc 2. */
export function clean(d: Partial<UserData>): UserData {
  const out = { ...EMPTY, ...d };
  out.level = normalizeLevel(out.level);
  out.quizHistory = out.quizHistory.map((q) => ({ ...q, level: normalizeLevel(q.level) ?? "calc2" }));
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
  update({ quizHistory: [...data.quizHistory, entry].slice(-HISTORY_CAP) });
  return entry;
}
