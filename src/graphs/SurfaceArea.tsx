// Surface area of revolution about the x-axis, band by band as frustums
// (port of app/widgets/surface_area.py).
import { useState } from "react";
import GraphLayout, { type GraphProps } from "./GraphLayout";
import Plot, { Select, Slider, TexLine, axis, linspace } from "./Plot";
import { integrate, scene, surface } from "./revolution3d";
import ViewBar from "./ViewBar";

interface Option {
  label: string;
  f: (x: number) => number;
  d1: (x: number) => number;
  a: number;
  b: number;
  aTex: string;
  bTex: string;
  integrand: string;
  exactTex: string;
  exact: number;
}

const OPTIONS: Option[] = [
  { label: "Cone: y = x/2", f: (x) => x / 2, d1: () => 0.5, a: 0, b: 2, aTex: "0", bTex: "2",
    integrand: String.raw`\dfrac{x}{2}\sqrt{1 + \left(\dfrac{1}{2}\right)^2}`, exactTex: String.raw`\sqrt{5}\,\pi`, exact: Math.sqrt(5) * Math.PI },
  { label: "y = √x", f: Math.sqrt, d1: (x) => 0.5 / Math.sqrt(x), a: 0, b: 4, aTex: "0", bTex: "4",
    integrand: String.raw`\sqrt{x}\,\sqrt{1 + \left(\dfrac{1}{2\sqrt{x}}\right)^2}`, exactTex: String.raw`\dfrac{\pi}{6}(17\sqrt{17} - 1)`, exact: (Math.PI / 6) * (17 * Math.sqrt(17) - 1) },
  { label: "y = x³", f: (x) => x ** 3, d1: (x) => 3 * x ** 2, a: 0, b: 1, aTex: "0", bTex: "1",
    integrand: String.raw`x^3\sqrt{1 + (3x^2)^2}`, exactTex: String.raw`\dfrac{\pi}{27}(10\sqrt{10} - 1)`, exact: (Math.PI / 27) * (10 * Math.sqrt(10) - 1) },
  { label: "y = sin x", f: Math.sin, d1: Math.cos, a: 0, b: Math.PI, aTex: "0", bTex: String.raw`\pi`,
    integrand: String.raw`\sin x\,\sqrt{1 + (\cos x)^2}`, exactTex: String.raw`2\pi\left(\sqrt{2} + \ln(1 + \sqrt{2})\right)`, exact: 2 * Math.PI * (Math.SQRT2 + Math.log(1 + Math.SQRT2)) },
  { label: "Sphere: y = √(4 − x²)", f: (x) => Math.sqrt(Math.max(4 - x ** 2, 0)), d1: (x) => -x / Math.sqrt(4 - x ** 2), a: -2, b: 2, aTex: "-2", bTex: "2",
    integrand: String.raw`\sqrt{4 - x^2}\,\sqrt{1 + \left(\dfrac{-x}{\sqrt{4 - x^2}}\right)^2}`, exactTex: String.raw`16\pi`, exact: 16 * Math.PI },
];
const N_X = 40, N_MAX = 40;
const SURFACE = "#4c8bf5", BAND = "#d62728";

/** Lateral area of each of the n frustums: 2π · (average radius) · (slant length). */
export function frustumAreas(f: (x: number) => number, a: number, b: number, n: number): number[] {
  const xs = linspace(a, b, n + 1);
  const r = xs.map((x) => Math.abs(f(x)));
  return xs.slice(1).map((x, i) => 2 * Math.PI * ((r[i] + r[i + 1]) / 2) * Math.hypot(x - xs[i], r[i + 1] - r[i]));
}

export function surfaceArea(f: (x: number) => number, d1: (x: number) => number, a: number, b: number) {
  return 2 * Math.PI * integrate((x) => Math.abs(f(x)) * Math.sqrt(1 + d1(x) ** 2), a, b);
}

export default function SurfaceArea({ header }: GraphProps) {
  const [index, setIndex] = useState(0);
  const [n, setN] = useState(6);
  const [band, setBand] = useState(3);
  const [view, setView] = useState({ name: "Default", rev: 0 });
  const o = OPTIONS[index];
  const k = Math.min(band, n);
  const xs = linspace(o.a, o.b, N_X);
  const R = xs.map((x) => Math.abs(o.f(x)));
  const m = Math.max(...R) * 1.1;
  const xf = linspace(o.a, o.b, 300);
  const yf = xf.map(o.f);
  const bx = linspace(o.a, o.b, n + 1);
  const br = bx.map((x) => Math.abs(o.f(x)));
  const [x0, x1, r0, r1] = [bx[k - 1], bx[k], br[k - 1], br[k]];
  const areas = frustumAreas(o.f, o.a, o.b, n);
  const rbar = (r0 + r1) / 2, ds = Math.hypot(x1 - x0, r1 - r0);
  const pad = 0.05 * (o.b - o.a);

  const data2d = [
    { x: xf, y: yf, mode: "lines", line: { color: SURFACE, width: 2 } },
    { x: xf, y: yf.map((y) => -y), mode: "lines", line: { color: SURFACE, width: 1, dash: "dash" }, opacity: 0.5 },
    { x: bx, y: br, mode: "lines+markers", line: { color: BAND, width: 1 }, marker: { size: 5 }, opacity: 0.45 },
    { x: [x0, x1], y: [r0, r1], mode: "lines", line: { color: BAND, width: 5 } },
    { x: [x0, x1], y: [-r0, -r1], mode: "lines", line: { color: BAND, width: 2 }, opacity: 0.5 },
  ];
  const data3d = [surface(xs, R, SURFACE, 0.25), { ...surface([x0, x1], [r0, r1], BAND, 0.9) }];

  return (
    <GraphLayout
      header={header}
      panel={
        <>
          <Select label="Curve" value={String(index)} options={OPTIONS.map((op, i) => [String(i), op.label] as [string, string])} onChange={(v) => setIndex(Number(v))} />
          <Slider label="Bands (n)" value={n} min={1} max={N_MAX} step={1} onChange={(v) => { setN(v); setBand(Math.max(1, Math.min(band, v))); }} format={String} />
          <Slider label="Highlighted band" value={k} min={1} max={n} step={1} onChange={setBand} format={(v) => `${v} of ${n}`} />
          <div className="readout">
            Band {k}: x from {x0.toFixed(2)} to {x1.toFixed(2)}.<br />
            Area = 2π · r̄ · Δs = 2π({rbar.toFixed(3)})({ds.toFixed(3)}) = {areas[k - 1].toFixed(4)}
            <br /><br />
            All {n} band{n > 1 ? "s" : ""} together: {areas.reduce((s, v) => s + v, 0).toFixed(4)}
            <br />
            Exact surface area: {o.exact.toFixed(4)}
          </div>
        </>
      }
      plot={
        <div className="two-plots">
          <Plot data={data2d} layout={{
            xaxis: axis([o.a - pad, o.b + pad], { title: { text: "x (axis of revolution)" } }),
            yaxis: axis([-m, m], { scaleanchor: "x", scaleratio: 1 }),
            shapes: [{ type: "rect", x0, x1, yref: "paper", y0: 0, y1: 1, fillcolor: BAND, opacity: 0.08, line: { width: 0 } }],
          }} />
          <Plot data={data3d} layout={{ scene: scene(o.a, o.b, m, view.name), uirevision: `${index}-${view.rev}`, margin: { l: 0, r: 0, t: 0, b: 0 } }} />
        </div>
      }
      below={
        <>
          <ViewBar onView={(name) => setView({ name, rev: view.rev + 1 })} />
          <TexLine tex={String.raw`S = 2\pi \int_{${o.aTex}}^{${o.bTex}} ${o.integrand}\,dx = ${o.exactTex} \approx ${o.exact.toFixed(4)}`} />
        </>
      }
    />
  );
}
