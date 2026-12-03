// Terms aₙ (top) and partial sums Sₙ (bottom) of a series (port of app/widgets/partial_sums.py).
import { useState } from "react";
import GraphLayout, { type GraphProps } from "./GraphLayout";
import Plot, { Select, Slider, TexLine, axis, g, linspace } from "./Plot";

type Key = "geometric" | "p" | "harmonic" | "alternating" | "telescoping" | "nth-term";
const SERIES: Record<Key, { label: string; param: "r" | "p" | null; tex: string }> = {
  geometric: { label: "Geometric series", param: "r", tex: String.raw`\sum_{n=1}^{N} r^{n-1}` },
  p: { label: "p-series", param: "p", tex: String.raw`\sum_{n=1}^{N} \frac{1}{n^{p}}` },
  harmonic: { label: "Harmonic series", param: null, tex: String.raw`\sum_{n=1}^{N} \frac{1}{n}` },
  alternating: { label: "Alternating harmonic", param: null, tex: String.raw`\sum_{n=1}^{N} \frac{(-1)^{n+1}}{n}` },
  telescoping: { label: "Telescoping: 1/(n(n+1))", param: null, tex: String.raw`\sum_{n=1}^{N} \frac{1}{n(n+1)}` },
  "nth-term": { label: "n/(n+1): terms go to 1", param: null, tex: String.raw`\sum_{n=1}^{N} \frac{n}{n+1}` },
};
const PARAMS = { r: [-1.2, 1.2, 0.05, 0.5], p: [0.5, 3.0, 0.1, 2.0] } as const;
const N_MAX = 200;
const FILL = "#dce8f4", RAY = "#2f5fb3", SIN = "#d1453b", COS = "#2f6fed";

export function term(key: Key, n: number, param = 0): number {
  switch (key) {
    case "geometric": return param ** (n - 1);
    case "p": return 1 / n ** param;
    case "harmonic": return 1 / n;
    case "alternating": return (-1) ** (n + 1) / n;
    case "telescoping": return 1 / (n * (n + 1));
    case "nth-term": return n / (n + 1);
  }
}

/** Σ 1/nᵖ for p > 1: head plus the Euler–Maclaurin tail. */
export function zeta(p: number, cutoff = 1000): number {
  let head = 0;
  for (let n = 1; n < cutoff; n++) head += n ** -p;
  return head + cutoff ** (1 - p) / (p - 1) + 0.5 * cutoff ** -p + (p * cutoff ** (-p - 1)) / 12;
}

export function seriesSum(key: Key, param = 0): number | null {
  if (key === "geometric") return Math.abs(param) < 1 ? 1 / (1 - param) : null;
  if (key === "p") return param > 1 ? zeta(param) : null;
  if (key === "alternating") return Math.LN2;
  if (key === "telescoping") return 1;
  return null;
}

function verdict(key: Key, p: number | null, a: number[], s: number[], total: number | null): string {
  if (total !== null) {
    const gap = Math.abs(total - s[s.length - 1]);
    return `Converges to ${Number(total.toPrecision(6))}. After ${s.length} terms the partial sum is ${Number(gap.toPrecision(2))} away; adding more terms closes the gap.`;
  }
  if (key === "geometric") return `|r| = ${g(Math.abs(p!))} ≥ 1, so the terms never shrink to 0 and the partial sums can't settle: it diverges.`;
  if (key === "nth-term") return "The terms go to 1, not 0, so each step adds almost 1 and Sₙ climbs forever: it diverges.";
  if (key === "p" && p! > 1 - 1e-9) return "p = 1 is the harmonic series: the terms go to 0, but Sₙ grows like ln N without bound. It diverges.";
  return `The terms shrink (the last is ${Number(Math.abs(a[a.length - 1]).toPrecision(3))}), but Sₙ keeps growing without bound: it diverges. Slow growth is still growth.`;
}

export default function PartialSums({ header }: GraphProps) {
  const [key, setKey] = useState<Key>("geometric");
  const [params, setParams] = useState({ r: 0.5, p: 2.0 });
  const [count, setCount] = useState(20);
  const pname = SERIES[key].param;
  const p = pname ? params[pname] : null;
  const n = Array.from({ length: count }, (_, i) => i + 1);
  const a = n.map((k) => term(key, k, p ?? 0));
  const s: number[] = [];
  a.reduce((acc, v) => { s.push(acc + v); return acc + v; }, 0);
  const total = seriesSum(key, p ?? 0);

  const data: object[] = [
    { type: "bar", x: n, y: a, marker: { color: FILL, line: { color: RAY, width: 0.8 } }, width: count <= 60 ? 0.7 : 0.9, yaxis: "y2" },
    { x: n, y: s, mode: "lines+markers", line: { color: SIN, width: 1.8 }, marker: { size: Math.max(3, 8 - count / 30) } },
  ];
  const shapes: object[] = [];
  const annotations: object[] = [];
  let sumRange: [number, number] | undefined;
  if (total !== null) {
    shapes.push({ type: "line", xref: "paper", x0: 0, x1: 1, y0: total, y1: total, yref: "y", line: { color: COS, dash: "dash", width: 1.5 } });
    annotations.push({ xref: "paper", x: 1, y: total, yref: "y", text: `sum = ${Number(total.toPrecision(4))}`, showarrow: false, xanchor: "right", yanchor: "top", font: { color: COS, size: 12 } });
    if (s.every(Number.isFinite)) {
      const lo = Math.min(...s, total, 0), hi = Math.max(...s, total);
      const pad = 0.08 * (hi - lo || 1);
      sumRange = [lo - pad, hi + pad];
    }
  } else if (key === "harmonic") {
    const xs = linspace(1, count, 200);
    data.push({ x: xs, y: xs.map((x) => Math.log(x) + 0.5772), mode: "lines", line: { color: "#9aa5b1", width: 1.2, dash: "dash" }, name: "ln N + 0.577", showlegend: true });
  }

  let tex = SERIES[key].tex;
  if (p !== null) tex = key === "p" ? tex.replace("{p}", `{${g(p)}}`) : tex.replace("r^", `(${g(p)})^`);
  tex = `S_{${count}} = ${tex.replace("{N}", `{${count}}`)} = ${Number(s[s.length - 1].toPrecision(5))}`;

  return (
    <GraphLayout
      header={header}
      panel={
        <>
          <Select value={key} options={Object.entries(SERIES).map(([k, v]) => [k, v.label] as [Key, string])} onChange={setKey} />
          {pname && (
            <Slider label={pname === "r" ? "Ratio (r)" : "Power (p)"} value={params[pname]} min={PARAMS[pname][0]} max={PARAMS[pname][1]} step={PARAMS[pname][2]}
              onChange={(v) => setParams({ ...params, [pname]: Math.round(v * 1e10) / 1e10 })} format={g} />
          )}
          <Slider label="Terms added (N)" value={count} min={1} max={N_MAX} step={1} onChange={setCount} format={String} />
          <div>Top: the terms aₙ. Bottom: the partial sums Sₙ, adding one term at a time. The terms going to 0 is not enough: the harmonic series still climbs forever, just slowly. A series converges only when Sₙ levels off.</div>
          <div className="readout">{verdict(key, p, a, s, total)}</div>
        </>
      }
      plot={<Plot data={data} layout={{
        xaxis: axis([0.3, count + 0.7], { anchor: "y", title: { text: "n" } }),
        yaxis: axis(sumRange, { domain: [0, 0.46], title: { text: "Sₙ" } }),
        yaxis2: axis(undefined, { domain: [0.54, 1], anchor: "x", title: { text: "aₙ" } }),
        shapes, annotations, bargap: 0.1, showlegend: key === "harmonic", legend: { x: 1, xanchor: "right", y: 0, yanchor: "bottom" },
      }} />}
      below={<TexLine tex={tex} />}
    />
  );
}
