import { describe, expect, it } from "vitest";
import { type Question, checkAnswers, grade, reshuffle, shuffleChoices } from "../src/lib/quiz";
import { getUserData, saveQuiz } from "../src/lib/userData";
import { seeded } from "../src/lib/generate/rng";

const choice: Question = {
  id: "lesson#1", unit: "Derivatives", level: "calc1", prompt: "p", choices: ["a", "b", "c"], answer: 1,
  feedback: "", source: "lesson", topicIds: [], lessonId: "lesson",
};
const expr: Question = {
  id: "gen:deriv:1", unit: "Derivatives", level: "calc1", prompt: "Find $f'(x)$ if $f(x) = x^3$.", kind: "expr",
  choices: [], answer: -1, expr: { answer: "3x^{2}" }, feedback: "", source: "generated", topicIds: ["d-power"], lessonId: null,
};
const anti: Question = { ...expr, id: "gen:int:2", expr: { answer: "\\frac{x^{4}}{4} + C", constant: true } };

describe("grading mixed answer kinds", () => {
  it("checks typed answers and grades them with the choices", async () => {
    const questions = [choice, expr, expr, anti, expr];
    const answers = [1, "3x^2", "x^3", "\\frac14x^4+7", null];
    const verdicts = await checkAnswers(questions, answers);
    expect(verdicts).toEqual([null, "right", "wrong", "right", null]);
    expect(grade(questions, answers, verdicts).map((r) => r.correct)).toEqual([true, true, false, true, false]);
  });

  it("marks an unreadable answer wrong", async () => {
    const verdicts = await checkAnswers([expr], ["3x^{"]);
    expect(verdicts).toEqual(["unparsable"]);
    expect(grade([expr], ["3x^{"], verdicts)[0].correct).toBe(false);
  });

  it("doesn't check anything when there are no typed answers", async () => {
    expect(await checkAnswers([choice, expr], [0, ""])).toEqual([null, null]);
  });

  it("leaves typed questions alone when shuffling choices", () => {
    expect(shuffleChoices(expr, seeded(1))).toEqual(expr);
    expect(reshuffle([expr, choice], seeded(1)).find((q) => q.id === expr.id)).toEqual(expr);
  });
});

describe("saveQuiz", () => {
  it("keeps generated ids out of progress but in the history", () => {
    const before = getUserData().quizHistory.length;
    const results = grade([choice, expr], [1, "3x^2"], [null, "right"]);
    saveQuiz("calc1", ["Derivatives"], results);
    const data = getUserData();
    expect(data.quizHistory).toHaveLength(before + 1);
    expect(data.quizHistory.at(-1)!.results.map((r) => r.question_id)).toEqual(["lesson#1", "gen:deriv:1"]);
    expect(data.progress.quiz).toContain("lesson#1");
    expect(data.progress.quiz).not.toContain("gen:deriv:1");
  });
});
