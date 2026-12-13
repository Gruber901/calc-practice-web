// Integral problems. Antiderivatives are built backwards: pick F from the same blocks as
// the derivatives, show f = F′, expect F (+ any C). Also definite integrals (a number)
// and integration by parts.
import type { Rng, Step } from "../quiz";
import { arg } from "./derivatives";
import { int, nonzero, pick, shuffled } from "./rng";
import { type Poly, R, Rat, hasOddPowers, isSum, poly, polyAnti, polyAt, polyNice, polyTex, sum, term, tidy, times, xpow } from "./tex";
import { type Generator, type Problem, POSITIVE } from "./types";

const PLUS_C = " + C";
const integral = (f: string, single = false) => `\\displaystyle\\int ${single ? `${f}\\,dx` : `\\left(${f}\\right)dx`}`;
const isSingle = (tex: string) => !isSum(tex);
const ask = (f: string) => `Find $${integral(f, isSingle(f))}$.`;

/** An integrand the rules know: ∫ f(u) du = sign·F(u). */
interface Basic {
  key: string;
  topic: string; // the integral card
  f: (u: string) => string;
  F: (u: string) => string;
  sign: 1 | -1;
  rule: string;
}

const BASICS: Record<string, Basic> = {
  cos: { key: "cos", topic: "int-cos", f: (u) => `\\cos${arg(u)}`, F: (u) => `\\sin${arg(u)}`, sign: 1, rule: "$\\int \\cos u\\,du = \\sin u + C$" },
  sin: { key: "sin", topic: "int-sin", f: (u) => `\\sin${arg(u)}`, F: (u) => `\\cos${arg(u)}`, sign: -1, rule: "$\\int \\sin u\\,du = -\\cos u + C$" },
  exp: { key: "exp", topic: "int-exp", f: (u) => `e^{${u}}`, F: (u) => `e^{${u}}`, sign: 1, rule: "$\\int e^u\\,du = e^u + C$" },
  sec2: { key: "sec2", topic: "int-sec2", f: (u) => `\\sec^{2}${arg(u)}`, F: (u) => `\\tan${arg(u)}`, sign: 1, rule: "$\\int \\sec^2 u\\,du = \\tan u + C$" },
  csc2: { key: "csc2", topic: "int-csc2", f: (u) => `\\csc^{2}${arg(u)}`, F: (u) => `\\cot${arg(u)}`, sign: -1, rule: "$\\int \\csc^2 u\\,du = -\\cot u + C$" },
  secTan: { key: "secTan", topic: "int-sec-tan", f: (u) => `\\sec${u === "x" ? "(x)" : arg(u)}\\tan${arg(u)}`, F: (u) => `\\sec${arg(u)}`, sign: 1, rule: "$\\int \\sec u\\tan u\\,du = \\sec u + C$" },
  recip: { key: "recip", topic: "int-reciprocal", f: (u) => `\\frac{1}{${u}}`, F: (u) => `\\ln|${u}|`, sign: 1, rule: "$\\int \\frac{1}{u}\\,du = \\ln|u| + C$" },
};

/** c·f(u) as an integrand; 1/u terms fold c into the numerator. */
function scaled(g: Basic, c: Rat, u: string): string {
  if (g.key !== "recip") return term(c, g.f(u));
  const a = c.abs();
  return `${c.n < 0 ? "-" : ""}\\frac{${a.n}}{${a.d === 1 ? "" : `${a.d}`}${a.d === 1 ? u : `\\left(${u}\\right)`}}`;
}

/** ∫ (3x² − 4/x + 2√x) dx: power rule on each term, ln|x| for 1/x. */
function powerSum(rng: Rng): Problem {
  const odd = rng() < 0.4;
  const exps = shuffled(rng, [5, 4, 3, 2, 1, 0]).slice(0, odd ? 2 : int(rng, 2, 3));
  const f: Poly = exps.map((e) => [R(nonzero(rng, 8) * (e + 1)), R(e)]); // mostly whole coefficients in F
  if (odd) f.push([R(nonzero(rng, 6)), pick(rng, [R(-2), R(-3), R(1, 2), R(-1, 2)])]);
  const recip = !odd && rng() < 0.35 ? R(nonzero(rng, 5)) : null;
  const F = polyAnti(f);
  const fTex = sum([polyNice(f), recip ? scaled(BASICS.recip, recip, "x") : ""]);
  const answer = sum([polyNice(F), recip ? term(recip, "\\ln|x|") : ""]) + PLUS_C;
  const steps: Step[] = [];
  if (hasOddPowers(f)) steps.push({ rule: "Write roots and fractions as powers of $x$.", latex: `${integral(polyTex(f))}`, topicId: "int-power" });
  steps.push({
    rule: `Integrate term by term with the power rule $\\int x^n\\,dx = \\frac{x^{n+1}}{n+1}$${recip ? " and $\\int \\frac{1}{x}\\,dx = \\ln|x|$" : ""}.`,
    latex: sum([polyTex(F), recip ? term(recip, "\\ln|x|") : ""]) + PLUS_C,
    topicId: "int-power",
  });
  if (polyNice(F) !== polyTex(F)) steps.push({ rule: "Tidy up.", latex: answer });
  return {
    prompt: ask(fTex),
    topicIds: ["int-power", "int-sum-difference", ...(recip ? ["int-reciprocal"] : [])],
    steps,
    expr: { answer, constant: true, domain: hasOddPowers(f) ? POSITIVE : undefined },
    check: { op: "antiderivative", f: fTex },
  };
}

/** ∫ (b·x^n + a·g(x)) dx with one of the basic integrals. */
function basicMix(rng: Rng): Problem {
  const g = BASICS[pick(rng, ["cos", "sin", "exp", "sec2", "csc2", "secTan"])];
  const a = R(nonzero(rng, 6));
  const n = int(rng, 0, 4);
  const b = R(nonzero(rng, 6) * (n + 1));
  const t1 = polyTex(poly([b, n]));
  const t2 = term(a, g.f("x"));
  const F1 = polyTex(polyAnti(poly([b, n])));
  const F2 = term(a.mul(g.sign), g.F("x"));
  const first = rng() < 0.5;
  const fTex = sum(first ? [t1, t2] : [t2, t1]);
  const answer = sum(first ? [F1, F2] : [F2, F1]) + PLUS_C;
  return {
    prompt: ask(fTex),
    topicIds: [g.topic, "int-sum-difference", "int-power"],
    steps: [
      { rule: "Integrate each term (sum rule); constants come out front.", latex: `${integral(fTex)} = \\int ${t1}\\,dx ${t2.startsWith("-") ? "-" : "+"} \\int ${t2.replace(/^-/, "")}\\,dx`, topicId: "int-sum-difference" },
      { rule: "Power rule.", latex: `\\int ${t1}\\,dx = ${F1}`, topicId: "int-power" },
      { rule: g.rule, latex: `\\int ${term(a, g.f("x"))}\\,dx = ${F2}`, topicId: g.topic },
      { rule: "Add them, plus $C$.", latex: answer },
    ],
    expr: { answer, constant: true },
    check: { op: "antiderivative", f: fTex },
  };
}

/** ∫ a·g(kx + b) dx = (a/k)·G(kx + b): substitution with a linear inside. */
function linear(rng: Rng): Problem {
  const g = BASICS[pick(rng, ["cos", "sin", "exp", "sec2", "recip"])];
  const kk = pick(rng, [2, 3, 4, 5, -2, -3]);
  const b = g.key === "exp" ? 0 : int(rng, -4, 4);
  const u = polyTex(poly([kk, 1], [b, 0]));
  const a = R(nonzero(rng, 6));
  const coef = a.div(kk).mul(g.sign);
  const fTex = scaled(g, a, u);
  const answer = term(coef, g.F(u)) + PLUS_C;
  return {
    prompt: ask(fTex),
    topicIds: [g.topic, "d-chain"],
    steps: [
      { rule: `Substitute the inside: $u = ${u}$, so $du = ${kk}\\,dx$ and $dx = \\frac{du}{${kk}}$.`, latex: `${integral(fTex, true)} = ${term(a.div(kk), "")}\\int ${g.f("u")}\\,du`, topicId: "d-chain" },
      { rule: g.rule, latex: `= ${term(coef, g.F("u"))}${PLUS_C}`, topicId: g.topic },
      { rule: "Put $x$ back.", latex: answer },
    ],
    expr: { answer, constant: true },
    check: { op: "antiderivative", f: fTex },
  };
}

/** ∫ c·x^{n−1}·g(x^n + b) dx: u-substitution with u = x^n + b. */
function uSub(rng: Rng): Problem {
  const g = BASICS[pick(rng, ["cos", "sin", "exp", "sec2", "recip"])];
  const n = int(rng, 2, 3);
  const b = g.key === "exp" ? 0 : int(rng, 1, 5) * (g.key === "recip" ? 1 : pick(rng, [1, -1]));
  const c = rng() < 0.6 ? n * int(rng, 1, 3) : int(rng, 1, 5);
  const u = polyTex(poly([1, n], [b, 0]));
  const fTex = g.key === "recip" ? `\\frac{${term(c, xpow(n - 1))}}{${u}}` : times(poly([c, n - 1]), g.f(u));
  const coef = R(c, n).mul(g.sign);
  const answer = term(coef, g.F(u)) + PLUS_C;
  return {
    prompt: ask(fTex),
    topicIds: [g.topic, "d-chain"],
    steps: [
      { rule: `Let $u = ${u}$. Then $du = ${term(n, xpow(n - 1))}\\,dx$, so $${xpow(n - 1)}\\,dx = \\frac{du}{${n}}$.`, latex: `${integral(fTex, true)} = ${term(R(c, n), "")}\\int ${g.f("u")}\\,du`, topicId: "d-chain" },
      { rule: g.rule, latex: `= ${term(coef, g.F("u"))}${PLUS_C}`, topicId: g.topic },
      { rule: "Put $x$ back.", latex: answer },
    ],
    expr: { answer, constant: true },
    check: { op: "antiderivative", f: fTex },
  };
}

export const integrals: Generator = {
  kind: "int",
  unit: "Integrals",
  level: "calc1",
  topicIds: ["int-power", "int-sum-difference", "int-reciprocal", "d-chain", ...Object.values(BASICS).map((b) => b.topic)],
  make: (rng) => pick(rng, [powerSum, basicMix, linear, uSub, uSub])(rng),
};

// --- definite integrals ---

/** Exact values at the trig limits used below. */
const TRIG_LIMITS: { tex: string; at: number; sin: string; cos: string; oneMinusCos: string }[] = [
  { tex: "\\frac{\\pi}{6}", at: Math.PI / 6, sin: "\\frac{1}{2}", cos: "\\frac{\\sqrt{3}}{2}", oneMinusCos: "1 - \\frac{\\sqrt{3}}{2}" },
  { tex: "\\frac{\\pi}{4}", at: Math.PI / 4, sin: "\\frac{\\sqrt{2}}{2}", cos: "\\frac{\\sqrt{2}}{2}", oneMinusCos: "1 - \\frac{\\sqrt{2}}{2}" },
  { tex: "\\frac{\\pi}{3}", at: Math.PI / 3, sin: "\\frac{\\sqrt{3}}{2}", cos: "\\frac{1}{2}", oneMinusCos: "\\frac{1}{2}" },
  { tex: "\\frac{\\pi}{2}", at: Math.PI / 2, sin: "1", cos: "0", oneMinusCos: "1" },
  { tex: "\\pi", at: Math.PI, sin: "0", cos: "-1", oneMinusCos: "2" },
];

/** a times an exact value: "3", "-\\frac{3}{2}", "2\\left(1 - \\frac{\\sqrt{3}}{2}\\right)". */
function scaleExact(a: number, v: string): string {
  if (v === "0") return "0";
  const frac = /^\\frac\{(\d+)\}\{(\d+)\}$/.exec(v);
  if (/^\d+$/.test(v)) return R(a * Number(v)).tex();
  if (frac) return R(a * Number(frac[1]), Number(frac[2])).tex();
  if (isSum(v)) return term(a, `\\left(${v}\\right)`);
  const sq = /^\\frac\{(\\sqrt\{\d\})\}\{(\d+)\}$/.exec(v); // \frac{\sqrt{3}}{2}
  if (sq) {
    const c = R(a, Number(sq[2]));
    return c.isInt() ? term(c, sq[1]) : `${c.n < 0 ? "-" : ""}\\frac{${term(Math.abs(c.n), sq[1])}}{${c.d}}`;
  }
  return term(a, v);
}

function definitePoly(rng: Rng): Problem {
  const exps = shuffled(rng, [3, 2, 1, 0]).slice(0, int(rng, 1, 3));
  const f: Poly = tidy(exps.map((e) => [R(nonzero(rng, 4) * (e + 1)), R(e)]));
  const lo = int(rng, -2, 2);
  const hi = lo + int(rng, 1, 3);
  const F = polyAnti(f);
  const Fhi = polyAt(F, R(hi));
  const Flo = polyAt(F, R(lo));
  const value = Fhi.sub(Flo);
  const fTex = polyTex(f);
  const lim = `\\int_{${lo}}^{${hi}}`;
  return {
    prompt: `Evaluate $\\displaystyle${lim} ${isSingle(fTex) ? `${fTex}\\,dx` : `\\left(${fTex}\\right)dx`}$.`,
    topicIds: ["int-power", "int-sum-difference"],
    steps: [
      { rule: "Find an antiderivative (power rule).", latex: `F(x) = ${polyTex(F)}`, topicId: "int-power" },
      { rule: "Fundamental Theorem of Calculus: $\\int_a^b f(x)\\,dx = F(b) - F(a)$.", latex: `F(${hi}) - F(${lo}) = ${Fhi.tex()} - ${Flo.n < 0 ? `\\left(${Flo.tex()}\\right)` : Flo.tex()}` },
      { rule: "Subtract.", latex: `${value.tex()}` },
    ],
    expr: { answer: value.tex(), vars: [] },
    check: { op: "integral", f: fTex, from: lo, to: hi },
  };
}

function definiteTrig(rng: Rng): Problem {
  const g = pick(rng, ["sin", "cos"] as const);
  const top = pick(rng, TRIG_LIMITS);
  const a = nonzero(rng, 4);
  const fTex = term(a, g === "sin" ? "\\sin x" : "\\cos x");
  // ∫₀^b cos = sin b − 0;  ∫₀^b sin = −cos b + cos 0 = 1 − cos b
  const value = scaleExact(a, g === "cos" ? top.sin : top.oneMinusCos);
  const F = term(g === "cos" ? a : -a, g === "cos" ? "\\sin x" : "\\cos x");
  return {
    prompt: `Evaluate $\\displaystyle\\int_{0}^{${top.tex}} ${fTex}\\,dx$.`,
    topicIds: [g === "sin" ? "int-sin" : "int-cos"],
    steps: [
      { rule: g === "sin" ? "$\\int \\sin x\\,dx = -\\cos x$" : "$\\int \\cos x\\,dx = \\sin x$", latex: `F(x) = ${F}`, topicId: g === "sin" ? "int-sin" : "int-cos" },
      { rule: "$F(b) - F(a)$, with the exact values from the unit circle.", latex: `F\\left(${top.tex}\\right) - F(0) = ${value}`, topicId: g === "sin" ? "int-sin" : "int-cos" },
    ],
    expr: { answer: value, vars: [] },
    check: { op: "integral", f: fTex, from: 0, to: top.at },
  };
}

export const definiteIntegrals: Generator = {
  kind: "defint",
  unit: "Integrals",
  level: "calc1",
  topicIds: ["int-power", "int-sum-difference", "int-sin", "int-cos"],
  make: (rng) => (rng() < 0.7 ? definitePoly : definiteTrig)(rng),
};

// --- integration by parts ---

function parts(rng: Rng): Problem {
  const kind = pick(rng, ["exp", "sin", "cos", "ln", "ln"] as const);
  const partsRule = "Integration by parts: $\\int u\\,dv = uv - \\int v\\,du$.";
  if (kind === "ln") {
    const n = int(rng, 0, 3);
    const m = n + 1;
    const fTex = `${xpow(n)}\\ln x`;
    const v = term(R(1, m), xpow(m));
    const answer = sum([term(R(1, m), `${xpow(m)}\\ln x`), term(R(-1, m * m), xpow(m))]) + PLUS_C;
    return {
      prompt: ask(fTex),
      topicIds: ["int-by-parts", "d-ln", "int-power"],
      steps: [
        { rule: `${partsRule} Pick $u = \\ln x$ (it gets simpler when differentiated).`, latex: `u = \\ln x,\\quad dv = ${xpow(n) || "1"}\\,dx`, topicId: "int-by-parts" },
        { rule: "Differentiate $u$, integrate $dv$.", latex: `du = \\frac{1}{x}\\,dx,\\quad v = ${v}`, topicId: "d-ln" },
        { rule: "$uv - \\int v\\,du$", latex: `${term(R(1, m), `${xpow(m)}\\ln x`)} - \\int ${term(R(1, m), xpow(n))}\\,dx`, topicId: "int-by-parts" },
        { rule: "Power rule on what's left.", latex: answer, topicId: "int-power" },
      ],
      expr: { answer, constant: true, domain: POSITIVE },
      check: { op: "antiderivative", f: fTex },
    };
  }
  const a = kind === "exp" ? pick(rng, [1, 2, 3, -1, -2]) : int(rng, 1, 4);
  const k = int(rng, 1, 3);
  const ax = term(a, "x");
  const fns = {
    exp: { f: (u: string) => `e^{${u}}`, v: R(1, a), vf: (u: string) => `e^{${u}}`, w: R(-1, a * a), wf: (u: string) => `e^{${u}}`, topic: "int-exp" },
    sin: { f: (u: string) => `\\sin${arg(u)}`, v: R(-1, a), vf: (u: string) => `\\cos${arg(u)}`, w: R(1, a * a), wf: (u: string) => `\\sin${arg(u)}`, topic: "int-sin" },
    cos: { f: (u: string) => `\\cos${arg(u)}`, v: R(1, a), vf: (u: string) => `\\sin${arg(u)}`, w: R(1, a * a), wf: (u: string) => `\\cos${arg(u)}`, topic: "int-cos" },
  }[kind];
  // ∫ k·x·f(ax) dx = k·[x·v·vf(ax) − ∫ v·vf(ax) dx] = k·v·x·vf(ax) + k·w·wf(ax)
  const fTex = term(k, `x${fns.f(ax)}`);
  const vTex = term(fns.v, fns.vf(ax));
  const answer = sum([term(fns.v.mul(k), `x${fns.vf(ax)}`), term(fns.w.mul(k), fns.wf(ax))]) + PLUS_C;
  return {
    prompt: ask(fTex),
    topicIds: ["int-by-parts", fns.topic],
    steps: [
      { rule: `${partsRule} Pick $u = ${k === 1 ? "" : k}x$ (it gets simpler when differentiated).`, latex: `u = ${term(k, "x")},\\quad dv = ${fns.f(ax)}\\,dx`, topicId: "int-by-parts" },
      { rule: "Differentiate $u$, integrate $dv$.", latex: `du = ${k === 1 ? "" : k}\\,dx,\\quad v = ${vTex}`, topicId: fns.topic },
      { rule: "$uv - \\int v\\,du$", latex: `${term(fns.v.mul(k), `x${fns.vf(ax)}`)} - \\int ${term(fns.v.mul(k), fns.vf(ax))}\\,dx`, topicId: "int-by-parts" },
      { rule: "Integrate what's left, plus $C$.", latex: answer, topicId: fns.topic },
    ],
    expr: { answer, constant: true },
    check: { op: "antiderivative", f: fTex },
  };
}

export const byParts: Generator = {
  kind: "parts",
  unit: "Techniques",
  level: "calc2",
  topicIds: ["int-by-parts", "d-ln", "int-power", "int-exp", "int-sin", "int-cos"],
  make: parts,
};
