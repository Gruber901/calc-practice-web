// Page counts with GoatCounter (cookie-free, no personal data), on the same counter as the
// desktop app's download page. The app moves between screens with #/… addresses, which
// GoatCounter's script can't see on its own, so each screen the user opens is counted
// here as "<site path>#/<route>", e.g. /calc-practice-web/#/learn/ftc.
// Only the deployed site counts: dev builds and localhost send nothing.
const ENDPOINT = "https://grubcalcpractice.goatcounter.com/count";
const SCRIPT = "https://gc.zgo.at/count.js";

interface GoatCounter {
  count?: (vars: { path: string; title?: string }) => void;
  no_onload?: boolean;
}
declare global {
  interface Window {
    goatcounter?: GoatCounter;
  }
}

const enabled = () => import.meta.env.PROD && !["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname);

let pending: string[] = []; // paths opened before the script finished loading
let loading = false;

function load() {
  if (loading) return;
  loading = true;
  window.goatcounter = { ...window.goatcounter, no_onload: true }; // we count each route ourselves
  const s = document.createElement("script");
  s.async = true;
  s.src = SCRIPT;
  s.dataset.goatcounter = ENDPOINT;
  s.onload = () => {
    const queued = pending;
    pending = [];
    queued.forEach(send);
  };
  document.head.appendChild(s);
}

function send(path: string) {
  window.goatcounter?.count?.({ path });
}

/** Count one view of `route` (the router's path, e.g. "/learn/ftc"). */
export function countPage(route: string) {
  if (!enabled()) return;
  const path = `${window.location.pathname}#${route}`;
  if (window.goatcounter?.count) send(path);
  else {
    pending.push(path);
    load();
  }
}
