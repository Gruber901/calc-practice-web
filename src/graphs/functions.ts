// The functions several graphs share (port of app/widgets/functions.py).
// f, F = function and antiderivative; d1, d2, d4 = derivatives; *_latex use @ for the variable.
export interface Fn {
  f: (x: number) => number;
  F: (x: number) => number;
  d1: (x: number) => number;
  d2: (x: number) => number;
  d4: (x: number) => number;
  f_latex: string;
  d1_latex: string;
  F_latex: string;
  rational: boolean;
  ylim: [number, number];
}

export const FUNCTIONS: Record<string, Fn> = {
  "y = x": {
    f: (x) => x, F: (x) => x ** 2 / 2, d1: () => 1, d2: () => 0, d4: () => 0,
    f_latex: "x", d1_latex: "1", F_latex: String.raw`\frac{@^2}{2}`, rational: true, ylim: [-0.4, 7.0],
  },
  "y = x²": {
    f: (x) => x ** 2, F: (x) => x ** 3 / 3, d1: (x) => 2 * x, d2: () => 2, d4: () => 0,
    f_latex: "x^2", d1_latex: "2x", F_latex: String.raw`\frac{@^3}{3}`, rational: true, ylim: [-2, 45],
  },
  "y = √x": {
    f: Math.sqrt, F: (x) => (2 / 3) * x ** 1.5, d1: (x) => 0.5 * x ** -0.5, d2: (x) => -0.25 * x ** -1.5,
    d4: (x) => -(15 / 16) * x ** -3.5,
    f_latex: String.raw`\sqrt{x}`, d1_latex: String.raw`\frac{1}{2\sqrt{x}}`, F_latex: String.raw`\frac{2}{3}\cdot @^{3/2}`, rational: false, ylim: [-0.2, 2.8],
  },
  "y = sin(x)": {
    f: Math.sin, F: (x) => -Math.cos(x), d1: Math.cos, d2: (x) => -Math.sin(x), d4: Math.sin,
    f_latex: String.raw`\sin(x)`, d1_latex: String.raw`\cos(x)`, F_latex: String.raw`-\cos(@)`, rational: false, ylim: [-1.2, 1.2],
  },
  "y = x·sin(x)/2 + 3": {
    f: (x) => (x * Math.sin(x)) / 2 + 3,
    F: (x) => (Math.sin(x) - x * Math.cos(x)) / 2 + 3 * x,
    d1: (x) => (Math.sin(x) + x * Math.cos(x)) / 2,
    d2: (x) => Math.cos(x) - (x * Math.sin(x)) / 2,
    d4: (x) => -2 * Math.cos(x) + (x * Math.sin(x)) / 2,
    f_latex: String.raw`\frac{x\sin(x)}{2} + 3`, d1_latex: String.raw`\frac{\sin(x) + x\cos(x)}{2}`,
    F_latex: String.raw`\frac{\sin(@) - @\cos(@)}{2} + 3@`, rational: false, ylim: [0, 5],
  },
};
export const FUNCTION_NAMES = Object.keys(FUNCTIONS);
