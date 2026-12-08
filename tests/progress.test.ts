import { describe, expect, it } from "vitest";
import { type Block, ContentStore, type Topic, store } from "../src/lib/content";
import { lessonDone, lessonQuestionIds, progressSummary } from "../src/lib/progress";
import { mergeGuest } from "../src/lib/sync";
import { EMPTY, type Progress, type QuizEntry, type UserData, clean } from "../src/lib/userData";

const q = (): Block => ({ type: "question", prompt: "p", choices: ["a", "b"], answer: 0 });
const questions = (n: number): Block[] => Array.from({ length: n }, q);

// Two Calc 1 lessons (6 and 10 questions) and one Calc 2 lesson (12), plus a few cards.
const content = new ContentStore(
  {
    "topics/derivatives.json": [
      { id: "d1", name: "D1", level: "calc1", category: "derivatives", latex: "x" },
      { id: "d2", name: "D2", level: "calc1", category: "derivatives", latex: "y" },
    ] as Topic[],
    "topics/techniques.json": [{ id: "t1", name: "T1", level: "calc2", category: "integrals", latex: "z" }] as Topic[],
    "topics/unit1_foundations.json": [{ id: "ref", name: "Ref", level: "calc1", latex: "r" }] as Topic[],
  },
  [
    { title: "Calc 1", level: "calc1", children: [{ title: "Six", lesson: "six" }, { title: "Ten", lesson: "ten" }] },
    { title: "Calc 2", level: "calc2", children: [{ title: "Twelve", lesson: "twelve" }] },
  ],
  {
    "lessons/six.json": { blocks: [{ type: "text", text: "hi" }, ...questions(6)] },
    "lessons/ten.json": { blocks: questions(10) },
    "lessons/twelve.json": { blocks: questions(12) },
  },
);

const user = (p: Partial<Progress>, extra: Partial<UserData> = {}): UserData =>
  ({ ...EMPTY, ...extra, progress: { quiz: [], cards: [], lessonQs: [], seeded: true, ...p } });
const ids = (lesson: string, n: number) => lessonQuestionIds(lesson, content).slice(0, n);
const row = (u: UserData, level: "calc1" | "calc2", key: string) => progressSummary(u, level, content).find((r) => r.key === key)!;

describe("progress", () => {
  it("numbers lesson questions like the quiz does", () => {
    expect(lessonQuestionIds("six", content)).toEqual(["six#1", "six#2", "six#3", "six#4", "six#5", "six#6"]);
  });

  it("needs 90% of a lesson's questions right", () => {
    expect(lessonDone("six", new Set(ids("six", 5)), content)).toBe(false);
    expect(lessonDone("six", new Set(ids("six", 6)), content)).toBe(true);
    expect(lessonDone("ten", new Set(ids("ten", 8)), content)).toBe(false);
    expect(lessonDone("ten", new Set(ids("ten", 9)), content)).toBe(true);
    expect(lessonDone("twelve", new Set(ids("twelve", 10)), content)).toBe(false);
    expect(lessonDone("twelve", new Set(ids("twelve", 11)), content)).toBe(true);
  });

  it("totals follow the level", () => {
    const u = user({});
    expect(row(u, "calc1", "lessons").total).toBe(2);
    expect(row(u, "calc2", "lessons").total).toBe(3);
    expect(row(u, "calc1", "cards").total).toBe(2); // reference cards left out
    expect(row(u, "calc2", "cards").total).toBe(3);
    expect(row(u, "calc1", "quiz").total).toBe(6 + 10 + 2);
    expect(row(u, "calc2", "quiz").total).toBe(6 + 10 + 12 + 3);
  });

  it("counts own cards and ignores ids that no longer exist", () => {
    const mine: Topic = { id: "user-a", name: "Mine", level: "calc1", category: "mine", user: true };
    const u = user({ cards: ["d1", "user-a", "user-gone"] }, { userCards: [mine] });
    expect(row(u, "calc1", "cards")).toMatchObject({ done: 2, total: 3 });
  });

  it("counts lessons and quiz questions done", () => {
    const u = user({ lessonQs: [...ids("six", 6), ...ids("ten", 3)], quiz: ["six#1", "card:d1", "card:t1"] });
    expect(row(u, "calc1", "lessons").done).toBe(1);
    expect(row(u, "calc1", "quiz").done).toBe(2); // card:t1 is Calc 2
    expect(row(u, "calc2", "quiz").done).toBe(3);
  });

  it("fills the quiz list from past quizzes once, and not again after a reset", () => {
    const history: QuizEntry[] = [{
      date: "2026-01-01T00:00:00Z", level: "calc2", units: [],
      results: [
        { question_id: "six#1", topic_ids: [], unit: "U", correct: true },
        { question_id: "six#2", topic_ids: [], unit: "U", correct: false },
      ],
    }];
    expect(clean({ quizHistory: history }).progress).toMatchObject({ quiz: ["six#1"], seeded: true });
    const reset = clean({ quizHistory: history, progress: { quiz: [], cards: [], lessonQs: [], seeded: true } });
    expect(reset.progress.quiz).toEqual([]);
  });

  it("merges guest progress into the account's", () => {
    const local = user({ quiz: ["a"], cards: ["d1"], lessonQs: ["six#1"] });
    const out = mergeGuest(local, {
      profile: { progress: { quiz: ["b"], cards: ["d1", "d2"], lessonQs: [], seeded: true } },
      cards: [], quizzes: [],
    });
    expect(out.progress.quiz.sort()).toEqual(["a", "b"]);
    expect(out.progress.cards.sort()).toEqual(["d1", "d2"]);
    expect(out.progress.lessonQs).toEqual(["six#1"]);
  });

  it("works on the real content", () => {
    const [lessons, cards, quiz] = progressSummary(user({}), "calc2", store());
    expect(lessons.total).toBeGreaterThan(0);
    expect(cards.total).toBeGreaterThan(0);
    expect(quiz.total).toBeGreaterThan(lessons.total);
  });
});
