// Disk / washer method about the x-axis (port of app/widgets/volume_revolution.py).
import { useState } from "react";
import GraphLayout, { type GraphProps } from "./GraphLayout";
import Plot, { Select, Slider, TexLine, axis, linspace } from "./Plot";
import { ring, scene, surface } from "./revolution3d";
import ViewBar from "./ViewBar";

interface Option {
  label: string;
  R: (x: number) => number;
  r: ((x: number) => number) | null;
  a: number;
  b: number;
  aTex: string;
  bTex: string;
  integrand: string;
  exactTex: string;
}

const OPTIONS: Option[] = [
  { label: "y = x", R: (x) => x, r: null, a: 0, b: 2, aTex: "0", bTex: "2", integrand: "(x)^2", exactTex: String.raw`\dfrac{8\pi}{3}` },
  { label: "y = x²", R: (x) => x ** 2, r: null, a: 0, b: 2, aTex: "0", bTex: "2", integrand: "(x^2)^2", exactTex: String.raw`\dfrac{32\pi}{5}` },
  { label: "y = √x", R: Math.sqrt, r: null, a: 0, b: 4, aTex: "0", bTex: "4", integrand: String.raw`(\sqrt{x})^2`, exactTex: String.raw`8\pi` },
  { label: "y = sin x", R: Math.sin, r: null, a: 0, b: Math.PI, aTex: "0", bTex: String.raw`\pi`, integrand: String.raw`(\sin x)^2`, exactTex: String.raw`\dfrac{\pi^2}{2}` },
  { label: "Washer: y = x and y = x²", R: (x) => x, r: (x) => x ** 2, a: 0, b: 1, aTex: "0", bTex: "1", integrand: String.raw`\left[(x)^2 - (x^2)^2\right]`, exactTex: String.raw`\dfrac{2\pi}{15}` },
  { label: "Washer: y = √x and y = x²", R: Math.sqrt, r: (x) => x ** 2, a: 0, b: 1, aTex: "0", bTex: "1", integrand: String.raw`\left[(\sqrt{x})^2 - (x^2)^2\right]`, exactTex: String.raw`\dfrac{3\pi}{10}` },
];
const N_X = 40;
const BLUE = "#4c8bf5", ORANGE = "#e8833a", RED = "#d62728";

export default function VolumeRevolution({ header }: GraphProps) {
  const [index, setIndex] = useState(0);
  const [pos, setPos] = useState(0.5);
  const [view, setView] = useState({ name: "Default", rev: 0 });
  const o = OPTIONS[index];
  const xs = linspace(o.a, o.b, N_X);
  const R = xs.map(o.R), r = xs.map((x) => (o.r ? o.r(x) : 0));
  const m = Math.max(...R) * 1.1;
  const t = o.a + (o.b - o.a) * pos;
  const Rt = o.R(t), rt = o.r ? o.r(t) : 0;
  const area = Math.PI * (Rt ** 2 - rt ** 2);

  const data2d = [
    { x: xs, y: r, mode: "lines", line: { width: o.r ? 2 : 0, color: ORANGE } },
    { x: xs, y: R, mode: "lines", fill: "tonexty", fillcolor: "rgba(76,139,245,0.25)", line: { color: BLUE, width: 2 } },
    { x: [t, t], y: [rt, Rt], mode: "lines", line: { color: RED, width: 4 } },
  ];
  const data3d = [surface(xs, R, BLUE), ...(o.r ? [surface(xs, r, ORANGE)] : []), ring(t, rt, Rt, RED)];

  return (
    <GraphLayout
      header={header}
      panel={
        <>
          <Select label="Region" value={String(index)} options={OPTIONS.map((op, i) => [String(i), op.label] as [string, string])} onChange={(v) => { setIndex(Number(v)); setPos(0.5); }} />
          <Slider label="Slice position" value={pos} min={0} max={1} step={0.01} onChange={setPos} format={() => `x = ${t.toFixed(2)}`} />
          <div className="readout">
            x = {t.toFixed(2)}:<br />
            {o.r ? <>A = π(R² − r²) = π({Rt.toFixed(2)}² − {rt.toFixed(2)}²) = {area.toFixed(2)}</> : <>A = πR² = π({Rt.toFixed(2)})² = {area.toFixed(2)}</>}
          </div>
        </>
      }
      plot={
        <div className="two-plots">
          <Plot data={data2d} layout={{ xaxis: axis([o.a - 0.05 * (o.b - o.a), o.b * 1.05], { title: { text: "x (axis of revolution)" } }), yaxis: axis([-0.05 * m, m]) }} />
          <Plot data={data3d} layout={{ scene: scene(o.a, o.b, m, view.name), uirevision: `${index}-${view.rev}`, margin: { l: 0, r: 0, t: 0, b: 0 } }} />
        </div>
      }
      below={
        <>
          <ViewBar onView={(name) => setView({ name, rev: view.rev + 1 })} />
          <TexLine tex={String.raw`V = \pi \int_{${o.aTex}}^{${o.bTex}} ${o.integrand}\,dx = ${o.exactTex}`} />
        </>
      }
    />
  );
}
