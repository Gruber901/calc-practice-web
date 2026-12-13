// Free-response answers: is what the user typed the same function as the answer?
// Both are parsed by the Compute Engine and evaluated at sample points; for an
// antiderivative they may differ by a constant. This module (with MathLive) loads
// lazily, in its own chunk: see vite.config.ts and quiz.ts `checkAnswers`. The engine is
// pinned to 0.30: later releases grew from ~600 KB to over 5 MB.
import { ComputeEngine } from "@cortex-js/compute-engine";

export type Verdict = "right" | "wrong" | "unparsable";

export interface CheckOptions {
  vars?: string[]; // default ["x"]; [] for a number
  constant?: boolean; // an antiderivative: any added constant (+C, or none) is fine
  domain?: [number, number]; // where to sample, default [-3, 3]
}

export const TOLERANCE = 1e-6;
const SAMPLES = 8;
const MIN_SAMPLES = 4;
// Where in the domain to sample (fractions of its width), avoiding round numbers.
const SPOTS = [0.53, 0.17, 0.89, 0.31, 0.71, 0.07, 0.97, 0.42, 0.61, 0.24, 0.83, 0.12, 0.66, 0.37, 0.78, 0.47, 0.93, 0.03, 0.28, 0.57];
const CONSTANT_NAMES = new Set(["C", "K", "c", "k"]);
// Asking the engine to do the calculus is not an answer.
const OPERATORS = new Set(["D", "Derivative", "Integrate", "NIntegrate", "Limit", "Sum", "Product", "ND"]);

let engine: ComputeEngine | undefined;
const ce = () => (engine ??= new ComputeEngine());

type Fn = (scope: Record<string, number>) => number;

/**
 * The answer half of "f'(x) = ...", without MathLive's empty placeholders. The engine reads
 * `\\exp(...)` only as `\\operatorname{exp}(...)` (a bug in 0.30).
 */
export function answerPart(latex: string): string {
  const s = latex.replace(/\\placeholder(\[[^\]]*\])?\{\}/g, "").replace(/\\exp(?![a-zA-Z])/g, "\\operatorname{exp}").trim();
  const eq = s.lastIndexOf("=");
  return (eq >= 0 ? s.slice(eq + 1) : s).trim();
}

function heads(json: unknown, out: Set<string>): Set<string> {
  if (Array.isArray(json)) {
    if (typeof json[0] === "string") out.add(json[0]);
    for (const j of json.slice(1)) heads(j, out);
  }
  return out;
}

function real(v: unknown): number {
  if (typeof v === "number") return v;
  if (v && typeof v === "object" && "re" in v && "im" in v) {
    const { re, im } = v as { re: number; im: number };
    return Math.abs(im) <= 1e-12 * Math.max(1, Math.abs(re)) ? re : NaN;
  }
  return NaN;
}

/** A function of the scope, or why there isn't one. */
function toFn(latex: string, vars: string[], constants: boolean): Fn | Verdict {
  const text = answerPart(latex);
  if (!text) return "unparsable";
  let expr;
  try {
    expr = ce().parse(text);
  } catch {
    return "unparsable";
  }
  if (!expr.isValid || expr.json === "Nothing") return "unparsable";
  if ([...heads(expr.json, new Set())].some((h) => OPERATORS.has(h))) return "wrong";
  const extra: Record<string, number> = {};
  for (const name of expr.unknowns) {
    if (vars.includes(name)) continue;
    if (CONSTANT_NAMES.has(name)) {
      if (!constants) return "wrong"; // a "+C" on something that isn't an antiderivative
      extra[name] = 0;
    } else return "unparsable"; // another letter: probably a typo for the variable
  }
  try {
    const run = expr.compile() as ((scope: Record<string, number>) => unknown) | undefined;
    if (!run) return "unparsable";
    return (scope) => {
      try {
        return real(run({ ...extra, ...scope }));
      } catch {
        return NaN;
      }
    };
  } catch {
    return "unparsable";
  }
}

const close = (a: number, b: number, scale: number) => Math.abs(a - b) <= TOLERANCE * Math.max(1, scale);

/**
 * "right" when `user` equals `answer` at every sample point where the answer is defined
 * (for an antiderivative: differs from it by one constant), "wrong" if not, and
 * "unparsable" when `user` can't be read as math in the expected variables.
 */
export function equivalent(user: string, answer: string, opts: CheckOptions = {}): Verdict {
  const vars = opts.vars ?? ["x"];
  const [lo, hi] = opts.domain ?? [-3, 3];
  const u = toFn(user, vars, !!opts.constant);
  if (typeof u === "string") return u;
  const a = toFn(answer, vars, !!opts.constant);
  if (typeof a === "string") throw new Error(`The answer "${answer}" doesn't evaluate`);

  const pairs: [number, number][] = [];
  const spots = vars.length ? SPOTS : [0];
  for (let k = 0; k < spots.length && pairs.length < SAMPLES; k++) {
    const scope = Object.fromEntries(vars.map((v, j) => [v, lo + SPOTS[(k + 5 * j) % SPOTS.length] * (hi - lo)]));
    const av = a(scope);
    if (!Number.isFinite(av)) continue; // outside the answer's domain
    const uv = u(scope);
    if (!Number.isFinite(uv)) return "wrong"; // undefined where the answer is defined
    pairs.push([uv, av]);
  }
  if (pairs.length < Math.min(MIN_SAMPLES, spots.length)) throw new Error(`The answer "${answer}" is undefined on [${lo}, ${hi}]`);

  if (opts.constant) {
    const d0 = pairs[0][0] - pairs[0][1];
    return pairs.every(([uv, av]) => close(uv - av, d0, Math.max(Math.abs(uv), Math.abs(av), Math.abs(d0)))) ? "right" : "wrong";
  }
  return pairs.every(([uv, av]) => close(uv, av, Math.max(Math.abs(uv), Math.abs(av)))) ? "right" : "wrong";
}
