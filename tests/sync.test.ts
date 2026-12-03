import { describe, expect, it } from "vitest";
import { mergeGuest } from "../src/lib/sync";
import { EMPTY, type QuizEntry, type UserData } from "../src/lib/userData";
import type { Topic } from "../src/lib/content";

const card = (id: string, name = id): Topic => ({ id, name, level: "calc1", category: "mine", user: true });
const quiz = (date: string): QuizEntry => ({ date, level: "calc2", units: ["Derivatives"], results: [] });

describe("mergeGuest", () => {
  it("adds guest cards and quizzes to the account's", () => {
    const local: UserData = { ...EMPTY, userCards: [card("user-a"), card("user-b", "local b")], quizHistory: [quiz("2026-01-02T00:00:00Z")] };
    const out = mergeGuest(local, { profile: null, cards: [card("user-b", "remote b"), card("user-c")], quizzes: [quiz("2026-01-01T00:00:00Z")] });
    expect(out.userCards.map((c) => c.id).sort()).toEqual(["user-a", "user-b", "user-c"]);
    expect(out.userCards.find((c) => c.id === "user-b")!.name).toBe("remote b"); // same id: the account's copy
    expect(out.quizHistory.map((q) => q.date)).toEqual(["2026-01-01T00:00:00Z", "2026-01-02T00:00:00Z"]);
  });

  it("keeps the account's settings unless the guest's are newer", () => {
    const remote = { profile: { level: "calc2" as const, customDeck: ["d1"], updatedAt: "2026-02-01T00:00:00Z" }, cards: [], quizzes: [] };
    const older: UserData = { ...EMPTY, level: "calc1", updatedAt: "2026-01-01T00:00:00Z" };
    expect(mergeGuest(older, remote).level).toBe("calc2");
    const newer: UserData = { ...EMPTY, level: "calc1", updatedAt: "2026-03-01T00:00:00Z" };
    expect(mergeGuest(newer, remote).level).toBe("calc1");
    // A guest who never chose a deck doesn't wipe the account's.
    expect(mergeGuest(newer, remote).customDeck).toEqual(["d1"]);
  });

  it("caps history at 200, keeping the newest", () => {
    const many = Array.from({ length: 150 }, (_, i) => quiz(new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString()));
    const more = Array.from({ length: 100 }, (_, i) => quiz(new Date(Date.UTC(2026, 1, 1, 0, i)).toISOString()));
    const out = mergeGuest({ ...EMPTY, quizHistory: more }, { profile: null, cards: [], quizzes: many });
    expect(out.quizHistory).toHaveLength(200);
    expect(out.quizHistory.at(-1)!.date).toBe(more.at(-1)!.date);
  });
});
