// A Plotly chart that redraws in place when its data or layout change, plus the small
// controls every graph panel uses (port of the desktop's matplotlib canvas + Qt controls).
import { useEffect, useRef } from "react";
import Plotly from "plotly.js-dist-min";
import { renderTex } from "../lib/math";

// Plotly's own types are strict about literal unions; the graphs build plain objects.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Trace = Record<string, any>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Layout = Record<string, any>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const P = Plotly as any;

const BASE: Layout = {
  margin: { l: 48, r: 16, t: 16, b: 40 },
  paper_bgcolor: "white",
  plot_bgcolor: "white",
  font: { family: "Open Sans, sans-serif", size: 14, color: "#1d2939" },
  showlegend: false,
  dragmode: false,
};

export function axis(range?: [number, number], extra: Layout = {}): Layout {
  return { range, gridcolor: "rgba(0,0,0,0.08)", zerolinecolor: "#888", zeroline: true, fixedrange: true, ...extra };
}

/** Data coordinates (on the first x and y axes) under a pointer event. */
export function dataPoint(node: HTMLDivElement, e: { clientX: number; clientY: number }, yAxis = "yaxis"): [number, number] | null {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const full = (node as any)._fullLayout;
  if (!full?.xaxis) return null;
  const rect = node.getBoundingClientRect();
  const xa = full.xaxis, ya = full[yAxis];
  return [xa.p2l(e.clientX - rect.left - xa._offset), ya.p2l(e.clientY - rect.top - ya._offset)];
}

export default function Plot({ data, layout, onReady, onDrag, config }: {
  data: Trace[];
  layout: Layout;
  onReady?: (el: HTMLDivElement) => void;
  /** Called with data coordinates while the pointer is pressed on the plot. */
  onDrag?: (x: number, y: number, node: HTMLDivElement) => void;
  config?: Layout;
}) {
  const el = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const dragFn = useRef(onDrag);
  dragFn.current = onDrag;
  useEffect(() => {
    const node = el.current!;
    P.react(node, data, { ...BASE, ...layout, autosize: true }, { displayModeBar: false, responsive: true, ...config });
  });
  useEffect(() => {
    const node = el.current!;
    const move = (e: PointerEvent) => {
      if (!dragging.current || !dragFn.current) return;
      const p = dataPoint(node, e);
      if (p) dragFn.current(p[0], p[1], node);
    };
    const down = (e: PointerEvent) => {
      if (!dragFn.current || e.button !== 0) return;
      dragging.current = true;
      node.setPointerCapture(e.pointerId);
      move(e);
    };
    const up = () => {
      dragging.current = false;
    };
    node.addEventListener("pointerdown", down);
    node.addEventListener("pointermove", move);
    node.addEventListener("pointerup", up);
    node.addEventListener("pointercancel", up);
    return () => {
      node.removeEventListener("pointerdown", down);
      node.removeEventListener("pointermove", move);
      node.removeEventListener("pointerup", up);
      node.removeEventListener("pointercancel", up);
    };
  }, []);
  useEffect(() => {
    const node = el.current!;
    onReady?.(node);
    const ro = new ResizeObserver(() => P.Plots.resize(node));
    ro.observe(node);
    return () => {
      ro.disconnect();
      P.purge(node);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <div ref={el} className="graph-canvas" style={{ width: "100%", height: "100%" }} />;
}

// --- controls ---
export function Slider({ label, value, min, max, step, onChange, format = (v) => v.toFixed(2) }: {
  label: string; value: number; min: number; max: number; step: number;
  onChange: (v: number) => void; format?: (v: number) => string;
}) {
  return (
    <label>
      <span className="row"><span className="grow">{label}</span><span>{format(value)}</span></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

export function Select<T extends string>({ label, value, options, onChange }: {
  label?: string; value: T; options: readonly T[] | readonly [T, string][]; onChange: (v: T) => void;
}) {
  return (
    <label>
      {label && <span>{label}</span>}
      <select value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map((o) => {
          const [v, text] = Array.isArray(o) ? o : [o, o];
          return <option key={v} value={v}>{text}</option>;
        })}
      </select>
    </label>
  );
}

export function Segmented<T extends string>({ value, options, onChange }: {
  value: T; options: readonly [T, string][]; onChange: (v: T) => void;
}) {
  return (
    <div className="segmented">
      {options.map(([v, text]) => (
        <button key={v} className={v === value ? "checked" : ""} onClick={() => onChange(v)}>{text}</button>
      ))}
    </div>
  );
}

/** A TeX formula shown under or beside a graph. */
export function TexLine({ tex }: { tex: string }) {
  return <div className="tex-line" dangerouslySetInnerHTML={{ __html: renderTex(tex, true) }} />;
}

// --- numbers ---
export function linspace(a: number, b: number, n: number): number[] {
  return Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));
}

export const fmt = (v: number, digits = 4) => v.toFixed(digits);
/** Python's "%g"-ish: shortest form without trailing zeros. */
export const g = (v: number) => String(Number(v.toPrecision(6)));
