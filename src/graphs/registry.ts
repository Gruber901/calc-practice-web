// The Graphs gallery (port of app/graph_registry.py). `hidden` entries (no widget in the
// desktop gallery either) stay out of the gallery, search and "See it:" rows.
import type { GraphInfo } from "../lib/search";

export interface GraphEntry extends GraphInfo {
  lessonId: string;
}

export const GRAPHS: GraphEntry[] = [
  { id: "derivative-definition", title: "Definition of the Derivative", level: "calc1", lessonId: "basic-derivatives",
    hint: "Drag the right slider toward the left one and watch the secant become the tangent." },
  { id: "unit-circle", title: "Unit Circle", level: "calc1", lessonId: "trig-unit-circle",
    hint: "Drag the point or use the slider. Press Play to watch the wave trace out." },
  { id: "area-plot", title: "Area Plot", level: "calc1", lessonId: "ftc",
    hint: "The shaded area under the curve is the value of the integral." },
  { id: "f-fprime-F", title: "f(x) vs f′(x) vs F(x)", level: "calc1", lessonId: "ftc",
    hint: "Drag the marker. The slope of each curve is the height of the one below it." },
  { id: "volume-revolution", title: "Volume of Revolution", level: "calc2", lessonId: "volumes",
    hint: "Pick a region to see the solid it sweeps out when rotated." },
  { id: "integral-approx", title: "Approximating Integrals", level: "calc2", lessonId: "approximation",
    hint: "Pick a method, then raise n. Watch the error bound shrink and the approximation close in on the exact value." },
  { id: "arc-length", title: "Arc Length", level: "calc2", lessonId: "arc-length",
    hint: "Raise n and watch the chords' total length close in on the exact arc length." },
  { id: "surface-area", title: "Surface Area", level: "calc2", lessonId: "surface-area",
    hint: "Each band turns into a frustum. Add more bands and their total closes in on the surface area." },
  { id: "sequence-plot", title: "Sequence Limits", level: "calc2", lessonId: "sequences", hidden: true,
    hint: "Shrink the band around the limit and watch N, the last term outside it, move right." },
  { id: "partial-sums", title: "Partial Sums", level: "calc2", lessonId: "series-basics",
    hint: "Pick a series and add terms one at a time. Does the running total level off or keep climbing?" },
  { id: "integral-test", title: "Integral Test", level: "calc2", lessonId: "integral-test",
    hint: "Rectangles for the terms over and under the curve trap the sum between two integrals." },
  { id: "taylor-builder", title: "Taylor Polynomials", level: "calc2", lessonId: "taylor-series",
    hint: "Raise the degree and drag the center. The green band is where the polynomial matches the function." },
  { id: "radius-convergence", title: "Radius of Convergence", level: "calc2", lessonId: "power-series", hidden: true,
    hint: "Slide x in and out of the interval and watch the partial sums settle, blow up, or creep along at an endpoint." },
];

export const VISIBLE_GRAPHS = GRAPHS.filter((g) => !g.hidden);
export const graphById = (id: string) => VISIBLE_GRAPHS.find((g) => g.id === id);
