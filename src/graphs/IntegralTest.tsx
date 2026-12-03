// Integral test: rectangles of height aₙ = f(n), width 1, against y = f(x)
// (port of app/widgets/integral_test.py).
import { useState } from "react";
import GraphLayout, { type GraphProps } from "./GraphLayout";
import Plot, { Select, Slider, TexLine, axis, g, linspace } from "./Plot";
import { zeta } from "./PartialSums";

type Key = "p" | "arctan" | "xlnx" | "gauss";
const FUNCTIONS: Record<Key, { label: string; start: number; tex: string }> = {
  p: { label: "1/x^p  (p-series)", start: 1, tex: String.raw`\frac{1}{x^{P}}` },
  arctan: { label: "1/(1 + x²)", start: 1, tex: String.raw`\frac{1}{1 + x^2}` },
  xlnx: { label: "1/(x ln x)", start: 2, tex: String.raw`\frac{1}{x\ln x}` },
  gauss: { label: "x·e^(−x²)", start: 1, tex: String.raw`x e^{-x^2}` },
};
const P_RANGE = [0.5, 3.0, 0.1, 2.0] as const;
const N_MAX = 40;
const FILL = "#dce8f4", RAY = "#2f5fb3", SIN = "#d1453b";

export function f(key: Key, x: number, p = 1): number {
  switch (key) {
    case "p": return x ** -p;
    case "arctan": return 1 / (1 + x ** 2);
    case "xlnx": return 1 / (x * Math.log(x));
    case "gauss": return x * Math.exp(-(x ** 2));
  }
}

function antiderivative(key: Key, x: number, p = 1): number {
  switch (key) {
    case "p": return Math.abs(p - 1) < 1e-12 ? Math.log(x) : x ** (1 - p) / (1 - p);
    case "arctan": return Math.atan(x);
    case "xlnx": return Math.log(Math.log(x));
    case "gauss": return -0.5 * Math.exp(-x * x);
  }
}

export const integral = (key: Key, a: number, b: number, p = 1) => antiderivative(key, b, p) - antiderivative(key, a, p);

/** ∫ₐ^∞ f(x) dx, or null if it diverges. */
export function improperIntegral(key: Key, a: number, p = 1): number | null {
  if (key === "p") return p > 1 + 1e-12 ? a ** (1 - p) / (p - 1) : null;
  if (key === "arctan") return Math.PI / 2 - Math.atan(a);
  if (key === "gauss") return 0.5 * Math.exp(-a * a);
  return null;
}

/** [lower, S, upper]: ∫_start^(last+1) f ≤ S = Σ f(n) ≤ f(start) + ∫_start^last f. */
export function bounds(key: Key, last: number, p = 1): [number, number, number] {
  const start = FUNCTIONS[key].start;
  let s = 0;
  for (let n = start; n <= last; n++) s += f(key, n, p);
  return [integral(key, start, last + 1, p), s, f(key, start, p) + integral(key, start, last, p)];
}

export function seriesSum(key: Key, p = 1): number | null {
  if (key === "p") return p > 1 + 1e-12 ? zeta(p) : null;
  if (key === "arctan") return (Math.PI / Math.tanh(Math.PI) - 1) / 2;
  if (key === "gauss") { let s = 0; for (let n = 1; n < 40; n++) s += f(key, n); return s; }
  return null;
}

const fmt4 = (v: number) => String(Number(v.toPrecision(4)));

function verdict(key: Key, p: number, start: number): string {
  const tail = improperIntegral(key, start, p);
  const first = f(key, start, p);
  if (tail !== null)
    return `The integral from ${start} to ∞ is finite (${fmt4(tail)}), so every partial sum is at most ${fmt4(first)} + ${fmt4(tail)} = ${fmt4(first + tail)}. The sums increase but are capped: the series converges (to ${fmt4(seriesSum(key, p)!)}, not to the integral).`;
  return `The integral from ${start} to ∞ is infinite, and every partial sum is bigger than an integral that grows without bound: the series diverges too.`;
}

export default function IntegralTest({ header }: GraphProps) {
  const [key, setKey] = useState<Key>("p");
  const [p, setP] = useState<number>(P_RANGE[3]);
  const [last, setLast] = useState(8);
  const start = FUNCTIONS[key].start;
  const pp = key === "p" ? p : 1;
  const xs = linspace(start, last + 1, 400);
  const ys = xs.map((x) => f(key, x, pp));
  let top = f(key, start, pp) * 1.12;
  if (key === "gauss") top = Math.max(...ys) * 1.12;

  const data: object[] = [];
  const shapes: object[] = [];
  for (const [shift, xa, ya] of [[0, "x", "y"], [1, "x2", "y2"]] as const) {
    data.push({ x: xs, y: ys, xaxis: xa, yaxis: ya, mode: "lines", fill: "tozeroy", fillcolor: "rgba(209,69,59,0.12)",
      line: { color: "#2c3e50", width: 2.2 }, name: "shaded: the integral", showlegend: shift === 0 });
    for (let n = start; n <= last; n++) {
      const firstOut = shift === 1 && n === start;
      shapes.push({ type: "rect", xref: xa, yref: ya, x0: n - shift, x1: n - shift + 1, y0: 0, y1: f(key, n, pp), layer: "below",
        fillcolor: firstOut ? "#e4e4e4" : FILL, line: { color: firstOut ? "#9aa5b1" : RAY, width: 0.9, dash: firstOut ? "dash" : "solid" } });
    }
  }
  data.push({ x: [null], y: [null], type: "bar", marker: { color: FILL, line: { color: RAY, width: 1 } }, name: "rectangles: the terms", showlegend: true });

  const [lower, s, upper] = bounds(key, last, pp);
  const fTex = key === "p" ? (p === 1 ? String.raw`\frac{1}{x}` : FUNCTIONS.p.tex.replace("P", g(p))) : FUNCTIONS[key].tex;
  const tex = String.raw`\int_{${start}}^{${last + 1}} ${fTex}\,dx = ${lower.toFixed(4)}\ \leq\ S_{${last}} = ${s.toFixed(4)}\ \leq\ ${upper.toFixed(4)}`;
  const titleFont = { size: 13 };

  return (
    <GraphLayout
      header={header}
      panel={
        <>
          <Select value={key} options={Object.entries(FUNCTIONS).map(([k, v]) => [k, v.label] as [Key, string])} onChange={setKey} />
          {key === "p" && <Slider label="Power (p)" value={p} min={P_RANGE[0]} max={P_RANGE[1]} step={P_RANGE[2]} onChange={(v) => setP(Math.round(v * 1e10) / 1e10)} format={g} />}
          <Slider label="Last term (N)" value={last} min={3} max={N_MAX} step={1} onChange={setLast} format={String} />
          <div>Each rectangle has width 1 and height aₙ = f(n), so its area is the term aₙ.</div>
          <div>Left: starting each rectangle at x = n, they cover the area under the curve: the sum is at least the integral.</div>
          <div>Right: shifted one step left, they fit under the curve: the sum without its first term is at most the integral.</div>
          <div>Trapped between the two, the sum is finite exactly when the integral is.</div>
        </>
      }
      plot={<Plot data={data} layout={{
        xaxis: axis([start - 0.3, last + 1.3], { domain: [0, 0.47], title: { text: "x" }, dtick: last > 20 ? 5 : 1 }),
        xaxis2: axis([start - 1.3, last + 1.3], { domain: [0.53, 1], anchor: "y2", title: { text: "x" }, dtick: last > 20 ? 5 : 1 }),
        yaxis: axis([0, top]),
        yaxis2: axis([0, top], { anchor: "x2", matches: "y" }),
        shapes,
        annotations: [
          { text: "Sum ≥ integral", xref: "paper", yref: "paper", x: 0.235, y: 1.06, showarrow: false, font: titleFont },
          { text: "Sum − first term ≤ integral", xref: "paper", yref: "paper", x: 0.765, y: 1.06, showarrow: false, font: titleFont },
        ],
        showlegend: true, legend: { x: 0.47, xanchor: "right", y: 1, yanchor: "top", bgcolor: "rgba(0,0,0,0)" },
        margin: { t: 40 },
      }} />}
      below={<><TexLine tex={tex} /><div className="readout center">{verdict(key, pp, start)}</div></>}
    />
  );
}
