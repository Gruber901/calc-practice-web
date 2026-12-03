// Shared 3D pieces for the solids of revolution (port of app/widgets/revolution3d.py).
// x is always the axis of revolution. Plotly's scene gives drag-to-rotate and scroll zoom.
import { linspace } from "./Plot";

export const N_THETA = 36;

// (elevation, azimuth) in degrees, as in the desktop app's matplotlib views.
export const VIEWS: Record<string, [number, number]> = {
  Default: [20, -60],
  Side: [0, -90],
  "End-on": [0, 0],
};

/** Plotly camera for a (elev, azim) view. */
export function camera(name: string) {
  const [elev, azim] = VIEWS[name].map((d) => (d * Math.PI) / 180);
  const r = 2.1;
  return {
    eye: { x: r * Math.cos(elev) * Math.cos(azim), y: r * Math.cos(elev) * Math.sin(azim), z: r * Math.sin(elev) },
    up: { x: 0, y: 0, z: 1 },
  };
}

/** Surface swept by y = radius(x) turning about the x axis. */
export function surface(xs: number[], radius: number[], color: string, opacity = 0.3) {
  const theta = linspace(0, 2 * Math.PI, N_THETA);
  return {
    type: "surface",
    x: theta.map(() => xs),
    y: theta.map((t) => radius.map((r) => r * Math.cos(t))),
    z: theta.map((t) => radius.map((r) => r * Math.sin(t))),
    colorscale: [[0, color], [1, color]],
    showscale: false,
    opacity,
    hoverinfo: "skip",
    lighting: { ambient: 0.75, diffuse: 0.5, specular: 0.05 },
  };
}

/** A flat ring (disk when inner = 0) at x = t. */
export function ring(t: number, inner: number, outer: number, color: string) {
  const theta = linspace(0, 2 * Math.PI, N_THETA);
  const rad = [inner, outer];
  return {
    type: "surface",
    x: theta.map(() => rad.map(() => t)),
    y: theta.map((th) => rad.map((r) => r * Math.cos(th))),
    z: theta.map((th) => rad.map((r) => r * Math.sin(th))),
    colorscale: [[0, color], [1, color]],
    showscale: false,
    opacity: 0.9,
    hoverinfo: "skip",
  };
}

/** Scene for x in [a, b] and radius up to m, with box proportions like the desktop app. */
export function scene(a: number, b: number, m: number, view: string) {
  const span = Math.max(b - a, 2 * m);
  const ax = (range: [number, number], title: string) => ({ range, title: { text: title }, showspikes: false, nticks: 5 });
  return {
    xaxis: ax([a, b], "x"),
    yaxis: ax([-m, m], ""),
    zaxis: ax([-m, m], ""),
    aspectmode: "manual",
    aspectratio: { x: (b - a) / span, y: (2 * m) / span, z: (2 * m) / span },
    camera: camera(view),
    dragmode: "turntable",
  };
}

// Composite Gauss-Legendre with 8 points per piece (port of arc_length.integrate).
const GL_NODES = [-0.9602898564975363, -0.7966664774136267, -0.525532409916329, -0.1834346424956498, 0.1834346424956498, 0.525532409916329, 0.7966664774136267, 0.9602898564975363];
const GL_WEIGHTS = [0.1012285362903763, 0.2223810344533745, 0.3137066458778873, 0.362683783378362, 0.362683783378362, 0.3137066458778873, 0.2223810344533745, 0.1012285362903763];

/** ∫ₐᵇ g(x) dx, accurate to ~1e-12 for smooth g; never evaluates g at a or b. */
export function integrate(g: (x: number) => number, a: number, b: number, pieces = 200): number {
  let total = 0;
  const h = (b - a) / pieces;
  for (let i = 0; i < pieces; i++) {
    const half = h / 2, mid = a + h * i + half;
    for (let k = 0; k < 8; k++) total += half * GL_WEIGHTS[k] * g(mid + half * GL_NODES[k]);
  }
  return total;
}
