// Series problems: sums of geometric series (typed), converges/diverges and "which test"
// (multiple choice, the right choice first; the quiz shuffles them).
import type { Rng } from "../quiz";
import { int, nonzero, pick } from "./rng";
import { R, Rat, term } from "./tex";
import type { Generator, Problem } from "./types";

const sigma = (from: number, an: string) => `\\displaystyle\\sum_{n=${from}}^{\\infty} ${an}`;
const CONVERGES = "Converges";
const DIVERGES = "Diverges";
const verdict = (converges: boolean) => (converges ? [CONVERGES, DIVERGES] : [DIVERGES, CONVERGES]);
const paren = (r: Rat) => (r.n < 0 || !r.isInt() ? `\\left(${r.tex()}\\right)` : r.tex());

/** n^p as written in a denominator: "n", "\sqrt{n}", "n^{2}", "n^{3/2}". */
function npow(p: Rat): string {
  if (p.isOne()) return "n";
  if (p.eq(R(1, 2))) return "\\sqrt{n}";
  if (p.eq(R(1, 3))) return "\\sqrt[3]{n}";
  return p.isInt() ? `n^{${p.n}}` : `n^{${p.n}/${p.d}}`;
}
const pTex = (p: Rat) => (p.isInt() ? `${p.n}` : `\\frac{${p.n}}{${p.d}}`);

// --- Series unit: geometric sums, and the nth-term test ---

function geometricSum(rng: Rng): Problem {
  const q = int(rng, 2, 6);
  const r = R(nonzero(rng, q - 1), q);
  const c = R(nonzero(rng, 6));
  const from = int(rng, 0, 1);
  const an = rng() < 0.5 && r.n === 1 ? `${c.n < 0 ? "-" : ""}\\frac{${c.abs().tex()}}{${r.d}^{n}}` : term(c, `${paren(r)}^{n}`);
  const first = c.mul(r.pow(from));
  const value = first.div(R(1).sub(r));
  return {
    prompt: `Find the sum of $${sigma(from, an)}$.`,
    topicIds: ["series-geometric"],
    steps: [
      { rule: "A geometric series: each term is the one before times $r$.", latex: `a = ${first.tex()},\\quad r = ${r.tex()}`, topicId: "series-geometric" },
      { rule: "$|r| < 1$, so it converges to $\\frac{a}{1 - r}$ (a is the first term).", latex: `\\frac{${first.tex()}}{1 - ${paren(r)}} = ${value.tex()}`, topicId: "series-geometric" },
    ],
    expr: { answer: value.tex(), vars: [] },
    check: { op: "sum", term: an, from },
  };
}

function nthTerm(rng: Rng): Problem {
  const [a, b, c, d] = [int(rng, 1, 5), int(rng, -3, 5), int(rng, 1, 5), int(rng, 1, 6)];
  const top = b === 0 ? term(a, "n") : `${term(a, "n")} ${b < 0 ? "-" : "+"} ${Math.abs(b)}`;
  const an = `\\frac{${top}}{${term(c, "n")} + ${d}}`;
  const L = R(a, c);
  return {
    prompt: `Does $${sigma(1, an)}$ converge or diverge?`,
    choices: verdict(false),
    topicIds: ["series-divergence-test"],
    feedback: `The terms go to $${L.tex()}$, not $0$, so it diverges by the $n$th-term test.`,
    steps: [
      { rule: "Check the terms first: for large $n$ only the leading terms matter.", latex: `\\lim_{n\\to\\infty} ${an} = ${L.tex()}`, topicId: "series-divergence-test" },
      { rule: "The terms don't go to $0$, so the series diverges ($n$th-term test).", latex: "", topicId: "series-divergence-test" },
    ],
  };
}

function geometricTest(rng: Rng): Problem {
  const q = int(rng, 2, 5);
  const conv = rng() < 0.5;
  const rr = conv ? R(nonzero(rng, q - 1), q) : R((q + int(rng, 0, 3)) * pick(rng, [1, -1]), q);
  const an = `${paren(rr)}^{n}`;
  return {
    prompt: `Does $${sigma(1, an)}$ converge or diverge?`,
    choices: verdict(conv),
    topicIds: ["series-geometric"],
    feedback: `Geometric with $r = ${rr.tex()}$: it converges only when $|r| < 1$.`,
    steps: [
      { rule: "A geometric series converges exactly when $|r| < 1$.", latex: `r = ${rr.tex()},\\quad |r| ${conv ? "<" : "\\ge"} 1`, topicId: "series-geometric" },
      { rule: conv ? "So it converges." : "So it diverges.", latex: "" },
    ],
  };
}

export const seriesSums: Generator = {
  kind: "geo",
  unit: "Series",
  level: "calc2",
  topicIds: ["series-geometric", "series-divergence-test"],
  make: (rng) => pick(rng, [geometricSum, geometricSum, geometricSum, nthTerm, geometricTest])(rng),
};

// --- Convergence Tests unit ---

interface Family {
  an: string;
  converges: boolean;
  test: string; // a choice in "which test"
  topic: string;
  why: string; // feedback
  steps: Problem["steps"];
}

const TESTS = { geometric: "Geometric series", p: "p-series", ratio: "Ratio test", alternating: "Alternating series test" };

function pSeries(rng: Rng): Family {
  const p = pick(rng, [R(1, 2), R(2, 3), R(1), R(3, 2), R(2), R(3), R(5, 4), R(4, 5)]);
  const c = int(rng, 1, 5);
  const an = `\\frac{${c}}{${npow(p)}}`;
  const conv = p.value > 1;
  return {
    an, converges: conv, test: TESTS.p, topic: "series-p-series",
    why: `A $p$-series with $p = ${pTex(p)}$: it converges only when $p > 1$.`,
    steps: [
      { rule: "A constant times $\\frac{1}{n^p}$: a $p$-series.", latex: `p = ${pTex(p)}`, topicId: "series-p-series" },
      { rule: `$p ${conv ? ">" : "\\le"} 1$, so it ${conv ? "converges" : "diverges"}.`, latex: "", topicId: "series-p-series" },
    ],
  };
}

function ratioSeries(rng: Rng): Family {
  const r = int(rng, 2, 5);
  const k = int(rng, 1, 3);
  const kind = pick(rng, ["fact-top", "fact-bottom", "power-top", "power-bottom"] as const);
  const table = {
    "fact-top": { an: `\\frac{n!}{${r}^{n}}`, ratio: `\\frac{n+1}{${r}}`, L: "\\infty", conv: false },
    "fact-bottom": { an: `\\frac{${r}^{n}}{n!}`, ratio: `\\frac{${r}}{n+1}`, L: "0", conv: true },
    "power-top": { an: `\\frac{n^{${k}}}{${r}^{n}}`, ratio: `\\frac{1}{${r}}\\left(\\frac{n+1}{n}\\right)^{${k}}`, L: `\\frac{1}{${r}}`, conv: true },
    "power-bottom": { an: `\\frac{${r}^{n}}{n^{${k}}}`, ratio: `${r}\\left(\\frac{n}{n+1}\\right)^{${k}}`, L: `${r}`, conv: false },
  }[kind];
  const factorial = kind.startsWith("fact");
  return {
    an: table.an, converges: table.conv, test: TESTS.ratio, topic: "series-ratio-test",
    why: `Ratio test: $\\left|\\frac{a_{n+1}}{a_n}\\right| \\to ${table.L}$, which is ${table.conv ? "less than 1, so it converges" : "more than 1, so it diverges"}.`,
    steps: [
      { rule: `${factorial ? "Factorials" : "A power of $n$ against an exponential"}: use the ratio test.`, latex: `\\left|\\frac{a_{n+1}}{a_n}\\right| = ${table.ratio}`, topicId: factorial ? "series-factorial-ratio" : "series-ratio-test" },
      { rule: `The limit is $L = ${table.L}$, ${table.conv ? "less than 1: converges" : "more than 1: diverges"}.`, latex: `L = ${table.L}`, topicId: "series-ratio-test" },
    ],
  };
}

function alternating(rng: Rng): Family {
  const p = pick(rng, [R(1, 2), R(1), R(1, 3), R(2, 3)]);
  const an = `\\frac{(-1)^{n}}{${npow(p)}}`;
  return {
    an, converges: true, test: TESTS.alternating, topic: "series-ast",
    why: `The signs alternate and $\\frac{1}{${npow(p)}}$ decreases to $0$, so it converges by the alternating series test (only conditionally: $p = ${pTex(p)} \\le 1$).`,
    steps: [
      { rule: "The signs alternate: try the alternating series test.", latex: `b_n = \\frac{1}{${npow(p)}}`, topicId: "series-ast" },
      { rule: "$b_n$ decreases and goes to $0$, so the series converges.", latex: `\\lim_{n\\to\\infty} \\frac{1}{${npow(p)}} = 0`, topicId: "series-ast" },
    ],
  };
}

function geometricFamily(rng: Rng): Family {
  const q = int(rng, 2, 5);
  const conv = rng() < 0.6;
  const r = conv ? R(int(rng, 1, q - 1), q) : R(q + int(rng, 1, 3), q);
  const an = `${term(int(rng, 1, 4), `${paren(r)}^{n}`)}`;
  return {
    an, converges: conv, test: TESTS.geometric, topic: "series-geometric",
    why: `Geometric with $r = ${r.tex()}$: it converges only when $|r| < 1$.`,
    steps: [
      { rule: "A constant times $r^n$: a geometric series.", latex: `r = ${r.tex()}`, topicId: "series-geometric" },
      { rule: `$|r| ${conv ? "<" : "\\ge"} 1$, so it ${conv ? "converges" : "diverges"}.`, latex: "" },
    ],
  };
}

export const convergence: Generator = {
  kind: "conv",
  unit: "Convergence Tests",
  level: "calc2",
  topicIds: ["series-p-series", "series-ratio-test", "series-factorial-ratio", "series-ast"],
  make: (rng) => {
    const f = pick(rng, [pSeries, pSeries, ratioSeries, ratioSeries, alternating])(rng);
    return {
      prompt: `Does $${sigma(1, f.an)}$ converge or diverge?`,
      choices: verdict(f.converges),
      topicIds: [f.topic],
      feedback: f.why,
      steps: f.steps,
    };
  },
};

export const whichTest: Generator = {
  kind: "test",
  unit: "Convergence Tests",
  level: "calc2",
  topicIds: ["series-strategy", "series-p-series", "series-ratio-test", "series-factorial-ratio", "series-ast", "series-geometric"],
  make: (rng) => {
    const f = pick(rng, [pSeries, ratioSeries, alternating, geometricFamily])(rng);
    const others = Object.values(TESTS).filter((t) => t !== f.test);
    return {
      prompt: `Which test settles most directly whether $${sigma(1, f.an)}$ converges?`,
      choices: [f.test, ...others],
      topicIds: ["series-strategy", f.topic],
      feedback: f.why,
      steps: [{ rule: "Match the form of the terms to a test.", latex: `a_n = ${f.an}`, topicId: "series-strategy" }, ...f.steps],
    };
  },
};
