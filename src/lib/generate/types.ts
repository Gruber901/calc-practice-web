// What a generator makes: a problem with its answer and worked steps.
import type { CheckOptions } from "../check";
import type { Level } from "../content";
import type { Rng, Step } from "../quiz";

export interface Problem {
  prompt: string; // text with $math$
  topicIds: string[]; // real card ids, main one first (its lesson is the "Open lesson" link)
  steps: Step[];
  feedback?: string;
  /** Free response: the answer's LaTeX and how to compare. */
  expr?: CheckOptions & { answer: string };
  /** Multiple choice: the right one first (the quiz shuffles them). */
  choices?: string[];
  /** For the tests: what the answer is, so it can be checked independently. */
  check?: { op: "derivative"; f: string } | { op: "antiderivative"; f: string } | { op: "integral"; f: string; from: number; to: number } | { op: "sum"; term: string; from: number };
}

export interface Generator {
  kind: string; // in the question id: "gen:<kind>:<seed>"
  unit: string; // the Quiz unit it belongs to
  level: Level;
  topicIds: string[]; // every card it can tag
  make(rng: Rng): Problem;
}

/** f with domain for checking when it has ln or √ of x. */
export const POSITIVE: [number, number] = [0.2, 4];
