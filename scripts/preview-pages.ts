// Link-preview pages: one small HTML page per lesson (l/<id>/) and graph (g/<id>/), written
// into the build. Link previews (Discord, iMessage, Slack…) ignore everything after "#", so
// a shared #/learn/ftc link would show the site's generic card; these pages carry the
// lesson's own title, description and picture, then send the visitor on to the app.
// Share buttons link here (lib/share.ts). Built by the Vite plugin at the bottom.
import fs from "node:fs";
import path from "node:path";
import type { Plugin } from "vite";
import { VISIBLE_GRAPHS } from "../src/graphs/registry";

export const SITE_URL = "https://gruber901.github.io/calc-practice-web/";
const ROOT = path.resolve(import.meta.dirname, "..");

export interface PreviewPage {
  path: string; // folder under the site, e.g. "l/ftc/"
  route: string; // app route, e.g. "/learn/ftc"
  title: string;
  description: string;
  image: string; // file under the site, e.g. "og-image.png"
  imageSize: [number, number];
  imageAlt: string;
}

// --- $math$ → plain text, for descriptions ---

const SYMBOLS: Record<string, string> = {
  int: "∫", sum: "Σ", infty: "∞", ldots: "…", cdots: "…", dots: "…", cdot: "·", times: "×",
  to: "→", le: "≤", leq: "≤", ge: "≥", geq: "≥", ne: "≠", neq: "≠", approx: "≈", pm: "±",
  pi: "π", theta: "θ", alpha: "α", beta: "β", Delta: "Δ", delta: "δ", varepsilon: "ε", epsilon: "ε",
};
const NAMES = ["sin", "cos", "tan", "sec", "csc", "cot", "ln", "log", "lim", "arcsin", "arctan"];
const SUP: Record<string, string> = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", n: "ⁿ", x: "ˣ", "-": "⁻", k: "ᵏ" };
const SUB: Record<string, string> = { "0": "₀", "1": "₁", "2": "₂", "3": "₃", n: "ₙ", k: "ₖ", i: "ᵢ" };

/** Plain text for one $…$ piece, or null when it doesn't convert cleanly. */
export function mathToText(tex: string): string | null {
  let s = tex.replace(/\\left|\\right/g, "").replace(/\\[,;!]|\\ /g, " ");
  const wrap = (x: string) => (/[\s+\-]/.test(x.trim()) ? `(${x.trim()})` : x.trim());
  for (let i = 0; i < 3; i++) s = s.replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, (_, a, b) => `${wrap(a)}/${wrap(b)}`);
  s = s.replace(/\\sqrt\{([^{}]*)\}/g, (_, a) => `√${wrap(a)}`);
  s = s.replace(/\\(mathrm|text)\{([^{}]*)\}/g, "$2");
  s = s.replace(/\\([A-Za-z]+)/g, (m, name) => SYMBOLS[name] ?? (NAMES.includes(name) ? name : m));
  s = s.replace(/\^\{?([0-9nxk-])\}?(?![0-9A-Za-z{])/g, (m, c) => SUP[c] ?? m);
  s = s.replace(/_\{?([0-9nki])\}?(?![0-9A-Za-z{])/g, (m, c) => SUB[c] ?? m);
  s = s.replace(/\s+/g, " ").trim();
  return /[\\{}^_]/.test(s) ? null : s;
}

/** A lesson's opening text as a plain description: its first whole sentences, up to about 200 characters. */
export function describe(text: string, max = 200): string {
  // A sentence may end in math with no full stop ("…like $1 - \frac12 + \ldots$ Others…"): a
  // capital after the closing $ starts the next one (\u0000 marks the break).
  const marked = text.replace(/\s+/g, " ").replace(/\$ (?=[A-Z])/g, "$\u0000 ");
  const sentences = (marked.match(/[^.!?…\u0000]+(?:[.!?…\u0000]+|$)/g) ?? []).map((s) => s.replace(/\u0000/g, "").trim());
  let out = "";
  for (const raw of sentences) {
    // Math that doesn't read well as text ends the description, so what's kept reads in order.
    const { text: plain, last } = convertSentence(raw);
    if (!plain) break;
    if (out && (out + " " + plain).length > max) break; // whole sentences only
    out = out ? `${out} ${plain}` : plain;
    if (last || out.length >= 120) break;
  }
  if (out.length > max) out = out.slice(0, out.lastIndexOf(" ", max - 1)) + "…";
  return out;
}

/** The sentence as text; `last` when it had to stop early. Math that won't convert drops the
 *  sentence, unless it only follows a colon, "like" or "such as" (a list of examples): then
 *  the sentence ends just before it. */
function convertSentence(s: string): { text: string | null; last: boolean } {
  let out = "";
  let pos = 0;
  for (const m of s.matchAll(/\$([^$]+)\$/g)) {
    const t = mathToText(m[1]);
    if (t === null) {
      const before = (out + s.slice(pos, m.index)).match(/^(.*\S)\s*(?::|,?\s+(?:like|such as))\s*$/);
      return { text: before ? `${before[1]}.` : null, last: true };
    }
    out += s.slice(pos, m.index) + t;
    pos = m.index! + m[0].length;
  }
  out += s.slice(pos);
  return { text: out.includes("$") ? null : out, last: false };
}

// --- the pages ---

interface OutlineNode { title: string; lesson?: string; children?: OutlineNode[] }
const leaves = (nodes: OutlineNode[]): OutlineNode[] => nodes.flatMap((n) => (n.children ? leaves(n.children) : [n]));

/** One page per written lesson in the outline. */
export function lessonPages(root = ROOT): PreviewPage[] {
  const dir = path.join(root, "src/content/lessons");
  const outline: OutlineNode[] = JSON.parse(fs.readFileSync(path.join(dir, "outline.json"), "utf8"));
  return leaves(outline)
    .filter((l) => l.lesson && fs.existsSync(path.join(dir, `${l.lesson}.json`)))
    .map((l) => {
      const blocks: { type: string; text?: string }[] = JSON.parse(fs.readFileSync(path.join(dir, `${l.lesson}.json`), "utf8")).blocks;
      const intro = blocks.filter((b) => b.type === "text").map((b) => b.text ?? "").join(" ");
      return {
        path: `l/${l.lesson}/`, route: `/learn/${l.lesson}`, title: l.title,
        description: describe(intro) || `A calculus lesson with worked examples and practice questions.`,
        image: "og-image.png", imageSize: [1200, 630], imageAlt: "Calculus Practice",
      };
    });
}

/** Width and height from a PNG's header. */
function pngSize(file: string): [number, number] {
  const b = fs.readFileSync(file);
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
}

/** One page per graph in the gallery, with its thumbnail as the picture. */
export function graphPages(root = ROOT): PreviewPage[] {
  return VISIBLE_GRAPHS.map((g) => {
    const thumb = path.join(root, "public/thumbnails", `${g.id}.png`);
    const has = fs.existsSync(thumb);
    return {
      path: `g/${g.id}/`, route: `/graphs/${g.id}`, title: g.title,
      description: `Interactive graph. ${g.hint}`,
      image: has ? `thumbnails/${g.id}.png` : "og-image.png",
      imageSize: has ? pngSize(thumb) : [1200, 630],
      imageAlt: `${g.title} graph`,
    };
  });
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** The page: preview tags, then straight on to the app (preview crawlers don't run scripts). */
export function pageHtml(p: PreviewPage, site = SITE_URL): string {
  const url = site + p.path;
  const image = site + p.image;
  const up = "../".repeat(p.path.split("/").filter(Boolean).length);
  const app = `${up}#${p.route}`;
  const title = `${p.title} · Calculus Practice`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${esc(title)}</title>
<script>location.replace(${JSON.stringify(app)});</script>
<meta name="description" content="${esc(p.description)}" />
<link rel="canonical" href="${esc(url)}" />
<link rel="icon" type="image/png" href="${up}icon.png" />
<meta name="theme-color" content="#1c1c1c" />
<meta property="og:type" content="website" />
<meta property="og:site_name" content="Calculus Practice" />
<meta property="og:title" content="${esc(p.title)}" />
<meta property="og:description" content="${esc(p.description)}" />
<meta property="og:url" content="${esc(url)}" />
<meta property="og:image" content="${esc(image)}" />
<meta property="og:image:width" content="${p.imageSize[0]}" />
<meta property="og:image:height" content="${p.imageSize[1]}" />
<meta property="og:image:alt" content="${esc(p.imageAlt)}" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${esc(p.title)}" />
<meta name="twitter:description" content="${esc(p.description)}" />
<meta name="twitter:image" content="${esc(image)}" />
<style>body{background:#1c1c1c;color:#f3f3f3;font-family:system-ui,sans-serif;padding:40px;line-height:1.5}a{color:#6aabff}</style>
</head>
<body>
<h1>${esc(p.title)}</h1>
<p>${esc(p.description)}</p>
<p><a href="${esc(app)}">Open in Calculus Practice</a></p>
</body>
</html>
`;
}

/** Vite plugin: adds every page to the build (before the service worker lists its files). */
export function previewPages(): Plugin {
  return {
    name: "preview-pages",
    apply: "build",
    generateBundle() {
      for (const p of [...lessonPages(), ...graphPages()])
        this.emitFile({ type: "asset", fileName: `${p.path}index.html`, source: pageHtml(p) });
    },
  };
}
