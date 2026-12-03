// F, f and f′ stacked on one x-axis with a draggable marker (port of app/widgets/f_fprime_F.py).
// Each plot is the derivative of the one above: orange pairs F's slope with f's height,
// purple pairs f's slope with f′'s height.
import { useState } from "react";
import { FUNCTIONS, FUNCTION_NAMES } from "./functions";
import GraphLayout, { type GraphProps } from "./GraphLayout";
import Plot, { Select, Slider, TexLine, axis, linspace } from "./Plot";

const X_MIN = 0, X_MAX = 2 * Math.PI;
const MARKER_MIN = 0.05; // short of 0, where √x has no slope
const TANGENT_HALF = 0.7;
const SLOPE_F = "#e8833a", SLOPE_D = "#8e44ad", CURVE = "#2c3e50";
const XS = linspace(X_MIN, X_MAX, 600);

function limits(ys: number[]): [number, number] {
  const keep = ys.filter((y, i) => XS[i] >= 0.3 && Number.isFinite(y));
  const lo = Math.min(0, ...keep), hi = Math.max(0, ...keep);
  const pad = 0.12 * (hi - lo || 1);
  return [lo - pad, hi + pad];
}

export default function FFPrimeF({ header }: GraphProps) {
  const [name, setName] = useState(FUNCTION_NAMES[0]);
  const [x0, setX0] = useState(1.5);
  const spec = FUNCTIONS[name];
  const acc = (x: number) => spec.F(x) - spec.F(0);
  const curves = [XS.map(acc), XS.map(spec.f), XS.map((x) => (x === 0 ? NaN : spec.d1(x)))];
  const Fv = acc(x0), fv = spec.f(x0), dv = spec.d1(x0);
  const vals = [Fv, fv, dv];
  const tx = [x0 - TANGENT_HALF, x0 + TANGENT_HALF];
  const barX = x0 + 0.06;
  const ax = ["y", "y2", "y3"];
  const labels = ["F(x) = ∫₀ˣ f(t) dt", "f(x)", "f′(x)"];

  const data = [
    ...curves.flatMap((ys, i) => [
      { x: XS, y: ys, yaxis: ax[i], mode: "lines", line: { color: CURVE, width: 2 } },
      { x: [x0], y: [vals[i]], yaxis: ax[i], mode: "markers", marker: { color: CURVE, size: 8 } },
    ]),
    { x: tx, y: tx.map((x) => Fv + fv * (x - x0)), yaxis: "y", mode: "lines", line: { color: SLOPE_F, width: 3 } },
    { x: [barX, barX], y: [0, fv], yaxis: "y2", mode: "lines", line: { color: SLOPE_F, width: 5 } },
    { x: tx, y: tx.map((x) => fv + dv * (x - x0)), yaxis: "y2", mode: "lines", line: { color: SLOPE_D, width: 3 } },
    { x: [barX, barX], y: [0, dv], yaxis: "y3", mode: "lines", line: { color: SLOPE_D, width: 5 } },
  ];
  const domains = [[0.7, 1], [0.36, 0.64], [0, 0.3]];
  const layout = {
    xaxis: axis([X_MIN, X_MAX], { anchor: "y3", title: { text: "x" } }),
    ...Object.fromEntries(curves.map((ys, i) => [
      i === 0 ? "yaxis" : `yaxis${i + 1}`,
      axis(limits(ys), { domain: domains[i], title: { text: labels[i], font: { size: 13 } } }),
    ])),
    shapes: domains.map((_, i) => ({
      type: "line", x0, x1: x0, xref: "x", yref: `${ax[i]} domain`, y0: 0, y1: 1,
      line: { color: "#7f8c8d", dash: "dash", width: 1 },
    })),
    margin: { l: 70, r: 16, t: 12, b: 44 },
  };
  const clamp = (x: number) => Math.min(X_MAX, Math.max(MARKER_MIN, Math.round(x * 100) / 100));

  return (
    <GraphLayout
      header={header}
      panel={
        <>
          <Select value={name} options={FUNCTION_NAMES} onChange={setName} />
          <Slider label="Marker x" value={x0} min={MARKER_MIN} max={X_MAX} step={0.01} onChange={setX0} />
          <div>
            Each plot is the derivative of the one above it.
            <br /><br />
            <b style={{ color: SLOPE_F }}>Orange</b>: the slope of F equals the height of f.
            <br />
            <b style={{ color: SLOPE_D }}>Purple</b>: the slope of f equals the height of f′.
            <br /><br />
            Drag on any plot to move the marker.
          </div>
          <TexLine tex={`f(x) = ${spec.f_latex}`} />
          <TexLine tex={`f'(x) = ${spec.d1_latex}`} />
        </>
      }
      plot={<Plot data={data} layout={layout} onDrag={(x) => setX0(clamp(x))} />}
      below={
        <>
          <TexLine tex={`F'(${x0.toFixed(2)}) = f(${x0.toFixed(2)}) = ${fv.toFixed(3)},\\qquad f'(${x0.toFixed(2)}) = ${dv.toFixed(3)}`} />
          <div style={{ textAlign: "center" }}>
            At x = {x0.toFixed(2)}: F = {Fv.toFixed(3)}, slope of F = f = {fv.toFixed(3)}, slope of f = f′ = {dv.toFixed(3)}
          </div>
        </>
      }
    />
  );
}
