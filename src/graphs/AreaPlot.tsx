// Shaded area between a and b with the FTC worked out (port of app/widgets/area_plot.py).
import { useState } from "react";
import { FUNCTIONS, FUNCTION_NAMES } from "./functions";
import GraphLayout, { type GraphProps } from "./GraphLayout";
import Plot, { Select, Slider, TexLine, axis, g, linspace } from "./Plot";

const SCALE = 20; // slider step 1/20
const X_MAX = 15;
const GAP = 0.5; // start and stop stay at least 0.5 apart

const gcd = (a: bigint, b: bigint): bigint => (b === 0n ? (a < 0n ? -a : a) : gcd(b, a % b));
/** F(b) - F(a) exactly, for x (F = x²/2) and x² (F = x³/3), with a = i/20 and b = j/20. */
function exactFraction(name: string, i: number, j: number): [bigint, bigint] {
  const [p, d] = name === "y = x" ? [2n, 2n * 400n] : [3n, 3n * 8000n];
  const num = BigInt(j) ** p - BigInt(i) ** p;
  const k = gcd(num, d) || 1n;
  return [num / k, d / k];
}

export default function AreaPlot({ header }: GraphProps) {
  const [name, setName] = useState(FUNCTION_NAMES[0]);
  const [a, setA] = useState(0);
  const [b, setB] = useState(Math.round(Math.PI * SCALE) / SCALE);
  const spec = FUNCTIONS[name];
  const { f, F } = spec;
  const yShift = ["y = x", "y = x²", "y = √x"].includes(name) ? 0.2 : name === "y = sin(x)" ? 1.5 : 2;
  const exact = F(b) - F(a);

  const xs = linspace(0, X_MAX, 500);
  const xf = linspace(a, b, 400);
  const yf = xf.map(f);
  const pos = yf.map((y) => Math.max(y, 0));
  const neg = yf.map((y) => Math.min(y, 0));
  const hasNeg = yf.some((y) => y < 0);
  const data = [
    { x: xf, y: xf.map(() => 0), mode: "lines", line: { width: 0 }, hoverinfo: "skip" },
    { x: xf, y: pos, mode: "lines", fill: "tonexty", fillcolor: "rgba(31,119,180,0.5)", line: { width: 0 }, hoverinfo: "skip" },
    { x: xf, y: xf.map(() => 0), mode: "lines", line: { width: 0 }, hoverinfo: "skip" },
    { x: xf, y: neg, mode: "lines", fill: "tonexty", fillcolor: "rgba(214,39,40,0.5)", line: { width: 0 }, hoverinfo: "skip" },
    { x: xs, y: xs.map(f), mode: "lines", line: { color: "black", width: 2 } },
  ];
  const vline = (x: number) => ({ type: "line" as const, x0: x, x1: x, yref: "paper" as const, y0: 0, y1: 1, line: { color: "green", dash: "dash" as const, width: 1.2 } });

  // the FTC line
  const atB = spec.F_latex.replace(/@/g, g(b));
  let atA = spec.F_latex.replace(/@/g, g(a));
  if (atA.startsWith("-")) atA = `(${atA})`;
  const dec = exact.toFixed(4).replace(/0+$/, "").replace(/\.$/, "");
  let tail: string;
  if (spec.rational) {
    const [n, d] = exactFraction(name, Math.round(a * SCALE), Math.round(b * SCALE));
    tail = d === 1n ? `= ${n}` : `= ${n < 0n ? "-" : ""}\\frac{${n < 0n ? -n : n}}{${d}} = ${dec}`;
  } else tail = `\\approx ${dec}`;
  const tex = `\\int_{${g(a)}}^{${g(b)}} ${spec.f_latex}\\,dx = \\left[${spec.F_latex.replace(/@/g, "x")}\\right]_{${g(a)}}^{${g(b)}} = ${atB} - ${atA} ${tail}`;

  return (
    <GraphLayout
      header={header}
      panel={
        <>
          <Select value={name} options={FUNCTION_NAMES} onChange={setName} />
          <Slider label="Start (a)" value={a} min={0} max={X_MAX} step={1 / SCALE} onChange={(v) => setA(Math.min(v, Math.max(b - GAP, 0)))} />
          <Slider label="Stop (b)" value={b} min={0} max={X_MAX} step={1 / SCALE} onChange={(v) => setB(Math.max(v, Math.min(a + GAP, X_MAX)))} />
          <div>
            Shaded area under {name} from x = {g(a)} to x = {g(b)}
            {hasNeg && <><br />Red area below the axis counts as negative.</>}
          </div>
          <div className="readout">Area: {exact.toFixed(4)}</div>
        </>
      }
      plot={<Plot data={data} layout={{ xaxis: axis([-0.2, X_MAX + 0.2]), yaxis: axis([-yShift, X_MAX - yShift], { scaleanchor: "x", scaleratio: 1 }), shapes: [vline(a), vline(b)] }} />}
      below={<TexLine tex={tex} />}
    />
  );
}
