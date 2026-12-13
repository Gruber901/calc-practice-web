// Share links: a full address for a route (the app uses #/… routes), and sharing it through
// the phone's share sheet where there is one, else by copying it to the clipboard.
import { countEvent } from "./analytics";

/** The link-preview page for a lesson or graph route ("l/ftc/", "g/unit-circle/"), else null.
 *  The build writes one for every lesson and gallery graph (scripts/preview-pages.ts). */
export function previewPage(route: string): string | null {
  const m = route.match(/^\/(learn|graphs)\/([\w-]+)$/);
  return m ? `${m[1] === "learn" ? "l" : "g"}/${m[2]}/` : null;
}

/** The full address that opens `route` (e.g. "/learn/ftc") on this site. Lessons and graphs
 *  get their preview page, so the link shows their own title in chat apps (the built site
 *  only: the dev server has no such pages). */
export function shareUrl(route: string, loc: { origin: string; pathname: string } = window.location,
  pages: boolean = import.meta.env.PROD): string {
  const dir = loc.pathname.replace(/[^/]*$/, ""); // "/calc-practice-web/" even from …/index.html
  const page = pages ? previewPage(route) : null;
  return page ? `${loc.origin}${dir}${page}` : `${loc.origin}${dir}#${route}`;
}

/** Flashcards address for a deck and (optionally) a card dealt first. */
export function flashcardsRoute(deck: string | null, cardId: string | null): string {
  const q = new URLSearchParams();
  if (deck) q.set("deck", deck);
  if (cardId) q.set("card", cardId);
  const s = q.toString();
  return s ? `/flashcards?${s}` : "/flashcards";
}

export type ShareResult = "shared" | "copied" | "cancelled" | "failed";

/** Share `route` with the share sheet (phones, some desktops) or copy it. */
export async function shareRoute(route: string, title: string, text?: string): Promise<ShareResult> {
  const url = shareUrl(route);
  const data = { title, text, url };
  // The share sheet only on touch devices: on desktop, copying the link is what people expect.
  const touch = window.matchMedia?.("(pointer: coarse)").matches;
  if (touch && navigator.share && (!navigator.canShare || navigator.canShare(data))) {
    try {
      await navigator.share(data);
      countEvent(`share${route.split("?")[0]}`);
      return "shared";
    } catch (e) {
      if ((e as Error).name === "AbortError") return "cancelled";
      // fall through to copying
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    countEvent(`share${route.split("?")[0]}`);
    return "copied";
  } catch {
    return "failed";
  }
}
