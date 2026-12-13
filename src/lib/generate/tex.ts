// Exact fractions and LaTeX helpers for generated problems. The LaTeX has to work in
// KaTeX (drawn) and in the Compute Engine (checked), which reads `\ln x\cdot x^2` as
// ln(x·x²): a function whose argument has no brackets is always the last factor of a term.

function gcd(a: number, b: number): number {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a || 1;
}

export class Rat {
  readonly n: number;
  readonly d: number;
  constructor(n: number, d = 1) {
    if (!d || !Number.isInteger(n) || !Number.isInteger(d)) throw new Error(`bad fraction ${n}/${d}`);
    const g = gcd(n, d) * Math.sign(d);
    this.n = n / g || 0; // no -0
    this.d = d / g;
  }
  static of(x: Rat | number): Rat {
    return x instanceof Rat ? x : new Rat(x);
  }
  add(o: Rat | number) {
    const b = Rat.of(o);
    return new Rat(this.n * b.d + b.n * this.d, this.d * b.d);
  }
  sub(o: Rat | number) {
    return this.add(Rat.of(o).neg());
  }
  mul(o: Rat | number) {
    const b = Rat.of(o);
    return new Rat(this.n * b.n, this.d * b.d);
  }
  div(o: Rat | number) {
    const b = Rat.of(o);
    return new Rat(this.n * b.d, this.d * b.n);
  }
  neg() {
    return new Rat(-this.n, this.d);
  }
  abs() {
    return new Rat(Math.abs(this.n), this.d);
  }
  pow(k: number): Rat {
    let out = new Rat(1);
    for (let i = 0; i < Math.abs(k); i++) out = out.mul(this);
    return k < 0 ? new Rat(1).div(out) : out;
  }
  get value() {
    return this.n / this.d;
  }
  isZero() {
    return this.n === 0;
  }
  isOne() {
    return this.n === 1 && this.d === 1;
  }
  isInt() {
    return this.d === 1;
  }
  eq(o: Rat | number) {
    const b = Rat.of(o);
    return this.n === b.n && this.d === b.d;
  }
  /** "3", "-\frac{2}{3}" */
  tex(): string {
    if (this.d === 1) return `${this.n}`;
    return `${this.n < 0 ? "-" : ""}\\frac{${Math.abs(this.n)}}{${this.d}}`;
  }
}

export const R = (n: number, d = 1) => new Rat(n, d);

/** c·body: "3x^{2}", "-\sin x", "\frac{2}{3}x^{3}"; just c when body is "". */
export function term(c: Rat | number, body: string): string {
  const r = Rat.of(c);
  if (!body) return r.tex();
  if (r.isOne()) return body;
  if (r.eq(-1)) return `-${body}`;
  return /^[0-9.]/.test(body) ? `${r.tex()}\\cdot ${body}` : `${r.tex()}${body}`;
}

/** Terms joined with + and −, empty ones dropped; "0" if none are left. */
export function sum(terms: string[]): string {
  const parts = terms.filter((t) => t && t !== "0");
  if (!parts.length) return "0";
  return parts.map((t, i) => (i === 0 ? t : t.startsWith("-") ? ` - ${t.slice(1)}` : ` + ${t}`)).join("");
}

/** x^n: "" for n = 0, "x" for 1, "x^{3}", "x^{-2}", "x^{\frac{3}{2}}". */
export function xpow(n: Rat | number, v = "x"): string {
  const r = Rat.of(n);
  if (r.isZero()) return "";
  if (r.isOne()) return v;
  return `${v}^{${r.tex()}}`;
}

/** A polynomial (or any sum of powers) as [coefficient, exponent] pairs. */
export type Poly = [Rat, Rat][];

export const poly = (...terms: [Rat | number, Rat | number][]): Poly => terms.map(([c, e]) => [Rat.of(c), Rat.of(e)]);

/** Highest power first, like terms combined, zeros dropped. */
export function tidy(p: Poly): Poly {
  const byExp = new Map<string, [Rat, Rat]>();
  for (const [c, e] of p) {
    const key = `${e.n}/${e.d}`;
    const had = byExp.get(key);
    byExp.set(key, had ? [had[0].add(c), e] : [c, e]);
  }
  return [...byExp.values()].filter(([c]) => !c.isZero()).sort((a, b) => b[1].value - a[1].value);
}

export const polyTex = (p: Poly, v = "x") => sum(tidy(p).map(([c, e]) => term(c, xpow(e, v))));

export const polyDeriv = (p: Poly): Poly => tidy(p.filter(([, e]) => !e.isZero()).map(([c, e]) => [c.mul(e), e.sub(1)]));

/** The power-rule antiderivative (no x^{-1} terms). */
export const polyAnti = (p: Poly): Poly => tidy(p.map(([c, e]) => [c.div(e.add(1)), e.add(1)]));

export function polyAt(p: Poly, x: Rat): Rat {
  let out = R(0);
  for (const [c, e] of p) {
    if (!e.isInt()) throw new Error("polyAt needs whole exponents");
    out = out.add(c.mul(x.pow(e.n)));
  }
  return out;
}

/** Whether `tex` (written by `sum`) is a sum at the top level, not just inside brackets. */
export function isSum(tex: string): boolean {
  let depth = 0;
  for (let i = 0; i < tex.length; i++) {
    const ch = tex[i];
    if (ch === "(" || ch === "{" || ch === "[") depth++;
    else if (ch === ")" || ch === "}" || ch === "]") depth--;
    else if (depth === 0 && (ch === "+" || ch === "-") && tex[i - 1] === " " && tex[i + 1] === " ") return true;
  }
  return false;
}

/** "(…)" around a sum; a single term stays bare. */
export function group(tex: string): string {
  return isSum(tex) ? `\\left(${tex}\\right)` : tex;
}

/**
 * A polynomial factor times something: "6x\cos(...)", "-(6x+2)\sin(...)".
 * `sign` is folded into a single term's coefficient.
 */
export function times(p: Poly, rest: string, sign = 1): string {
  const t = tidy(p);
  if (t.length === 1) return term(t[0][0].mul(sign), xpow(t[0][1]) + rest);
  return `${sign < 0 ? "-" : ""}\\left(${polyTex(t)}\\right)${rest}`;
}

/** c·x^e the way a textbook writes it: "\\frac{3}{x^{2}}", "-\\frac{1}{2\\sqrt{x}}", "4\\sqrt{x}". */
export function niceTerm(c: Rat, e: Rat, v = "x"): string {
  const half = e.d === 2 && Math.abs(e.n) === 1;
  if (e.value >= 0) return term(c, half ? `\\sqrt{${v}}` : xpow(e, v));
  const den = half ? `\\sqrt{${v}}` : xpow(e.neg(), v);
  const a = c.abs();
  return `${c.n < 0 ? "-" : ""}\\frac{${a.n}}{${a.d === 1 ? "" : a.d}${den}}`;
}

export const polyNice = (p: Poly, v = "x") => sum(tidy(p).map(([c, e]) => niceTerm(c, e, v)));

/** Whether the polynomial needs rewriting with exponents before the power rule (roots or 1/x^k). */
export const hasOddPowers = (p: Poly) => p.some(([, e]) => !e.isInt() || e.n < 0);
