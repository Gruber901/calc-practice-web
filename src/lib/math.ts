// Turns "text with $math$" into HTML with KaTeX.
import katex from "katex";

export const MATH_PATTERN = /\$(.+?)\$/gs;

// mathtext accepts a few things KaTeX spells differently.
export function toKatex(tex: string): string {
  return tex.replace(/\\mathdefault\{/g, "\\mathrm{");
}

const cache = new Map<string, string>();

export function renderTex(tex: string, display = false): string {
  const key = (display ? "D" : "I") + tex;
  let html = cache.get(key);
  if (html === undefined) {
    try {
      html = katex.renderToString(toKatex(tex), { displayMode: display, throwOnError: true, strict: "ignore" });
    } catch {
      html = `<code>${escapeHtml(tex)}</code>`;
    }
    cache.set(key, html);
  }
  return html;
}

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** "text with $math$" -> HTML; newlines become <br>. */
export function richHtml(text: string): string {
  const plain = (s: string) => escapeHtml(s).replace(/\n/g, "<br>");
  let out = "";
  let pos = 0;
  for (const m of text.matchAll(MATH_PATTERN)) {
    out += plain(text.slice(pos, m.index));
    out += renderTex(m[1]);
    pos = m.index! + m[0].length;
  }
  return out + plain(text.slice(pos));
}

/** Throws if KaTeX can't draw `tex` (used by tests and the card editor). */
export function texError(tex: string): string | null {
  try {
    katex.renderToString(toKatex(tex), { throwOnError: true, strict: "ignore" });
    return null;
  } catch (e) {
    return (e as Error).message.replace(/^KaTeX parse error:\s*/, "");
  }
}

/** Lets a line break between the words of its `\mathrm{…}` text (KaTeX can't break inside a group).
 *  It renders exactly the same otherwise. */
export function breakableText(tex: string): string {
  return tex.replace(/\\mathrm\{([^{}]*)\}/g, (whole, text: string) =>
    text.includes("\\ ") ? text.split("\\ ").map((w) => `\\mathrm{${w}}`).join("\\ \\allowbreak") : whole);
}
