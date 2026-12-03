// Left / Right / Midpoint / Trapezoid / Simpson approximations with the error bound
// (port of app/widgets/integral_approx.py).
import { useState } from "react";
import { FUNCTIONS, FUNCTION_NAMES, type Fn } from "./functions";
import GraphLayout, { type GraphProps } from "./GraphLayout";
import Plot, { Select, Slider, TexLine, axis, linspace } from "./Plot";

const X_MAX = 2 * Math.PI;
const STEP = 0.5;
const N_MAX = 100;
const POS = "#4C9BE8", NEG = "#E8744C";

type Key = "left" | "right" | "midpoint" | "trapezoid" | "simpson";
const METHODS: [Key, string][] = [
  ["left", "Left endpoint"], ["right", "Right endpoint"], ["midpoint", "Midpoint"],
  ["trapezoid", "Trapezoid"], ["simpson", "Simpson's rule"],
];
const LETTER: Record<Key, string> = { left: "L", right: "R", midpoint: "M", trapezoid: "T", simpson: "S" };
const SYMBOLIC: Record<Key, string> = {
  left: String.raw`L_n = \Delta x\,[\,f(x_0) + f(x_1) + f(x_2) + \cdots + f(x_{n-1})\,]`,
  right: String.raw`R_n = \Delta x\,[\,f(x_1) + f(x_2) + f(x_3) + \cdots + f(x_n)\,]`,
  midpoint: String.raw`M_n = \Delta x\,[\,f(m_1) + f(m_2) + \cdots + f(m_n)\,],\ m_i = \frac{x_{i-1}+x_i}{2}`,
  trapezoid: String.raw`T_n = \frac{\Delta x}{2}\,[\,f(x_0) + 2f(x_1) + \cdots + 2f(x_{n-1}) + f(x_n)\,]`,
  simpson: String.raw`S_n = \frac{\Delta x}{3}\,[\,f(x_0) + 4f(x_1) + 2f(x_2) + \cdots + 4f(x_{n-1}) + f(x_n)\,]`,
};
const ERROR_FORMULA: Record<Key, [string, 1 | 2 | 4]> = {
  left: [String.raw`|E| \leq \frac{K_1\,(b-a)^2}{2n},\quad K_1 = \max|f'(x)|`, 1],
  right: [String.raw`|E| \leq \frac{K_1\,(b-a)^2}{2n},\quad K_1 = \max|f'(x)|`, 1],
  midpoint: [String.raw`|E| \leq \frac{K_2\,(b-a)^3}{24\,n^2},\quad K_2 = \max|f''(x)|`, 2],
  trapezoid: [String.raw`|E| \leq \frac{K_2\,(b-a)^3}{12\,n^2},\quad K_2 = \max|f''(x)|`, 2],
  simpson: [String.raw`|E| \leq \frac{K_4\,(b-a)^5}{180\,n^4},\quad K_4 = \max|f^{(4)}(x)|`, 4],
};

export function approximate(key: Key, f: (x: number) => number, a: number, b: number, n: number) {
  const dx = (b - a) / n;
  const xs = linspace(a, b, n + 1);
  let pts: number[], coefs: number[], pref: number;
  if (key === "left") [pts, coefs, pref] = [xs.slice(0, -1), Array(n).fill(1), dx];
  else if (key === "right") [pts, coefs, pref] = [xs.slice(1), Array(n).fill(1), dx];
  else if (key === "midpoint") [pts, coefs, pref] = [xs.slice(0, -1).map((x, i) => (x + xs[i + 1]) / 2), Array(n).fill(1), dx];
  else if (key === "trapezoid") [pts, coefs, pref] = [xs, xs.map((_, i) => (i === 0 || i === n ? 1 : 2)), dx / 2];
  else [pts, coefs, pref] = [xs, xs.map((_, i) => (i === 0 || i === n ? 1 : i % 2 ? 4 : 2)), dx / 3];
  const vals = pts.map(f);
  const total = pref * vals.reduce((s, v, i) => s + coefs[i] * v, 0);
  return { xs, pts, coefs, vals, pref, total };
}

export function errorBound(key: Key, fn: Fn, a: number, b: number, n: number): [number, number, number] {
  const order = ERROR_FORMULA[key][1];
  const d = order === 1 ? fn.d1 : order === 2 ? fn.d2 : fn.d4;
  const K = Math.max(...linspace(a, b, 2001).map((x) => Math.abs(d(x))).filter(Number.isFinite));
  const L = b - a;
  const bound = { left: (K * L ** 2) / (2 * n), right: (K * L ** 2) / (2 * n), midpoint: (K * L ** 3) / (24 * n ** 2),
    trapezoid: (K * L ** 3) / (12 * n ** 2), simpson: (K * L ** 5) / (180 * n ** 4) }[key];
  return [order, K, bound];
}

/** Polygons under the curve, each with the sign of its area. */
function sliceShapes(key: Key, xs: number[], vals: number[], n: number): [number[][], number][] {
  const out: [number[][], number][] = [];
  if (key === "left" || key === "right" || key === "midpoint") {
    for (let i = 0; i < n; i++) out.push([[[xs[i], 0], [xs[i], vals[i]], [xs[i + 1], vals[i]], [xs[i + 1], 0]], vals[i]]);
  } else if (key === "trapezoid") {
    for (let i = 0; i < n; i++) out.push([[[xs[i], 0], [xs[i], vals[i]], [xs[i + 1], vals[i + 1]], [xs[i + 1], 0]], vals[i] + vals[i + 1]]);
  } else {
    for (let i = 0; i < n; i += 2) {
      const [x0, x1, x2] = [xs[i], xs[i + 1], xs[i + 2]];
      const [y0, y1, y2] = [vals[i], vals[i + 1], vals[i + 2]];
      const p = (x: number) => // parabola through the three points (Lagrange form)
        (y0 * (x - x1) * (x - x2)) / ((x0 - x1) * (x0 - x2)) + (y1 * (x - x0) * (x - x2)) / ((x1 - x0) * (x1 - x2)) + (y2 * (x - x0) * (x - x1)) / ((x2 - x0) * (x2 - x1));
      out.push([[[x0, 0], ...linspace(x0, x2, 30).map((x) => [x, p(x)]), [x2, 0]], y0 + 4 * y1 + y2]);
    }
  }
  return out;
}

function numericLine(key: Key, n: number, pref: number, coefs: number[], vals: number[], total: number) {
  const term = (c: number, v: number) => (c === 1 ? v.toFixed(3) : `${c}(${v.toFixed(3)})`);
  const items = coefs.map((c, i) => term(c, vals[i]));
  const shown = items.length <= 4 ? items : [...items.slice(0, 3), "\\cdots", items[items.length - 1]];
  const body = shown.join(" + ").replace(/\+ -/g, "- ");
  return `${LETTER[key]}_{${n}} = ${pref.toFixed(4)}\\,[\\,${body}\\,] = ${total.toFixed(4)}`;
}

function polyTrace(polys: number[][][], color: string) {
  const x: (number | null)[] = [], y: (number | null)[] = [];
  for (const poly of polys) {
    for (const [px, py] of poly) { x.push(px); y.push(py); }
    x.push(poly[0][0], null);
    y.push(poly[0][1], null);
  }
  return { x, y, mode: "lines", fill: "toself", fillcolor: color + "8c", line: { color: "#1f3b5c", width: 0.6 }, hoverinfo: "skip" };
}

export default function IntegralApprox({ header }: GraphProps) {
  const [fnName, setFnName] = useState(FUNCTION_NAMES[0]);
  const [key, setKey] = useState<Key>("left");
  const [a, setA] = useState(0);
  const [b, setB] = useState(3);
  const [n, setN] = useState(10);
  const fn = FUNCTIONS[fnName];
  const nn = key === "simpson" ? Math.max(2, n + (n % 2)) : n; // Simpson needs an even n
  const ap = approximate(key, fn.f, a, b, nn);
  const exact = fn.F(b) - fn.F(a);
  const [order, K, bound] = errorBound(key, fn, a, b, nn);

  const xf = linspace(0, X_MAX, 400);
  const yf = xf.map(fn.f);
  const lo = Math.min(0, ...yf), hi = Math.max(0, ...yf);
  const pad = 0.08 * (hi - lo);
  const shapes = sliceShapes(key, ap.xs, ap.vals, nn);
  const vline = (x: number) => ({ type: "line", x0: x, x1: x, yref: "paper", y0: 0, y1: 1, line: { color: "gray", dash: "dash" } });
  const data = [
    polyTrace(shapes.filter(([, s]) => s >= 0).map(([p]) => p), POS),
    polyTrace(shapes.filter(([, s]) => s < 0).map(([p]) => p), NEG),
    { x: xf, y: yf, mode: "lines", line: { color: "black", width: 2 } },
  ];
  const method = METHODS.find(([k]) => k === key)![1];
  const lines = [
    String.raw`\int_{${a.toFixed(1)}}^{${b.toFixed(1)}} ${fn.f_latex}\,dx = ${exact.toFixed(4)}\ \mathrm{(exact)}`,
    SYMBOLIC[key],
    numericLine(key, nn, ap.pref, ap.coefs, ap.vals, ap.total),
    ERROR_FORMULA[key][0],
    String.raw`K_${order} = ${K.toFixed(4)}\quad\Rightarrow\quad \mathrm{bound} = ${bound.toFixed(6)}`,
    String.raw`\mathrm{actual\ error} = |\mathrm{exact} - \mathrm{approx}| = ${Math.abs(exact - ap.total).toFixed(6)}`,
  ];

  return (
    <GraphLayout
      header={header}
      panel={
        <>
          <Select label="Function" value={fnName} options={FUNCTION_NAMES} onChange={setFnName} />
          <Select label="Method" value={key} options={METHODS} onChange={setKey} />
          <Slider label="Start (a)" value={a} min={0} max={Math.round(X_MAX / STEP) * STEP} step={STEP} format={(v) => v.toFixed(1)} onChange={(v) => setA(Math.min(v, b - STEP))} />
          <Slider label="Stop (b)" value={b} min={0} max={Math.round(X_MAX / STEP) * STEP} step={STEP} format={(v) => v.toFixed(1)} onChange={(v) => setB(Math.max(v, a + STEP))} />
          <Slider label="Slices (n)" value={nn} min={key === "simpson" ? 2 : 1} max={N_MAX} step={key === "simpson" ? 2 : 1} format={(v) => String(v)} onChange={setN} />
          <div className="readout">
            {method}: {ap.total.toFixed(4)}<br />Exact: {exact.toFixed(4)}<br />Error: {Math.abs(exact - ap.total).toFixed(4)}
          </div>
        </>
      }
      plot={<Plot data={data} layout={{ xaxis: axis([-0.2, X_MAX + 0.2]), yaxis: axis([lo - pad, hi + pad]), shapes: [vline(a), vline(b)], title: { text: `${method}, n = ${nn}`, font: { size: 15 } }, margin: { l: 48, r: 16, t: 40, b: 40 } }} />}
      below={<div className="math-rows">{lines.map((l, i) => <TexLine key={i} tex={l} />)}</div>}
    />
  );
}
