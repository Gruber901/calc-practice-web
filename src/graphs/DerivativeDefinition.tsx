// Secant → tangent (port of app/widgets/derivative_definition.py).
import { useState } from "react";
import GraphLayout, { type GraphProps } from "./GraphLayout";
import Plot, { Select, Slider, axis, linspace } from "./Plot";

const FUNCS: Record<string, [(x: number) => number, (x: number) => number]> = {
  "sin(x)": [Math.sin, Math.cos],
  "x²": [(x) => x ** 2, (x) => 2 * x],
  "x³": [(x) => x ** 3, (x) => 3 * x ** 2],
  x: [(x) => x, () => 1],
};
const X_MIN = -3, X_MAX = 3;
const XS = linspace(X_MIN, X_MAX, 600);

export default function DerivativeDefinition({ header }: GraphProps) {
  const [name, setName] = useState("sin(x)");
  const [x1, setX1] = useState(-1);
  const [x2, setX2] = useState(1.5);
  const [f, df] = FUNCS[name];
  const ys = XS.map(f);
  const lo = Math.min(...ys), hi = Math.max(...ys);
  const pad = 0.1 * (hi - lo || 1);
  const y1 = f(x1), y2 = f(x2), h = x2 - x1;
  const slope = df(x1);
  const m = Math.abs(h) < 1e-9 ? null : (y2 - y1) / h;

  const data = [
    { x: XS, y: ys, mode: "lines", line: { color: "blue", width: 2 }, name: "f(x)" },
    ...(m === null ? [] : [{ x: XS, y: XS.map((x) => y1 + m * (x - x1)), mode: "lines", line: { color: "red" }, name: "secant" }]),
    { x: XS, y: XS.map((x) => y1 + slope * (x - x1)), mode: "lines", line: { color: "green", dash: "dash" }, name: "tangent (true f′(x))" },
    { x: [x1, x2], y: [y1, y2], mode: "markers", marker: { color: "black", size: 8 }, showlegend: false },
  ];

  return (
    <GraphLayout
      header={header}
      panel={
        <>
          <Select value={name} options={Object.keys(FUNCS)} onChange={setName} />
          <Slider label="left x" value={x1} min={X_MIN} max={X_MAX} step={0.001} onChange={setX1} format={(v) => v.toFixed(3)} />
          <Slider label="right x" value={x2} min={X_MIN} max={X_MAX} step={0.001} onChange={setX2} format={(v) => v.toFixed(3)} />
          <div className="readout">
            {m === null ? (
              <>h = 0 → secant slope undefined<br />f′(x) = {slope.toFixed(4)}</>
            ) : (
              <>h = {h.toFixed(3)}<br />secant slope = {m.toFixed(4)}<br />f′(x) = {slope.toFixed(4)}<br />error = {Math.abs(m - slope).toFixed(4)}</>
            )}
          </div>
        </>
      }
      plot={<Plot data={data} layout={{ xaxis: axis([X_MIN, X_MAX]), yaxis: axis([lo - pad, hi + pad]), showlegend: true, legend: { x: 0.01, y: 0.99, bgcolor: "rgba(255,255,255,0.8)" } }} />}
    />
  );
}
