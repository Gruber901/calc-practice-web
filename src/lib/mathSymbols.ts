// Math symbols the card editor can insert (port of app/math_symbols.py).
export interface MathSymbol {
  text: string; // button label; inserted as-is into plain fields
  tex: string; // inserted into a math answer
  name: string; // tooltip
  template?: boolean; // math-only (fraction, power, …): no plain-text form
  back?: number; // cursor steps back after inserting `tex`
}

const s = (text: string, tex: string, name: string): MathSymbol => ({ text, tex, name });
const t = (text: string, tex: string, name: string, back: number): MathSymbol => ({ text, tex, name, template: true, back });

export const GROUPS: [string, MathSymbol[]][] = [
  ["Templates", [
    t("x²", "^{}", "Power: x^{2}", 1),
    t("xₙ", "_{}", "Subscript: x_{n}", 1),
    t("a⁄b", "\\frac{}{}", "Fraction: \\frac{a}{b}", 3),
    t("√x", "\\sqrt{}", "Square root: \\sqrt{x}", 1),
    t("ⁿ√x", "\\sqrt[]{}", "nth root: \\sqrt[n]{x}", 3),
    t("∫ₐᵇ", "\\int_{}^{}", "Definite integral: \\int_{a}^{b}", 4),
    t("lim", "\\lim_{x \\to }", "Limit: \\lim_{x \\to a}", 1),
    t("( )", "\\left(  \\right)", "Brackets that grow to fit", 8),
  ]],
  ["Greek", [
    s("π", "\\pi", "pi"), s("θ", "\\theta", "theta"), s("α", "\\alpha", "alpha"),
    s("β", "\\beta", "beta"), s("γ", "\\gamma", "gamma"), s("δ", "\\delta", "delta"),
    s("Δ", "\\Delta", "Delta (change in)"), s("ε", "\\varepsilon", "epsilon"),
    s("λ", "\\lambda", "lambda"), s("μ", "\\mu", "mu"), s("σ", "\\sigma", "sigma"),
    s("Σ", "\\Sigma", "Sigma"), s("φ", "\\phi", "phi"), s("ω", "\\omega", "omega"),
  ]],
  ["Operators", [
    s("±", "\\pm", "plus or minus"), s("×", "\\times", "times"), s("÷", "\\div", "divided by"),
    s("·", "\\cdot", "dot (times)"), s("≤", "\\leq", "less than or equal"),
    s("≥", "\\geq", "greater than or equal"), s("≠", "\\neq", "not equal"),
    s("≈", "\\approx", "approximately"), s("→", "\\to", "approaches / goes to"),
    s("⇒", "\\Rightarrow", "implies"), s("°", "^{\\circ}", "degrees"),
  ]],
  ["Calculus", [
    s("∞", "\\infty", "infinity"), s("∫", "\\int", "integral"), s("∑", "\\sum", "sum"),
    s("∂", "\\partial", "partial derivative"), s("′", "'", "prime: f′(x)"),
    { text: "√", tex: "\\sqrt{}", name: "square root", back: 1 }, s("ℝ", "\\mathbb{R}", "real numbers"),
    s("∈", "\\in", "is in"),
  ]],
];

export const ALL = GROUPS.flatMap(([, g]) => g);
const QUICK_TEXTS = ["x²", "a⁄b", "√x", "∫ₐᵇ", "π", "θ", "Δ", "∞", "±", "≤", "≥", "≠", "→"];
export const QUICK = QUICK_TEXTS.map((q) => ALL.find((s) => s.text === q)!);

// Plain characters → TeX, for drawing a typed Front in the math font.
export const UNICODE_TEX: Record<string, string> = Object.fromEntries(
  ALL.filter((s) => !s.template && s.text !== "√").map((s) => [s.text, s.tex]),
);
UNICODE_TEX["²"] = "^{2}";
UNICODE_TEX["³"] = "^{3}";

/** `tex`, plus a space after a command that ends in a letter ("\pi x", not "\pix"). */
export function texInsert(symbol: MathSymbol): string {
  return symbol.tex.startsWith("\\") && /[a-zA-Z]$/.test(symbol.tex) ? symbol.tex + " " : symbol.tex;
}
