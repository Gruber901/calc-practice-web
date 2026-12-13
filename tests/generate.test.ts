import { describe, expect, it } from "vitest";
import { ComputeEngine } from "@cortex-js/compute-engine";
import { answerPart, equivalent } from "../src/lib/check";
import { store } from "../src/lib/content";
import { MATH_PATTERN, texError } from "../src/lib/math";
import { GENERATORS, fromId, generateQuiz, generatedPool, problem, toQuestion } from "../src/lib/generate";
import { seeded } from "../src/lib/generate/rng";
import type { Problem } from "../src/lib/generate/types";

const SEEDS = 500;
const ce = new ComputeEngine();

function numeric(latex: string, v = "x"): (x: number) => number {
  const run = ce.parse(answerPart(latex)).compile() as (s: Record<string, number>) => unknown;
  return (x) => {
    const y = run({ [v]: x, C: 0 });
    return typeof y === "number" ? y : NaN;
  };
}

/** f′ by central differences with Richardson extrapolation: no symbolic engine involved. */
const slope = (f: (x: number) => number) => (x: number) => {
  const d = (h: number) => (f(x + h) - f(x - h)) / (2 * h);
  return (4 * d(1e-5) - d(2e-5)) / 3;
};

/** The two functions agree (to 1e-5) wherever both are defined and not too steep, at enough points. */
function agree(a: (x: number) => number, b: (x: number) => number, [lo, hi] = [-3, 3]): string {
  let n = 0;
  for (let k = 1; k < 40; k++) {
    const x = lo + ((k * 0.6180339887) % 1) * (hi - lo);
    const [u, v] = [a(x), b(x)];
    if (!Number.isFinite(u) || !Number.isFinite(v)) continue;
    if (Math.abs(v) > 1e5) continue; // right by a pole (tan): finite differences aren't accurate there
    if (Math.abs(u - v) > 1e-5 * Math.max(1, Math.abs(u), Math.abs(v))) return `wrong at x = ${x}: ${u} vs ${v}`;
    n++;
  }
  return n >= 8 ? "right" : `only ${n} points`;
}

function simpson(f: (x: number) => number, a: number, b: number, n = 2000): number {
  const h = (b - a) / n;
  let s = f(a) + f(b);
  for (let i = 1; i < n; i++) s += (i % 2 ? 4 : 2) * f(a + i * h);
  return (s * h) / 3;
}

/** Every piece of math the user sees: inline $…$ in texts, whole LaTeX in steps and answers. */
function mathOf(p: Problem): string[] {
  const inline = (t: string) => [...t.matchAll(MATH_PATTERN)].map((m) => m[1]);
  return [
    ...inline(p.prompt), ...inline(p.feedback ?? ""), ...(p.choices ?? []).flatMap(inline),
    ...p.steps.flatMap((s) => [...inline(s.rule), ...(s.latex ? [s.latex] : [])]),
    ...(p.expr ? [p.expr.answer] : []),
  ];
}

/** "right" if the problem's answer is correct by an independent route. */
function independent(p: Problem): string {
  const c = p.check!;
  const opts = { domain: p.expr!.domain };
  switch (c.op) {
    case "derivative": return agree(slope(numeric(c.f)), numeric(p.expr!.answer), opts.domain);
    case "antiderivative": return agree(slope(numeric(p.expr!.answer)), numeric(c.f), opts.domain);
    case "integral": return equivalent(String(simpson(numeric(c.f, "x"), c.from, c.to)), p.expr!.answer, { vars: [] });
    case "sum": {
      const a = numeric(c.term, "n");
      let s = 0;
      for (let n = c.from; n < c.from + 400; n++) s += a(n);
      return equivalent(String(s), p.expr!.answer, { vars: [] });
    }
  }
}

describe("generators", () => {
  const content = store();

  it("tag only real cards", () => {
    for (const g of GENERATORS) {
      for (const id of g.topicIds) expect(content.topicsById.has(id), `${g.kind}: ${id}`).toBe(true);
      expect(content.units, g.kind).toContain(g.unit);
    }
  });

  it("make the same problem from the same seed, and rebuild it from its id", () => {
    for (const g of GENERATORS) {
      const q = toQuestion(g, 12345);
      expect(toQuestion(g, 12345)).toEqual(q);
      expect(fromId(q.id)).toEqual(q);
      expect(toQuestion(g, 54321).prompt).not.toBe(q.prompt);
    }
  });

  for (const g of GENERATORS) {
    it(`${g.kind}: ${SEEDS} problems render, tag known cards and have the right answer`, () => {
      const bad: string[] = [];
      for (let seed = 1; seed <= SEEDS; seed++) {
        const p = problem(g, seed);
        const where = `${g.kind}:${seed} ${p.prompt}`;
        for (const tex of mathOf(p)) {
          const err = texError(tex);
          if (err) bad.push(`${where}: KaTeX can't draw ${tex}: ${err}`);
        }
        for (const id of p.topicIds) if (!g.topicIds.includes(id)) bad.push(`${where}: topic ${id} isn't in the generator's list`);
        expect(p.steps.length, where).toBeGreaterThan(0);
        if (p.expr) {
          let verdict: string;
          try {
            verdict = independent(p);
          } catch (e) {
            verdict = (e as Error).message;
          }
          if (verdict !== "right") bad.push(`${where}: answer ${p.expr.answer} is ${verdict}`);
          // a wrong answer is caught: the right one plus x (or plus 1 for a number)
          const wrong = p.expr.vars?.length === 0 ? `${p.expr.answer}+1` : `${p.expr.answer.replace(/ \+ C$/, "")}+x`;
          if (equivalent(wrong, p.expr.answer, p.expr) !== "wrong") bad.push(`${where}: ${wrong} passes`);
        } else {
          expect(p.choices!.length, where).toBeGreaterThan(1);
          expect(new Set(p.choices).size, where).toBe(p.choices!.length);
        }
      }
      expect(bad.slice(0, 10)).toEqual([]);
    }, 120_000);
  }

  it("generate a quiz from the ticked units only, at the level", () => {
    const qs = generateQuiz(["Derivatives", "Integrals"], 10, "calc1", { rng: seeded(7) });
    expect(qs).toHaveLength(10);
    expect(new Set(qs.map((q) => q.unit))).toEqual(new Set(["Derivatives", "Integrals"]));
    expect(qs.every((q) => q.id.startsWith("gen:") && q.source === "generated")).toBe(true);
    expect(generatedPool(["Series"], "calc1", 5, seeded(1))).toEqual([]); // Series is Calc 2
    expect(generatedPool(["Trig"], "calc2", 5, seeded(1))).toEqual([]); // no generator
  });
});
