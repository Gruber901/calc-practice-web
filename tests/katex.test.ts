import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { MATH_PATTERN, texError } from "../src/lib/math";

function jsonFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? jsonFiles(p) : p.endsWith(".json") ? [p] : [];
  });
}

// Every string field that is drawn as math: inline $...$ anywhere, and whole-string latex fields.
const TEX_KEYS = new Set(["latex", "name_latex", "distractors"]);

function collect(node: unknown, key: string, out: string[]) {
  if (typeof node === "string") {
    if (TEX_KEYS.has(key)) out.push(node);
    else for (const m of node.matchAll(MATH_PATTERN)) out.push(m[1]);
  } else if (Array.isArray(node)) node.forEach((n) => collect(n, key, out));
  else if (node && typeof node === "object" && !("kind" in node))     // figure specs are drawn as images
    for (const [k, v] of Object.entries(node)) if (k !== "figure") collect(v, k, out);
}

describe("every math string renders in KaTeX", () => {
  for (const file of jsonFiles("src/content")) {
    it(file, () => {
      const found: string[] = [];
      collect(JSON.parse(readFileSync(file, "utf8")), "", found);
      const bad = found.map((t) => [t, texError(t)]).filter(([, e]) => e);
      expect(bad).toEqual([]);
    });
  }
});
