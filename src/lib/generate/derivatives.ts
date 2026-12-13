// Derivative problems: power sums, basic functions, product, quotient and chain rule.
import type { Rng, Step } from "../quiz";
import { int, nonzero, pick, shuffled } from "./rng";
import { type Poly, R, hasOddPowers, poly, polyDeriv, polyNice, polyTex, sum, term, tidy, times, xpow } from "./tex";
import { type Generator, type Problem, POSITIVE } from "./types";

/** "\sin x" for a single letter, "\sin(3x+1)" otherwise. */
export const arg = (u: string) => (/^[a-z]$/.test(u) ? ` ${u}` : `(${u})`);

/** A function the rules know: g(u) and g'(u), which is `sign·body(u)` or `sign/over(u)`. */
export interface Basic {
  key: string;
  topic: string; // the derivative card
  f: (u: string) => string;
  sign: 1 | -1;
  body?: (u: string) => string;
  over?: (u: string) => string;
  rule: string; // text with $math$
}

export const BASICS: Record<string, Basic> = {
  sin: { key: "sin", topic: "d-sin", f: (u) => `\\sin${arg(u)}`, sign: 1, body: (u) => `\\cos${arg(u)}`, rule: "$\\frac{d}{dx}\\sin x = \\cos x$" },
  cos: { key: "cos", topic: "d-cos", f: (u) => `\\cos${arg(u)}`, sign: -1, body: (u) => `\\sin${arg(u)}`, rule: "$\\frac{d}{dx}\\cos x = -\\sin x$" },
  exp: { key: "exp", topic: "d-exp", f: (u) => `e^{${u}}`, sign: 1, body: (u) => `e^{${u}}`, rule: "$\\frac{d}{dx}e^x = e^x$" },
  tan: { key: "tan", topic: "d-tan", f: (u) => `\\tan${arg(u)}`, sign: 1, body: (u) => `\\sec^{2}${arg(u)}`, rule: "$\\frac{d}{dx}\\tan x = \\sec^2 x$" },
  ln: { key: "ln", topic: "d-ln", f: (u) => `\\ln${arg(u)}`, sign: 1, over: (u) => u, rule: "$\\frac{d}{dx}\\ln x = \\frac{1}{x}$" },
  sqrt: { key: "sqrt", topic: "d-power", f: (u) => `\\sqrt{${u}}`, sign: 1, over: (u) => `2\\sqrt{${u}}`, rule: "$\\frac{d}{dx}\\sqrt{x} = \\frac{1}{2\\sqrt{x}}$ (power rule with $n = \\frac12$)" },
};

const neg = (p: Poly): Poly => p.map(([c, e]) => [c.neg(), e]);

/** g'(u) times the polynomial `num` (often u′, or a constant), written tidily. */
export function dTimes(g: Basic, u: string, num: Poly): string {
  const n = tidy(g.sign < 0 ? neg(num) : num);
  if (g.over) {
    const negative = n.length === 1 && n[0][0].n < 0;
    return `${negative ? "-" : ""}\\frac{${polyTex(negative ? neg(n) : n)}}{${g.over(u)}}`;
  }
  return times(n, g.body!(u));
}

const one = poly([1, 0]);
const usesLn = (...gs: Basic[]) => gs.some((g) => g.key === "ln" || g.key === "sqrt");

// --- templates ---

/** 3x^4 − 2/x + 5√x: rewrite as powers, power rule on each term. */
function powerSum(rng: Rng): Problem {
  const odd = rng() < 0.45;
  const exps = shuffled(rng, [6, 5, 4, 3, 2, 1, 0]).slice(0, odd ? 2 : int(rng, 2, 3));
  const f: Poly = exps.map((e) => [R(nonzero(rng, 9)), R(e)]);
  if (odd) f.push([R(nonzero(rng, 6)), pick(rng, [R(-1), R(-2), R(-3), R(1, 2), R(-1, 2), R(3, 2)])]);
  if (tidy(f).every(([, e]) => e.isZero())) f.push([R(1), R(2)]);
  const d = polyDeriv(f);
  const steps: Step[] = [];
  if (hasOddPowers(f)) steps.push({ rule: "Write roots and fractions as powers of $x$.", latex: `f(x) = ${polyTex(f)}`, topicId: "d-power" });
  steps.push({ rule: "Differentiate term by term (sum rule) with the power rule $\\frac{d}{dx}x^n = nx^{n-1}$.", latex: `f'(x) = ${polyTex(d)}`, topicId: "d-power" });
  if (polyNice(d) !== polyTex(d)) steps.push({ rule: "Tidy up.", latex: `f'(x) = ${polyNice(d)}` });
  const fTex = polyNice(f);
  return {
    prompt: `Find $f'(x)$ if $f(x) = ${fTex}$.`,
    topicIds: ["d-power", "d-sum-difference"],
    steps,
    expr: { answer: polyNice(d), domain: hasOddPowers(f) ? POSITIVE : undefined },
    check: { op: "derivative", f: fTex },
  };
}

/** b·x^n + a·g(x): sum rule with one of the basic derivatives. */
function basicMix(rng: Rng): Problem {
  const g = BASICS[pick(rng, ["sin", "cos", "exp", "ln", "tan"])];
  const a = R(nonzero(rng, 6));
  const n = int(rng, 1, 4);
  const b = R(nonzero(rng, 7));
  const t1 = term(b, xpow(n));
  const t2 = term(a, g.f("x"));
  const d1 = polyTex(polyDeriv(poly([b, n])));
  const d2 = dTimes(g, "x", poly([a, 0]));
  const first = rng() < 0.5;
  const fTex = sum(first ? [t1, t2] : [t2, t1]);
  const answer = sum(first ? [d1, d2] : [d2, d1]);
  return {
    prompt: `Find $f'(x)$ if $f(x) = ${fTex}$.`,
    topicIds: [g.topic, "d-sum-difference", "d-power"],
    steps: [
      { rule: "Sum rule: differentiate each term.", latex: `f'(x) = \\frac{d}{dx}\\left[${t1}\\right] + \\frac{d}{dx}\\left[${t2}\\right]`, topicId: "d-sum-difference" },
      { rule: "Power rule.", latex: `\\frac{d}{dx}\\left[${t1}\\right] = ${d1}`, topicId: "d-power" },
      { rule: `${g.rule}, and constants stay.`, latex: `\\frac{d}{dx}\\left[${t2}\\right] = ${d2}`, topicId: g.topic },
      { rule: "Add them.", latex: `f'(x) = ${answer}` },
    ],
    expr: { answer, domain: usesLn(g) ? POSITIVE : undefined },
    check: { op: "derivative", f: fTex },
  };
}

/** a·x^n·g(x), or e^x·sin x: product rule. */
function product(rng: Rng): Problem {
  const productRule: Step = { rule: "Product rule: $(uv)' = u'v + uv'$.", latex: "", topicId: "d-product" };
  if (rng() < 0.2) {
    const g = BASICS[pick(rng, ["sin", "cos"])];
    const fTex = `e^{x}${g.f("x")}`;
    const vp = dTimes(g, "x", one);
    const answer = sum([`e^{x}${g.f("x")}`, g.sign < 0 ? `-e^{x}${g.body!("x")}` : `e^{x}${g.body!("x")}`]);
    return {
      prompt: `Find $f'(x)$ if $f(x) = ${fTex}$.`,
      topicIds: ["d-product", "d-exp", g.topic],
      steps: [
        { ...productRule, latex: `u = e^{x},\\quad v = ${g.f("x")}` },
        { rule: `$\\frac{d}{dx}e^x = e^x$ and ${g.rule}.`, latex: `u' = e^{x},\\quad v' = ${vp}`, topicId: g.topic },
        { rule: "Put them together.", latex: `f'(x) = ${answer}` },
      ],
      expr: { answer },
      check: { op: "derivative", f: fTex },
    };
  }
  const g = BASICS[pick(rng, ["sin", "cos", "exp", "ln"])];
  const a = R(nonzero(rng, 5));
  const n = int(rng, 1, 4);
  const u = poly([a, n]);
  const up = polyDeriv(u);
  const fTex = term(a, xpow(n) + g.f("x"));
  const upv = times(up, g.f("x"));
  const uvp = g.key === "ln" ? polyTex(poly([a, n - 1])) : dTimes(g, "x", u);
  const answer = sum([upv, uvp]);
  return {
    prompt: `Find $f'(x)$ if $f(x) = ${fTex}$.`,
    topicIds: ["d-product", g.topic, "d-power"],
    steps: [
      { ...productRule, latex: `u = ${polyTex(u)},\\quad v = ${g.f("x")}` },
      { rule: `Power rule for $u$; ${g.rule}.`, latex: `u' = ${polyTex(up)},\\quad v' = ${dTimes(g, "x", one)}`, topicId: g.topic },
      ...(g.key === "ln" ? [{ rule: "$u'v + uv'$", latex: `f'(x) = ${upv} + ${polyTex(u)}\\cdot\\frac{1}{x}` }] : []),
      { rule: g.key === "ln" ? "Simplify." : "$u'v + uv'$", latex: `f'(x) = ${answer}` },
    ],
    expr: { answer, domain: usesLn(g) ? POSITIVE : undefined },
    check: { op: "derivative", f: fTex },
  };
}

const quotientRule = "Quotient rule: $\\left(\\frac{u}{v}\\right)' = \\frac{u'v - uv'}{v^2}$.";

/** Linear over linear, g(x)/x^k, or a·x^m/(x² + c): quotient rule. */
function quotient(rng: Rng): Problem {
  const variant = int(rng, 0, 2);
  if (variant === 0) {
    let [a, b, c, d] = [nonzero(rng, 5), nonzero(rng, 6), int(rng, 1, 4), nonzero(rng, 6)];
    if (a * d === b * c) d += 1;
    const top = polyTex(poly([a, 1], [b, 0]));
    const bottom = polyTex(poly([c, 1], [d, 0]));
    const fTex = `\\frac{${top}}{${bottom}}`;
    const raw = sum([term(a, `\\left(${bottom}\\right)`), term(-c, `\\left(${top}\\right)`)]);
    const k = a * d - b * c;
    const answer = `${k < 0 ? "-" : ""}\\frac{${Math.abs(k)}}{\\left(${bottom}\\right)^{2}}`;
    return {
      prompt: `Find $f'(x)$ if $f(x) = ${fTex}$.`,
      topicIds: ["d-quotient"],
      steps: [
        { rule: quotientRule, latex: `u = ${top},\\quad v = ${bottom}`, topicId: "d-quotient" },
        { rule: "Differentiate the top and the bottom.", latex: `u' = ${a},\\quad v' = ${c}` },
        { rule: "Substitute.", latex: `f'(x) = \\frac{${raw}}{\\left(${bottom}\\right)^{2}}` },
        { rule: "The $x$ terms cancel on top.", latex: `f'(x) = ${answer}` },
      ],
      expr: { answer },
      check: { op: "derivative", f: fTex },
    };
  }
  if (variant === 1) {
    const g = BASICS[pick(rng, ["sin", "cos", "exp", "ln"])];
    const k = int(rng, 1, 3);
    const fTex = `\\frac{${g.f("x")}}{${xpow(k)}}`;
    const upv = g.key === "ln" ? polyTex(poly([1, k - 1])) : dTimes(g, "x", poly([1, k]));
    const uvp = times(poly([-k, k - 1]), g.f("x"));
    const answer = `\\frac{${sum([upv, uvp])}}{${xpow(2 * k)}}`;
    return {
      prompt: `Find $f'(x)$ if $f(x) = ${fTex}$.`,
      topicIds: ["d-quotient", g.topic],
      steps: [
        { rule: quotientRule, latex: `u = ${g.f("x")},\\quad v = ${xpow(k)}`, topicId: "d-quotient" },
        { rule: `${g.rule}; power rule for $v$.`, latex: `u' = ${dTimes(g, "x", one)},\\quad v' = ${polyTex(polyDeriv(poly([1, k])))}`, topicId: g.topic },
        { rule: "Substitute (and simplify).", latex: `f'(x) = ${answer}` },
      ],
      expr: { answer, domain: usesLn(g) ? POSITIVE : undefined },
      check: { op: "derivative", f: fTex },
    };
  }
  const a = nonzero(rng, 5);
  const m = int(rng, 1, 3);
  const c = int(rng, 1, 5);
  const bottom = `x^{2} + ${c}`;
  const fTex = `\\frac{${term(a, xpow(m))}}{${bottom}}`;
  const raw = sum([times(poly([a * m, m - 1]), `\\left(${bottom}\\right)`), times(poly([2 * a, m + 1]), "", -1)]);
  const top = polyTex(poly([a * m, m - 1 + 2], [a * m * c, m - 1], [-2 * a, m + 1]));
  const answer = `\\frac{${top}}{\\left(${bottom}\\right)^{2}}`;
  return {
    prompt: `Find $f'(x)$ if $f(x) = ${fTex}$.`,
    topicIds: ["d-quotient", "d-power"],
    steps: [
      { rule: quotientRule, latex: `u = ${term(a, xpow(m))},\\quad v = ${bottom}`, topicId: "d-quotient" },
      { rule: "Power rule for both.", latex: `u' = ${polyTex(polyDeriv(poly([a, m])))},\\quad v' = 2x`, topicId: "d-power" },
      { rule: "Substitute.", latex: `f'(x) = \\frac{${raw}}{\\left(${bottom}\\right)^{2}}` },
      { rule: "Multiply out the top.", latex: `f'(x) = ${answer}` },
    ],
    expr: { answer },
    check: { op: "derivative", f: fTex },
  };
}

/** g(inner polynomial), (polynomial)^k, or sin^k x: chain rule. */
function chain(rng: Rng): Problem {
  const chainRule = "Chain rule: $\\frac{d}{dx}\\,g(u) = g'(u)\\cdot u'$, with $u$ the inside.";
  const variant = pick(rng, ["fn", "fn", "log", "power", "trigpower"]);
  if (variant === "trigpower") {
    const g = BASICS[pick(rng, ["sin", "cos"])];
    const k = int(rng, 2, 4);
    const name = g.key === "sin" ? "\\sin" : "\\cos";
    const other = g.key === "sin" ? "\\cos x" : "\\sin x";
    const fTex = `${name}^{${k}}x`;
    const answer = term(k * g.sign, `${k - 1 === 1 ? `${name}(x)` : `${name}^{${k - 1}}(x)`}${other}`);
    return {
      prompt: `Find $f'(x)$ if $f(x) = ${fTex}$.`,
      topicIds: ["d-chain", "d-power", g.topic],
      steps: [
        { rule: chainRule, latex: `f(x) = \\left(${g.f("x")}\\right)^{${k}},\\quad u = ${g.f("x")}`, topicId: "d-chain" },
        { rule: "Power rule on the outside.", latex: `\\frac{d}{du}u^{${k}} = ${term(k, xpow(k - 1, "u"))}`, topicId: "d-power" },
        { rule: g.rule, latex: `u' = ${dTimes(g, "x", one)}`, topicId: g.topic },
        { rule: "Multiply.", latex: `f'(x) = ${answer}` },
      ],
      expr: { answer },
      check: { op: "derivative", f: fTex },
    };
  }
  if (variant === "power") {
    const k = int(rng, 2, 5);
    const u = poly([nonzero(rng, 4), int(rng, 1, 3)], [nonzero(rng, 6), 0]);
    const uTex = polyTex(u);
    const up = polyDeriv(u);
    const fTex = `\\left(${uTex}\\right)^{${k}}`;
    const outer = k - 1 === 1 ? `\\left(${uTex}\\right)` : `\\left(${uTex}\\right)^{${k - 1}}`;
    const answer = times(tidy(up.map(([c, e]) => [c.mul(k), e])), outer);
    return {
      prompt: `Find $f'(x)$ if $f(x) = ${fTex}$.`,
      topicIds: ["d-chain", "d-power"],
      steps: [
        { rule: chainRule, latex: `f(x) = u^{${k}},\\quad u = ${uTex}`, topicId: "d-chain" },
        { rule: "Power rule on the outside and the inside.", latex: `\\frac{d}{du}u^{${k}} = ${term(k, xpow(k - 1, "u"))},\\quad u' = ${polyTex(up)}`, topicId: "d-power" },
        { rule: "Multiply, with $u$ put back.", latex: `f'(x) = ${answer}` },
      ],
      expr: { answer },
      check: { op: "derivative", f: fTex },
    };
  }
  // ln or √ of a positive quadratic; sin, cos, tan or e^ of a polynomial
  const log = variant === "log";
  const g = BASICS[log ? pick(rng, ["ln", "sqrt"]) : pick(rng, ["sin", "cos", "tan", "exp", "exp"])];
  const u: Poly = log
    ? poly([int(rng, 1, 4), 2], [int(rng, 1, 6), 0])
    : g.key === "exp"
      ? poly([nonzero(rng, 3), int(rng, 1, 2)], ...(rng() < 0.5 ? [[nonzero(rng, 4), 0] as [number, number]] : []))
      : poly([nonzero(rng, 4), int(rng, 1, g.key === "tan" ? 2 : 3)], [int(rng, -5, 5), 0]);
  if (tidy(u).length === 1 && tidy(u)[0][1].isOne() && tidy(u)[0][0].isOne()) u.push([R(1), R(0)]);
  const uTex = polyTex(u);
  const up = polyDeriv(u);
  const fTex = g.f(uTex);
  const answer = dTimes(g, uTex, up);
  return {
    prompt: `Find $f'(x)$ if $f(x) = ${fTex}$.`,
    topicIds: ["d-chain", g.topic],
    steps: [
      { rule: chainRule, latex: `u = ${uTex}`, topicId: "d-chain" },
      { rule: "Differentiate the inside.", latex: `u' = ${polyTex(up)}`, topicId: "d-power" },
      { rule: `Differentiate the outside: ${g.rule}.`, latex: `g(u) = ${g.f("u")},\\quad g'(u) = ${dTimes(g, "u", one)}`, topicId: g.topic },
      { rule: "Multiply: $g'(u)\\cdot u'$.", latex: `f'(x) = ${answer}` },
    ],
    expr: { answer },
    check: { op: "derivative", f: fTex },
  };
}

export const TEMPLATES = { powerSum, basicMix, product, quotient, chain };

export const derivatives: Generator = {
  kind: "deriv",
  unit: "Derivatives",
  level: "calc1",
  topicIds: ["d-power", "d-sum-difference", "d-product", "d-quotient", "d-chain", "d-sin", "d-cos", "d-exp", "d-tan", "d-ln"],
  make: (rng) => pick(rng, [powerSum, basicMix, product, product, quotient, chain, chain, chain])(rng),
};
