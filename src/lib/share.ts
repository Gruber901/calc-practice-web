// Share links: a full address for a route (the app uses #/… routes), and sharing it through
// the phone's share sheet where there is one, else by copying it to the clipboard.
import { countEvent } from "./analytics";

/** The full address that opens `route` (e.g. "/learn/ftc") on this site. */
export function shareUrl(route: string, loc: { origin: string; pathname: string } = window.location): string {
  return `${loc.origin}${loc.pathname}#${route}`;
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
