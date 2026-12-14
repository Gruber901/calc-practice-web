// Content-Security-Policy for the built site. GitHub Pages can't send headers, so it goes in
// a <meta> tag at the top of index.html. It limits what an injection bug (or a bad package)
// could do: scripts only from this site (plus a hash for each inline script in index.html),
// and network requests only to this site, the Supabase project and the feedback forms.
// Build only: the dev server needs inline scripts and a websocket for hot reload.
import { createHash } from "node:crypto";
import type { Plugin } from "vite";

export const GOATCOUNTER = "https://grubcalcpractice.goatcounter.com"; // lib/analytics.ts
export const FORMS = "https://docs.google.com"; // lib/feedback.ts posts the feedback forms here

const sha256 = (s: string) => `'sha256-${createHash("sha256").update(s, "utf8").digest("base64")}'`;

/** The inline <script> bodies of an HTML page (those without a src). */
export function inlineScripts(html: string): string[] {
  return [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]).filter((s) => s.trim());
}

/** The policy for a page whose inline scripts are `scripts`, with the Supabase project at `supabaseUrl`. */
export function cspFor(scripts: string[], supabaseUrl?: string): string {
  let supabase = "";
  if (supabaseUrl) {
    const u = new URL(supabaseUrl);
    supabase = ` ${u.origin} wss://${u.host}`;
  }
  return [
    "default-src 'self'",
    // 'unsafe-eval': the Compute Engine's expr.compile() (lib/check.ts, typed answers) builds its
    // function with new Function; without it every typed answer is graded wrong. Injected
    // <script> tags, inline handlers and scripts from other sites stay blocked.
    `script-src 'self' 'unsafe-eval' ${scripts.map(sha256).join(" ")}`.trim(),
    // KaTeX, Plotly, MathLive and React style attributes all set inline styles.
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${GOATCOUNTER}`,
    "font-src 'self' data:",
    `connect-src 'self' ${FORMS}${supabase}`,
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
}

/** Puts the policy right after <meta charset>, before any script it has to cover. */
export function addCsp(html: string, supabaseUrl?: string): string {
  const meta = `<meta http-equiv="Content-Security-Policy" content="${cspFor(inlineScripts(html), supabaseUrl)}" />`;
  return html.replace(/(<meta charset[^>]*>)/i, `$1\n    ${meta}`);
}

export function csp(): Plugin {
  let supabaseUrl: string | undefined;
  return {
    name: "csp",
    apply: "build",
    configResolved(config) {
      supabaseUrl = config.env.VITE_SUPABASE_URL || undefined;
    },
    transformIndexHtml: {
      order: "post",
      handler: (html) => addCsp(html, supabaseUrl),
    },
  };
}
