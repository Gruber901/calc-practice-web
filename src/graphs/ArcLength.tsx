// Arc length: n straight chords vs the exact length (port of app/widgets/arc_length.py).
import { useState } from "react";
import GraphLayout, { type GraphProps } from "./GraphLayout";
import Plot, { Select, Slider, TexLine, axis, g, linspace } from "./Plot";
import { integrate } from "./revolution3d";

interface Curve {
  label: string;
  f: (x: number) => number;
  d1: (x: number) => number;
  lo: number;
  hi: number;
  a: number;
  b: number;
  d1Tex: string;
}
const CURVES: Curve[] = [
  { label: "y = x", f: (x) => x, d1: () => 1, lo: 0, hi: 3, a: 0, b: 2, d1Tex: "1" },
  { label: "y = x²", f: (x) => x ** 2, d1: (x) => 2 * x, lo: -2, hi: 2, a: 0, b: 2, d1Tex: "2x" },
  { label: "y = x√x  (x^3/2)", f: (x) => x ** 1.5, d1: (x) => 1.5 * Math.sqrt(x), lo: 0, hi: 3, a: 0, b: 2, d1Tex: String.raw`\frac{3}{2}\sqrt{x}` },
  { label: "y = sin x", f: Math.sin, d1: Math.cos, lo: 0, hi: 6.25, a: 0, b: 3, d1Tex: String.raw`\cos x` },
  { label: "y = cosh x", f: Math.cosh, d1: Math.sinh, lo: -2, hi: 2, a: -1, b: 1, d1Tex: String.raw`\sinh x` },
];
const STEP = 0.05, GAP = 0.25, N_MAX = 60;
const CHORD = "#d62728", CURVE = "#9aa5b1";

/** Total length of n equal-width chords on y = f(x) from a to b. */
export function polylineLength(f: (x: number) => number, a: number, b: number, n: number) {
  const xs = linspace(a, b, n + 1);
  return xs.slice(1).reduce((s, x, i) => s + Math.hypot(x - xs[i], f(x) - f(xs[i])), 0);
}

export const arcLength = (d1: (x: number) => number, a: number, b: number) => integrate((x) => Math.sqrt(1 + d1(x) ** 2), a, b);

export default function ArcLength({ header }: GraphProps) {
  const [index, setIndex] = useState(0);
  const c = CURVES[index];
  const [a, setA] = useState(c.a);
  const [b, setB] = useState(c.b);
  const [n, setN] = useState(4);
  const approx = polylineLength(c.f, a, b, n);
  const exact = arcLength(c.d1, a, b);
  const diff = exact - approx;
  const xs = linspace(c.lo, c.hi, 400);
  const xi = linspace(a, b, 400);
  const px = linspace(a, b, n + 1);
  const data = [
    { x: xs, y: xs.map(c.f), mode: "lines", line: { color: CURVE, width: 1.5, dash: "dash" } },
    { x: xi, y: xi.map(c.f), mode: "lines", line: { color: "#2c3e50", width: 3 }, opacity: 0.5 },
    { x: px, y: px.map(c.f), mode: "lines+markers", line: { color: CHORD, width: 2 }, marker: { size: Math.max(4, 10 - n / 8) } },
  ];

  return (
    <GraphLayout
      header={header}
      panel={
        <>
          <Select value={String(index)} options={CURVES.map((cv, i) => [String(i), cv.label] as [string, string])} onChange={(v) => {
            const nc = CURVES[Number(v)];
            setIndex(Number(v));
            setA(nc.a);
            setB(nc.b);
          }} />
          <Slider label="Start (a)" value={a} min={c.lo} max={c.hi} step={STEP} onChange={(v) => setA(Math.min(v, b - GAP))} />
          <Slider label="Stop (b)" value={b} min={c.lo} max={c.hi} step={STEP} onChange={(v) => setB(Math.max(v, a + GAP))} />
          <Slider label="Chords (n)" value={n} min={1} max={N_MAX} step={1} onChange={setN} format={String} />
          <div>Each red chord is a straight hypotenuse √(Δx² + Δy²). Raise n and the chords hug the curve, so their total length closes in on the exact arc length.</div>
          <div className="readout">
            {n} chord{n > 1 ? "s" : ""}: {approx.toFixed(4)}<br />
            Exact arc length: {exact.toFixed(4)}<br />
            Short by {diff.toFixed(4)} ({((100 * diff) / exact).toFixed(2)}%)
          </div>
        </>
      }
      plot={<Plot data={data} layout={{ xaxis: axis(undefined, { title: { text: "x" }, constrain: "domain" }), yaxis: axis(undefined, { scaleanchor: "x", scaleratio: 1 }) }} />}
      below={<TexLine tex={String.raw`L = \int_{${g(a)}}^{${g(b)}} \sqrt{1 + (${c.d1Tex})^2}\,dx \approx ${exact.toFixed(4)}`} />}
    />
  );
}
