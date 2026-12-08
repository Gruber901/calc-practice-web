// Account sync. Signed out, everything lives in localStorage (userData.ts). Signed in:
//  - the first time this device signs in to an account, its guest data is merged in
//    (cards, quizzes and progress unioned, the newer profile wins field by field where set);
//  - after that the account is the truth, and is pulled again on every page load;
//  - every local change is pushed straight after it is saved (see the Remote below).
import type { Session } from "@supabase/supabase-js";
import type { Topic } from "./content";
import { supabase } from "./supabase";
import { EMPTY, HISTORY_CAP, cleanProgress, getUserData, replaceAll, setRemote, type QuizEntry, type UserData } from "./userData";

const OWNER_KEY = "calc-practice/owner"; // which account the local data already belongs to

type Status = { user: { id: string; email: string | null } | null; syncing: boolean; error: string | null };
let status: Status = { user: null, syncing: false, error: null };
const listeners = new Set<() => void>();
const setStatus = (s: Partial<Status>) => {
  status = { ...status, ...s };
  listeners.forEach((l) => l());
};
export const getStatus = () => status;
export const subscribeStatus = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};

interface Remote3 {
  profile: Partial<UserData> & { updatedAt?: string } | null;
  cards: Topic[];
  quizzes: QuizEntry[];
}

/** Guest data folded into what the account already has. Pure, so it is unit tested. */
export function mergeGuest(local: UserData, remote: Remote3): UserData {
  const p = remote.profile;
  const localNewer = !p?.updatedAt || local.updatedAt > p.updatedAt;
  const pick = <K extends keyof UserData>(k: K): UserData[K] => {
    const l = local[k], r = p?.[k] as UserData[K] | undefined;
    if (r === undefined || r === null) return l;
    if (l === null || l === EMPTY[k]) return r;
    return localNewer ? l : r;
  };
  const cards = new Map(remote.cards.map((c) => [c.id, c]));
  for (const c of local.userCards) if (!cards.has(c.id)) cards.set(c.id, c);
  const quizzes = new Map(remote.quizzes.map((q) => [q.date, q]));
  for (const q of local.quizHistory) quizzes.set(q.date, q);
  const quizHistory = [...quizzes.values()].sort((a, b) => a.date.localeCompare(b.date)).slice(-HISTORY_CAP);
  const lp = local.progress, rp = cleanProgress(p?.progress, remote.quizzes);
  const union = (a: string[], b: string[]) => [...new Set([...a, ...b])];
  return {
    level: pick("level"),
    customDeck: pick("customDeck"),
    lastLesson: pick("lastLesson"),
    tourSeen: local.tourSeen || !!p?.tourSeen,
    userCards: [...cards.values()],
    quizHistory,
    progress: { quiz: union(lp.quiz, rp.quiz), cards: union(lp.cards, rp.cards), lessonQs: union(lp.lessonQs, rp.lessonQs), seeded: true },
    updatedAt: localNewer ? local.updatedAt : p!.updatedAt!,
  };
}

async function pull(userId: string): Promise<Remote3> {
  const db = supabase!;
  const [prof, cards, quizzes] = await Promise.all([
    db.from("profiles").select("*").eq("user_id", userId).maybeSingle(),
    db.from("user_cards").select("card").eq("user_id", userId),
    db.from("quiz_entries").select("entry").eq("user_id", userId).order("taken_at"),
  ]);
  const err = prof.error ?? cards.error ?? quizzes.error;
  if (err) throw err;
  const row = prof.data;
  return {
    profile: row && {
      level: row.level,
      customDeck: row.custom_deck,
      lastLesson: row.last_lesson,
      tourSeen: row.tour_seen,
      progress: row.progress ?? undefined,
      updatedAt: row.updated_at,
    },
    cards: (cards.data ?? []).map((r) => r.card as Topic),
    quizzes: (quizzes.data ?? []).map((r) => r.entry as QuizEntry),
  };
}

const profileRow = (userId: string, d: UserData) => ({
  user_id: userId,
  level: d.level,
  custom_deck: d.customDeck,
  last_lesson: d.lastLesson,
  tour_seen: d.tourSeen,
  progress: d.progress,
  updated_at: d.updatedAt,
});
const cardRow = (userId: string, c: Topic) => ({ user_id: userId, id: c.id, card: c, updated_at: new Date().toISOString() });
const quizRow = (userId: string, q: QuizEntry) => ({ user_id: userId, taken_at: q.date, entry: q });

async function pushAll(userId: string, d: UserData) {
  const db = supabase!;
  const results = await Promise.all([
    db.from("profiles").upsert(profileRow(userId, d)),
    d.userCards.length ? db.from("user_cards").upsert(d.userCards.map((c) => cardRow(userId, c))) : null,
    d.quizHistory.length ? db.from("quiz_entries").upsert(d.quizHistory.map((q) => quizRow(userId, q))) : null,
  ]);
  const err = results.find((r) => r?.error)?.error;
  if (err) throw err;
}

/** Pushes each local change; failures show in the account menu and are retried by the next pull. */
function remoteFor(userId: string) {
  let cardIds = new Set(getUserData().userCards.map((c) => c.id));
  let quizDates = new Set(getUserData().quizHistory.map((q) => q.date));
  const run = (p: PromiseLike<{ error: unknown }>) =>
    Promise.resolve(p).then((r) => setStatus({ error: r.error ? "Couldn't save to your account" : null }));
  return {
    push(change: Partial<UserData>, d: UserData) {
      const db = supabase!;
      if ("level" in change || "customDeck" in change || "lastLesson" in change || "tourSeen" in change || "progress" in change)
        run(db.from("profiles").upsert(profileRow(userId, d)));
      if (change.userCards) {
        const now = new Set(d.userCards.map((c) => c.id));
        const gone = [...cardIds].filter((id) => !now.has(id));
        if (d.userCards.length) run(db.from("user_cards").upsert(d.userCards.map((c) => cardRow(userId, c))));
        if (gone.length) run(db.from("user_cards").delete().eq("user_id", userId).in("id", gone));
        cardIds = now;
      }
      if (change.quizHistory) {
        const fresh = d.quizHistory.filter((q) => !quizDates.has(q.date));
        if (fresh.length) run(db.from("quiz_entries").upsert(fresh.map((q) => quizRow(userId, q))));
        quizDates = new Set(d.quizHistory.map((q) => q.date));
      }
    },
  };
}

async function connect(session: Session | null) {
  if (!session) {
    setRemote(null);
    setStatus({ user: null, syncing: false });
    return;
  }
  const userId = session.user.id;
  setStatus({ user: { id: userId, email: session.user.email ?? null }, syncing: true, error: null });
  try {
    const remote = await pull(userId);
    const owner = localStorage.getItem(OWNER_KEY);
    let next: UserData;
    if (owner === userId) {
      next = remote.profile
        ? { ...EMPTY, ...remote.profile, userCards: remote.cards, quizHistory: remote.quizzes.slice(-HISTORY_CAP) } as UserData
        : getUserData(); // replaceAll's clean() fills in progress (and backfills it once)
    } else {
      // Guest data (or another account's leftovers, which signOut clears) joins the account.
      next = owner ? mergeGuest({ ...EMPTY }, remote) : mergeGuest(getUserData(), remote);
      await pushAll(userId, next);
      localStorage.setItem(OWNER_KEY, userId);
    }
    replaceAll(next);
    setRemote(remoteFor(userId));
    setStatus({ syncing: false });
  } catch (e) {
    console.warn("sync failed", e);
    setStatus({ syncing: false, error: "Couldn't reach your account; changes stay on this device for now" });
  }
}

let started = false;
/** Called once at startup: restores a saved session (or finishes a sign-in redirect). */
export function startSync() {
  if (!supabase || started) return;
  started = true;
  let current: string | null = null;
  supabase.auth.onAuthStateChange((event, session) => {
    const id = session?.user.id ?? null;
    if (event === "TOKEN_REFRESHED" || id === current) return;
    current = id;
    // Run outside the auth callback: supabase-js warns against awaiting its calls inside it.
    setTimeout(() => connect(session), 0);
  });
  // A finished sign-in redirect leaves ?code=…; drop it once supabase-js has read it.
  if (new URLSearchParams(window.location.search).has("code"))
    setTimeout(() => window.history.replaceState(null, "", window.location.pathname + window.location.hash), 0);
}

export async function signOut() {
  await supabase?.auth.signOut();
  localStorage.removeItem(OWNER_KEY);
  setRemote(null);
  replaceAll({ ...EMPTY }); // this device goes back to a fresh guest; the account keeps it all
}
