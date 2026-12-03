import { describe, expect, it } from "vitest";
import { LEVEL_LABELS, levelIncludes, normalizeLevel, store } from "../src/lib/content";
import { buildQuiz } from "../src/lib/quiz";
import { clean, currentLevel, EMPTY } from "../src/lib/userData";

describe("levels", () => {
  it("has only Calc 1 and Calc 2", () => {
    expect(Object.keys(LEVEL_LABELS)).toEqual(["calc1", "calc2"]);
  });

  it("Calc 1 is calc1 only; Calc 2 is everything", () => {
    expect(levelIncludes("calc1", "calc1")).toBe(true);
    expect(levelIncludes("calc1", "calc2")).toBe(false);
    expect(levelIncludes("calc2", "calc1")).toBe(true);
    expect(levelIncludes("calc2", "calc2")).toBe(true);
  });

  it("reads an old saved 'both' as Calc 2", () => {
    expect(normalizeLevel("both")).toBe("calc2");
    expect(normalizeLevel("nonsense")).toBeNull();
    const d = clean({ ...EMPTY, level: "both" as never, quizHistory: [{ date: "2026-01-01T00:00:00Z", level: "both" as never, units: [], results: [] }] });
    expect(d.level).toBe("calc2");
    expect(d.quizHistory[0].level).toBe("calc2");
  });

  it("shows everything before a level is picked", () => {
    expect(currentLevel({ ...EMPTY })).toBe("calc2");
  });

  it("Calc 2 quizzes draw from both levels", () => {
    const qs = buildQuiz(store().units, 500, "calc2");
    expect(new Set(qs.map((q) => q.level))).toEqual(new Set(["calc1", "calc2"]));
    expect(buildQuiz(store().units, 500, "calc1").every((q) => q.level === "calc1")).toBe(true);
  });
});
