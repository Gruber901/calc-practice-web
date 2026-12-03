// Taylor polynomials of a few standard functions (port of app/widgets/series_math.py):
// exact coefficients about any center a where the function is defined, and the radius.
const factorial = (k: number) => { let f = 1; for (let i = 2; i <= k; i++) f *= i; return f; };

type Coef = (a: number, k: number) => number;
const exp: Coef = (a, k) => Math.exp(a) / factorial(k);
const sin: Coef = (a, k) => Math.sin(a + (k * Math.PI) / 2) / factorial(k);
const cos: Coef = (a, k) => Math.cos(a + (k * Math.PI) / 2) / factorial(k);
const geometric: Coef = (a, k) => 1 / (1 - a) ** (k + 1);
const ln1p: Coef = (a, k) => (k === 0 ? Math.log(1 + a) : (-1) ** (k - 1) / (k * (1 + a) ** k));
/** arctan′ = 1/(1 + x²) = (1/(x − i) − 1/(x + i)) / 2i; with x − i = r·e^{−iφ} the kth
 *  coefficient (k ≥ 1) works out to (−1)^m · r^{−(m+1)} · sin((m+1)φ) / k, m = k − 1. */
const arctan: Coef = (a, k) => {
  if (k === 0) return Math.atan(a);
  const m = k - 1;
  const r = Math.hypot(a, 1), phi = Math.atan2(1, a);
  return ((-1) ** m * r ** -(m + 1) * Math.sin((m + 1) * phi)) / k;
};

export interface SeriesFn {
  f: (x: number) => number;
  tex: string;
  coef: Coef;
  radius: (a: number) => number;
  centers: [number, number] | null; // allowed centers (open interval), or anywhere
}

export const FUNCTIONS: Record<string, SeriesFn> = {
  "e^x": { f: Math.exp, tex: "e^x", coef: exp, radius: () => Infinity, centers: null },
  "sin(x)": { f: Math.sin, tex: String.raw`\sin x`, coef: sin, radius: () => Infinity, centers: null },
  "cos(x)": { f: Math.cos, tex: String.raw`\cos x`, coef: cos, radius: () => Infinity, centers: null },
  "1/(1-x)": { f: (x) => 1 / (1 - x), tex: String.raw`\frac{1}{1 - x}`, coef: geometric, radius: (a) => Math.abs(1 - a), centers: [-Infinity, 1] },
  "ln(1+x)": { f: (x) => Math.log(1 + x), tex: String.raw`\ln(1 + x)`, coef: ln1p, radius: (a) => Math.abs(1 + a), centers: [-1, Infinity] },
  "arctan(x)": { f: Math.atan, tex: String.raw`\arctan x`, coef: arctan, radius: (a) => Math.hypot(1, a), centers: null },
};

export function centerOk(name: string, a: number) {
  const lim = FUNCTIONS[name].centers;
  return !lim || (lim[0] < a && a < lim[1]);
}

export function coefficients(name: string, a: number, n: number): number[] {
  return Array.from({ length: n + 1 }, (_, k) => FUNCTIONS[name].coef(a, k));
}

/** The degree-n Taylor polynomial about a, evaluated at x (Horner's rule). */
export function taylorPoly(name: string, a: number, n: number, x: number, coefs = coefficients(name, a, n)): number {
  let out = 0;
  for (let k = coefs.length - 1; k >= 0; k--) out = out * (x - a) + coefs[k];
  return out;
}

export const radius = (name: string, a = 0) => FUNCTIONS[name].radius(a);
