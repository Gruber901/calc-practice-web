// Generated problems for "Type your answer" quizzes: endless, seeded, with worked steps.
import { type ContentStore, type LevelSetting, levelIncludes, store } from "../content";
import { type BuildOptions, type Question, type Rng, GENERATED_PREFIX, buildQuiz } from "../quiz";
import { derivatives } from "./derivatives";
import { byParts, definiteIntegrals, integrals } from "./integrals";
import { newSeed, seeded } from "./rng";
import { convergence, seriesSums, whichTest } from "./series";
import type { Generator, Problem } from "./types";

export type { Generator, Problem } from "./types";

export const GENERATORS: Generator[] = [derivatives, integrals, definiteIntegrals, byParts, seriesSums, convergence, whichTest];

const byKind = new Map(GENERATORS.map((g) => [g.kind, g]));

/** The units that have generated problems, in Quiz order. */
export function generatedUnits(content: ContentStore = store()): string[] {
  const have = new Set(GENERATORS.map((g) => g.unit));
  return content.units.filter((u) => have.has(u));
}

export function generatorsFor(units: Iterable<string>, level: LevelSetting): Generator[] {
  const us = new Set(units);
  return GENERATORS.filter((g) => us.has(g.unit) && levelIncludes(level, g.level));
}

export function problem(gen: Generator, seed: number): Problem {
  return gen.make(seeded(seed));
}

export function toQuestion(gen: Generator, seed: number, content: ContentStore = store()): Question {
  const p = problem(gen, seed);
  return {
    id: `${GENERATED_PREFIX}${gen.kind}:${seed}`,
    unit: gen.unit,
    level: gen.level,
    prompt: p.prompt,
    kind: p.expr ? "expr" : "choice",
    choices: p.choices ?? [],
    answer: p.choices ? 0 : -1,
    expr: p.expr,
    steps: p.steps,
    feedback: p.feedback ?? "",
    source: "generated",
    topicIds: p.topicIds,
    lessonId: p.topicIds.map((t) => content.topicLesson.get(t)).find((l) => l && content.lessonExists(l)) ?? null,
  };
}

/** Rebuild a generated question from its id ("gen:deriv:12345"), or null. */
export function fromId(id: string): Question | null {
  const m = /^gen:([a-z-]+):(\d+)$/.exec(id);
  const gen = m && byKind.get(m[1]);
  return gen ? toQuestion(gen, Number(m![2])) : null;
}

/** `count` new problems spread over the generators for `units`, no two alike. */
export function generatedPool(units: Iterable<string>, level: LevelSetting, count: number, rng: Rng = Math.random): Question[] {
  const gens = generatorsFor(units, level);
  const out: Question[] = [];
  const seen = new Set<string>();
  for (let i = 0; out.length < count && i < count * 3 && gens.length; i++) {
    const q = toQuestion(gens[i % gens.length], newSeed(rng));
    if (!seen.has(q.prompt)) {
      seen.add(q.prompt);
      out.push(q);
    }
  }
  return out;
}

/** A "Type your answer" quiz: `length` generated problems; weak topics come up more often. */
export function generateQuiz(units: string[], length: number, level: LevelSetting, opts: Omit<BuildOptions, "questions"> = {}): Question[] {
  const pool = generatedPool(units, level, length * 4, opts.rng);
  return buildQuiz(units, length, level, { ...opts, questions: pool });
}
