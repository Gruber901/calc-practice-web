// WCAG contrast of the theme's text colors on their backgrounds, for the normal tokens and the
// dark-pages set ([data-paper="dark"] over :root). AA for normal text is 4.5:1.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const css = readFileSync("src/styles/theme.css", "utf8");

function tokens(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`no ${selector} block`);
  const body = css.slice(start, css.indexOf("}", start));
  return Object.fromEntries([...body.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})/g)].map((m) => [m[1], m[2]]));
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function ratio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const APP: [string, string][] = [
  ["text", "bg"], ["text-muted", "bg"], ["text-muted", "surface"], ["text-nav", "nav-bg"], ["out-of-level", "bg"],
  ["accent", "bg"], ["on-accent", "accent"],
];
// Everything drawn on paper pages and cards, so it is checked for both page colors.
const PAPER: [string, string][] = [
  ["paper-text", "paper"], ["paper-text", "paper-box"], ["paper-muted", "paper"], ["paper-muted", "paper-box"],
  ["paper-link", "paper"], ["paper-link", "paper-box"], ["card-ink", "card"], ["paper-text", "paper-choice"],
  ["paper-text", "right-bg"], ["paper-text", "wrong-bg"], ["paper-text", "reveal-bg"],
  ["right-ink", "right-bg"], ["wrong-ink", "wrong-bg"],
];

const light = tokens(":root");
const dark = { ...light, ...tokens('[data-paper="dark"]') };

describe.each([["light pages", light, [...APP, ...PAPER]], ["dark pages", dark, PAPER]] as const)("%s", (_, t, pairs) => {
  it.each(pairs.map(([f, b]) => [f, b]))("--%s on --%s is at least 4.5:1", (fg, bg) => {
    expect(t[fg], `--${fg}`).toBeDefined();
    expect(t[bg], `--${bg}`).toBeDefined();
    expect(ratio(t[fg], t[bg])).toBeGreaterThanOrEqual(4.5);
  });
});

it("dark pages change every paper token", () => {
  for (const k of ["paper", "paper-box", "paper-text", "paper-muted", "paper-link", "card", "card-ink", "right-bg", "wrong-bg", "reveal-bg"])
    expect(dark[k], k).not.toBe(light[k]);
});
