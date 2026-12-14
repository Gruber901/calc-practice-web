// Page counts with GoatCounter (cookie-free, no personal data), on the same counter as the
// desktop app's download page. The app moves between screens with #/… addresses, so each
// screen the user opens is counted here as "<site path>#/<route>", e.g. /calc-practice-web/#/learn/ftc.
// Counts go straight to GoatCounter's /count endpoint as an image request: no third-party
// script runs on the page (it could read the sign-in token in localStorage), and the
// Content-Security-Policy in index.html only has to allow an image from that host.
// Only the deployed site counts: dev builds and localhost send nothing.
export const COUNT_ENDPOINT = "https://grubcalcpractice.goatcounter.com/count";

const enabled = () => import.meta.env.PROD && !["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname);

let firstView = true; // the referrer only belongs to the first page view

/** The /count address for one page view or event (exported for tests). */
export function countUrl(path: string, event: boolean, referrer = ""): string {
  const q = new URLSearchParams({ p: path });
  if (event) q.set("e", "true");
  if (referrer) q.set("r", referrer);
  q.set("rnd", Math.random().toString(36).slice(2)); // keeps caches from swallowing repeats
  return `${COUNT_ENDPOINT}?${q}`;
}

function send(path: string, event = false) {
  let referrer = "";
  if (!event && firstView) {
    firstView = false;
    // Only other sites: moving around this site isn't a referral.
    try {
      if (document.referrer && new URL(document.referrer).host !== window.location.host) referrer = document.referrer;
    } catch {
      // not a URL: leave it out
    }
  }
  new Image().src = countUrl(path, event, referrer);
}

/** Count one event (not a page view), e.g. "share/learn/ftc". */
export function countEvent(name: string) {
  if (enabled()) send(name, true);
}

/** Count one view of `route` (the router's path, e.g. "/learn/ftc"). */
export function countPage(route: string) {
  if (enabled()) send(`${window.location.pathname}#${route}`);
}
