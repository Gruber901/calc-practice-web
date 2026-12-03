// Unit circle (SVG, draggable) beside a sin/cos/tan wave, both driven by one angle in
// whole degrees (port of app/widgets/unit_circle.py).
import { useEffect, useRef, useState } from "react";
import GraphLayout, { type GraphProps } from "./GraphLayout";
import Plot, { Select, Slider, axis, linspace } from "./Plot";

const COS_COLOR = "#2f6fed", SIN_COLOR = "#e0453a", TAN_COLOR = "#2e9d57";
const SIN_COS: Record<number, [string, string]> = { 0: ["0", "1"], 30: ["1/2", "√3/2"], 45: ["√2/2", "√2/2"], 60: ["√3/2", "1/2"], 90: ["1", "0"] };
const TAN: Record<number, string> = { 0: "0", 30: "√3/3", 45: "1", 60: "√3" };
const SNAP = [...new Set([...Array.from({ length: 13 }, (_, i) => i * 30), ...Array.from({ length: 9 }, (_, i) => i * 45)])].sort((a, b) => a - b);
const CURVES: [string, string[]][] = [["Sin", ["sin"]], ["Cos", ["cos"]], ["Sin & Cos", ["sin", "cos"]], ["Tan", ["tan"]], ["All three", ["sin", "cos", "tan"]]];

const signed = (t: string, s: number) => (t === "0" || s > 0 ? t : "-" + t);

/** (cos, sin, tan) as exact text for special angles, else null. */
export function exactValues(deg: number): [string, string, string] | null {
  const d = ((deg % 360) + 360) % 360;
  const [ref, s, c] = d <= 90 ? [d, 1, 1] : d <= 180 ? [180 - d, 1, -1] : d <= 270 ? [d - 180, -1, -1] : [360 - d, -1, 1];
  if (!(ref in SIN_COS)) return null;
  const [sinT, cosT] = SIN_COS[ref];
  return [signed(cosT, c), signed(sinT, s), ref === 90 ? "undefined" : signed(TAN[ref], s * c)];
}

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
export function radianLabel(deg: number): string {
  if (deg === 0) return "0";
  const k = gcd(deg, 180);
  const n = deg / k, d = 180 / k;
  const top = n === 1 ? "π" : `${n}π`;
  return d === 1 ? top : `${top}/${d}`;
}

const WAVE_X = linspace(0, 2 * Math.PI, 1441);
const TAN_Y = WAVE_X.map((x) => (Math.abs(Math.tan(x)) > 6 ? NaN : Math.tan(x)));

function Circle({ deg, degrees, labels, quadrants, onDrag }: { deg: number; degrees: boolean; labels: boolean; quadrants: boolean; onDrag: (d: number) => void }) {
  const R = 100, ext = R * 1.55;
  const t = (deg * Math.PI) / 180;
  const px = R * Math.cos(t), py = -R * Math.sin(t);
  const svg = useRef<SVGSVGElement>(null);
  const drag = (e: React.PointerEvent) => {
    const pt = svg.current!.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const p = pt.matrixTransform(svg.current!.getScreenCTM()!.inverse());
    onDrag(((Math.round((Math.atan2(-p.y, p.x) * 180) / Math.PI) % 360) + 360) % 360);
  };
  const ink = "#1d2939";
  const r = R * 0.22;
  const arc = deg === 0 ? "" : `M ${r} 0 A ${r} ${r} 0 ${deg > 180 ? 1 : 0} 0 ${r * Math.cos(t)} ${-r * Math.sin(t)}`;
  return (
    <svg
      ref={svg}
      viewBox="-195 -175 390 350"
      className="unit-circle"
      onPointerDown={(e) => { (e.target as Element).setPointerCapture?.(e.pointerId); drag(e); }}
      onPointerMove={(e) => e.buttons & 1 && drag(e)}
      style={{ touchAction: "none", fontSize: 9 }}
    >
      <defs>
        <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10" fill="none" stroke={ink} strokeOpacity={0.65} />
        </marker>
      </defs>
      {quadrants && ([[1, -1, "#2e9d57", "I", "all +"], [-1, -1, "#e0453a", "II", "sin +"], [-1, 1, "#2f6fed", "III", "tan +"], [1, 1, "#e0a030", "IV", "cos +"]] as const).map(([sx, sy, color, n, l]) => (
        <g key={n}>
          <rect x={Math.min(0, sx * ext)} y={Math.min(0, sy * ext)} width={ext} height={ext} fill={color} fillOpacity={0.11} />
          <text x={sx * R * 1.35} y={sy * R * 1.45} fill={color} textAnchor="middle" fontSize={11}>
            <tspan x={sx * R * 1.35} dy="-0.2em">{n}</tspan>
            <tspan x={sx * R * 1.35} dy="1.2em">{l}</tspan>
          </text>
        </g>
      ))}
      {labels && SNAP.slice(0, -1).map((a) => {
        const ta = (a * Math.PI) / 180;
        return <line key={a} x1={0} y1={0} x2={R * Math.cos(ta)} y2={-R * Math.sin(ta)} stroke={ink} strokeOpacity={0.24} strokeWidth={0.7} />;
      })}
      {[[ext, 0], [-ext, 0], [0, ext], [0, -ext]].map(([x, y], i) => (
        <line key={i} x1={0} y1={0} x2={x} y2={y} stroke={ink} strokeOpacity={0.65} markerEnd="url(#arrow)" />
      ))}
      <text x={ext + 4} y={10} fill={ink}>x</text>
      <text x={-10} y={-ext - 2} fill={ink}>y</text>
      <circle r={R} fill="none" stroke={ink} strokeOpacity={0.8} strokeWidth={1.5} />
      {labels && SNAP.slice(0, -1).map((a) => {
        const ta = (a * Math.PI) / 180;
        const ct = Math.cos(ta), st = Math.sin(ta);
        const [c, s] = exactValues(a)!;
        const txt = degrees ? `${a}°` : radianLabel(a);
        const coord = `(${c}, ${s})`;
        const gap = 0.12 * R;
        let angle, coords;
        if (Math.abs(ct) < 0.1) {
          const y = -1.14 * R * Math.sign(st) + 3;
          angle = <text x={-6} y={y} textAnchor="end">{txt}</text>;
          coords = <text x={6} y={y}>{coord}</text>;
        } else if (Math.abs(st) < 0.1) {
          const x = 1.1 * R * Math.sign(ct);
          const anchor = ct > 0 ? "start" : "end";
          angle = <text x={x} y={gap + 3} textAnchor={anchor}>{txt}</text>;
          coords = <text x={x} y={-gap + 3} textAnchor={anchor}>{coord}</text>;
        } else {
          angle = <text x={1.13 * R * ct} y={-1.13 * R * st + 3} textAnchor="middle">{txt}</text>;
          coords = <text x={1.4 * R * ct} y={-1.4 * R * st + 3} textAnchor={ct > 0 ? "start" : "end"}>{coord}</text>;
        }
        return (
          <g key={a} fill={ink}>
            <circle cx={R * ct} cy={-R * st} r={2.2} fillOpacity={0.85} />
            <g fillOpacity={0.8}>{angle}</g>
            {coords}
          </g>
        );
      })}
      <line x1={px} y1={py} x2={px} y2={0} stroke={ink} strokeOpacity={0.5} strokeDasharray="3 3" />
      <line x1={px} y1={py} x2={0} y2={py} stroke={ink} strokeOpacity={0.5} strokeDasharray="3 3" />
      <line x1={0} y1={0} x2={px} y2={0} stroke={COS_COLOR} strokeWidth={4} strokeLinecap="round" />
      <line x1={0} y1={0} x2={0} y2={py} stroke={SIN_COLOR} strokeWidth={4} strokeLinecap="round" />
      {Math.abs(px) > 14 && <text x={px / 2} y={py <= 0 ? 11 : -5} fill={COS_COLOR} textAnchor="middle">cos</text>}
      {Math.abs(py) > 14 && <text x={px >= 0 ? -4 : 4} y={py / 2 + 3} fill={SIN_COLOR} textAnchor={px >= 0 ? "end" : "start"}>sin</text>}
      {arc && <path d={arc} fill="none" stroke={ink} strokeOpacity={0.8} strokeWidth={1.3} />}
      {deg > 12 && <text x={(r + 9) * Math.cos(t / 2)} y={-(r + 9) * Math.sin(t / 2) + 3} fill={ink} textAnchor="middle">θ</text>}
      <line x1={0} y1={0} x2={px} y2={py} stroke={ink} strokeWidth={2} />
      <circle cx={px} cy={py} r={5} fill={ink} style={{ cursor: "grab" }} />
    </svg>
  );
}

export default function UnitCircle({ header }: GraphProps) {
  const [deg, setDeg] = useState(45);
  const [degrees, setDegrees] = useState(false);
  const [snap, setSnap] = useState(true);
  const [labels, setLabels] = useState(true);
  const [quadrants, setQuadrants] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [shown, setShown] = useState("Sin & Cos");

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setDeg((d) => (d + 1) % 361), 16);
    return () => clearInterval(id);
  }, [playing]);

  const setAngle = (v: number) => setDeg(snap && !playing ? SNAP.reduce((best, a) => (Math.abs(a - v) < Math.abs(best - v) ? a : best)) : v);

  const t = (deg * Math.PI) / 180;
  const c = Math.cos(t), s = Math.sin(t);
  const values: (number | null)[] = [c, s, Math.abs(c) < 1e-9 ? null : s / c];
  const exact = exactValues(deg);
  const keys = CURVES.find(([n]) => n === shown)![1];
  const ylim: [number, number] = keys.includes("tan") ? [-3, 3] : [-1.3, 1.3];
  const curve = { sin: [WAVE_X.map(Math.sin), SIN_COLOR, "sin θ", s], cos: [WAVE_X.map(Math.cos), COS_COLOR, "cos θ", c], tan: [TAN_Y, TAN_COLOR, "tan θ", values[2]] } as const;
  const data = keys.flatMap((k) => {
    const [ys, color, name, v] = curve[k as keyof typeof curve];
    const dot = v !== null && v >= ylim[0] && v <= ylim[1] ? [{ x: [t], y: [v], mode: "markers", marker: { color, size: 9 }, showlegend: false }] : [];
    return [{ x: WAVE_X, y: ys, mode: "lines", line: { color, width: 2 }, name }, ...dot];
  });

  return (
    <GraphLayout
      header={header}
      panel={
        <>
          <div style={{ fontSize: 22, fontWeight: 700 }}>θ = {degrees ? `${deg}°` : radianLabel(deg)}</div>
          <div className="readout">
            {(["cos", "sin", "tan"] as const).map((name, i) => {
              const v = values[i];
              let text: string;
              if (v === null) text = "undefined";
              else {
                const vv = Math.abs(v) < 1e-12 ? 0 : v;
                const ex = exact?.[i];
                text = !ex ? vv.toFixed(3) : ["0", "1", "-1"].includes(ex) ? ex : `${ex} ≈ ${vv.toFixed(3)}`;
              }
              return <div key={name} style={{ color: [COS_COLOR, SIN_COLOR, TAN_COLOR][i] }}><b>{name} θ</b> = {text}</div>;
            })}
          </div>
          <Slider label="Angle" value={deg} min={0} max={360} step={1} onChange={setAngle} format={(v) => `${v}°`} />
          <div className="segmented">
            <button className={!degrees ? "checked" : ""} onClick={() => setDegrees(false)}>Radians</button>
            <button className={degrees ? "checked" : ""} onClick={() => setDegrees(true)}>Degrees</button>
          </div>
          <label className="row" style={{ flexDirection: "row" }}><input type="checkbox" checked={snap} onChange={(e) => setSnap(e.target.checked)} /> Snap</label>
          <label className="row" style={{ flexDirection: "row" }}><input type="checkbox" checked={labels} onChange={(e) => setLabels(e.target.checked)} /> Labels</label>
          <label className="row" style={{ flexDirection: "row" }}><input type="checkbox" checked={quadrants} onChange={(e) => setQuadrants(e.target.checked)} /> Quadrants</label>
          <button className={playing ? "checked" : ""} onClick={() => setPlaying(!playing)}>{playing ? "⏸ Pause" : "▶ Play"}</button>
          <Select label="Show" value={shown} options={CURVES.map(([n]) => n)} onChange={setShown} />
        </>
      }
      plot={
        <div className="circle-and-wave">
          <Circle deg={deg} degrees={degrees} labels={labels} quadrants={quadrants} onDrag={setAngle} />
          <div className="wave">
            <Plot
              data={data}
              layout={{
                xaxis: axis([0, 2 * Math.PI], { tickvals: [0, 1, 2, 3, 4].map((i) => (i * Math.PI) / 2), ticktext: degrees ? ["0°", "90°", "180°", "270°", "360°"] : ["0", "π/2", "π", "3π/2", "2π"] }),
                yaxis: axis(ylim),
                showlegend: true,
                legend: { x: 1, xanchor: "right", y: 1, bgcolor: "rgba(255,255,255,0.8)" },
                shapes: [{ type: "line", x0: t, x1: t, yref: "paper", y0: 0, y1: 1, line: { color: "#999", dash: "dash", width: 1 } }],
              }}
            />
          </div>
        </div>
      }
    />
  );
}
