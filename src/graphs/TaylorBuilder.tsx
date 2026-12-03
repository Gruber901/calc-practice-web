// Taylor polynomial builder: f and its degree-n Taylor polynomial about a
// (port of app/widgets/taylor_builder.py). Click or drag on the plot to move the center.
import { useState } from "react";
import GraphLayout, { type GraphProps } from "./GraphLayout";
import Plot, { Select, Slider, TexLine, axis, g, linspace } from "./Plot";
import { FUNCTIONS as SERIES, coefficients, radius, taylorPoly } from "./seriesMath";

type Range = [number, number];
const FUNCTIONS: Record<string, { label: string; x: Range; y: Range; a: Range }> = {
  "e^x": { label: "e^x", x: [-4, 4], y: [-2, 12], a: [-3, 3] },
  "sin(x)": { label: "sin x", x: [-8, 8], y: [-3, 3], a: [-6, 6] },
  "cos(x)": { label: "cos x", x: [-8, 8], y: [-3, 3], a: [-6, 6] },
  "ln(1+x)": { label: "ln(1 + x)", x: [-1, 4], y: [-4, 3], a: [-0.5, 3] },
  "1/(1-x)": { label: "1/(1 − x)", x: [-3, 1.6], y: [-3, 8], a: [-2, 0.7] },
  "arctan(x)": { label: "arctan x", x: [-4, 4], y: [-3, 3], a: [-2, 2] },
};
const TOLERANCES = [0.5, 0.1, 0.01, 0.001];
const N_MAX = 15, A_STEP = 0.05;
const SIN = "#d1453b", AXIS = "#6b7785";

/** [lo, hi]: the stretch of xs around a where |f − Pₙ| < tol, or null. */
export function goodInterval(name: string, a: number, n: number, tol: number, xs: number[]): Range | null {
  const coefs = coefficients(name, a, n);
  const ok = xs.map((x) => {
    const err = Math.abs(SERIES[name].f(x) - taylorPoly(name, a, n, x, coefs));
    return Number.isFinite(err) && err < tol;
  });
  let i = 0;
  xs.forEach((x, j) => { if (Math.abs(x - a) < Math.abs(xs[i] - a)) i = j; });
  if (!ok[i]) return null;
  let lo = i, hi = i;
  while (lo > 0 && ok[lo - 1]) lo--;
  while (hi < xs.length - 1 && ok[hi + 1]) hi++;
  return [xs[lo], xs[hi]];
}

const sig4 = (v: number) => String(Number(v.toPrecision(4)));

/** Pₙ(x) written out: the first few nonzero terms with rounded coefficients. */
export function polyTex(name: string, a: number, n: number, terms = 4): string {
  const coefs = coefficients(name, a, n);
  const shift = Math.abs(a) < 1e-9 ? "x" : a > 0 ? `(x - ${g(a)})` : `(x + ${g(-a)})`;
  const parts: [string, string][] = [];
  coefs.forEach((c, k) => {
    if (Math.abs(c) < 1e-12 || parts.length === terms) return;
    const mag = sig4(Math.abs(c));
    const power = k === 1 ? shift : `${shift}^{${k}}`;
    const body = k === 0 ? mag : mag === "1" ? power : String.raw`${mag}\,${power}`;
    parts.push([c < 0 ? "-" : "+", body]);
  });
  if (!parts.length) return `P_{${n}}(x) = 0`;
  let out = (parts[0][0] === "-" ? "-" : "") + parts[0][1];
  for (const [sign, body] of parts.slice(1)) out += ` ${sign} ${body}`;
  if (coefs.filter((c) => Math.abs(c) >= 1e-12).length > terms) out += String.raw` + \ldots`;
  return `P_{${n}}(x) = ${out}`;
}

function verdict(a: number, n: number, tol: number, good: Range | null, R: number) {
  const where = good ? `for x from ${good[0].toFixed(2)} to ${good[1].toFixed(2)}` : "only at the center";
  let text = `P${n} is within ${g(tol)} of f ${where}.`;
  if (Number.isFinite(R))
    text += ` The series about ${g(a)} has radius R = ${Number(R.toPrecision(3))}, so it can only match f between ${(a - R).toFixed(2)} and ${(a + R).toFixed(2)}, however big n gets.`;
  else text += " This series converges for every x: raise n and the band keeps growing.";
  return text;
}

export default function TaylorBuilder({ header }: GraphProps) {
  const [name, setName] = useState("e^x");
  const [n, setN] = useState(3);
  const [a, setA] = useState(0);
  const [tolIndex, setTolIndex] = useState(1);
  const cfg = FUNCTIONS[name];
  const tol = TOLERANCES[tolIndex];
  const setCenter = (v: number) => setA(Math.round(Math.min(Math.max(v, cfg.a[0]), cfg.a[1]) / A_STEP) * A_STEP);
  const [x0, x1] = cfg.x, [y0, y1] = cfg.y;
  const span = y1 - y0;
  const xs = linspace(x0, x1, 1200);
  const f = SERIES[name].f;
  const ys = xs.map((x) => { const y = f(x); return Number.isFinite(y) && y > y0 - 5 * span && y < y1 + 5 * span ? y : null; });
  const coefs = coefficients(name, a, n);
  const poly = xs.map((x) => taylorPoly(name, a, n, x, coefs));
  const good = goodInterval(name, a, n, tol, xs);
  const R = radius(name, a);

  const shapes: object[] = [];
  if (good) shapes.push({ type: "rect", x0: good[0], x1: good[1], yref: "paper", y0: 0, y1: 1, fillcolor: "#d8efd9", line: { width: 0 }, layer: "below" });
  if (Number.isFinite(R))
    for (const edge of [a - R, a + R])
      if (x0 < edge && edge < x1) shapes.push({ type: "line", x0: edge, x1: edge, yref: "paper", y0: 0, y1: 1, line: { color: AXIS, width: 1.2, dash: "dash" } });
  const data = [
    { x: xs, y: ys, mode: "lines", line: { color: "#2c3e50", width: 2.6 }, name: `y = ${cfg.label}` },
    { x: xs, y: poly, mode: "lines", line: { color: SIN, width: 2, dash: "dash" }, name: `P${n}` },
    { x: [a], y: [f(a)], mode: "markers", marker: { color: SIN, size: 11 }, showlegend: false },
  ];

  return (
    <GraphLayout
      header={header}
      panel={
        <>
          <Select value={name} options={Object.entries(FUNCTIONS).map(([k, v]) => [k, v.label] as [string, string])} onChange={(v) => { setName(v); setA(0); }} />
          <Slider label="Degree (n)" value={n} min={0} max={N_MAX} step={1} onChange={setN} format={String} />
          <Slider label="Center (a)" value={a} min={cfg.a[0]} max={cfg.a[1]} step={A_STEP} onChange={setCenter} format={g} />
          <Slider label="Tolerance" value={tolIndex} min={0} max={TOLERANCES.length - 1} step={1} onChange={setTolIndex} format={(i) => g(TOLERANCES[i])} />
          <div>The dashed curve is the Taylor polynomial Pₙ about the center a (the dot). It matches f's value and first n derivatives there.</div>
          <div>Raise the degree n and the green band, where Pₙ is within the tolerance of f, grows. Click or drag on the plot to move the center.</div>
          <div>For ln(1 + x), 1/(1 − x) and arctan x the band stops growing at the dashed lines a ± R: outside the radius of convergence, more terms make it worse.</div>
        </>
      }
      plot={<Plot data={data} onDrag={(x) => setCenter(x)} layout={{
        xaxis: axis([x0, x1], { title: { text: "x" } }),
        yaxis: axis([y0, y1]),
        shapes, showlegend: true, legend: { x: 0, y: 1, bgcolor: "rgba(0,0,0,0)" },
      }} />}
      below={<><TexLine tex={polyTex(name, a, n)} /><div className="readout center">{verdict(a, n, tol, good, R)}</div></>}
    />
  );
}
