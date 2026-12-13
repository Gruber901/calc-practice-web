// "Install app": Chrome, Edge and Android fire beforeinstallprompt when the site can be installed;
// we keep that event so our own button can show the browser's install dialog later. iPhone and
// iPad never fire it, so there the button explains Share → Add to Home Screen instead.
// Imported from main.tsx so the listener is in place before the event fires.
import { useSyncExternalStore } from "react";
import { countEvent } from "./analytics";

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let deferred: BeforeInstallPromptEvent | null = null;
let installed = false;
let version = 0; // bumped on every change, for useSyncExternalStore
const listeners = new Set<() => void>();
const changed = () => {
  version++;
  listeners.forEach((f) => f());
};

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault(); // no mini-infobar on Android: our button offers it instead
  deferred = e as BeforeInstallPromptEvent;
  changed();
});
window.addEventListener("appinstalled", () => {
  deferred = null;
  installed = true;
  countEvent("install");
  changed();
});

/** Already running as the installed app (opened from the home screen or app list). */
const standalone = () =>
  window.matchMedia?.("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
const isIOS = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

export type InstallMode = "prompt" | "ios" | null;

/** How this browser can install the app: its own dialog, iOS instructions, or not at all. */
export function installMode(): InstallMode {
  if (installed || standalone()) return null;
  if (deferred) return "prompt";
  return isIOS() ? "ios" : null;
}

/** Show the browser's install dialog (only when installMode() is "prompt"). */
export async function install() {
  const d = deferred;
  if (!d) return;
  await d.prompt();
  await d.userChoice; // the event can only be used once, whatever the answer
  deferred = null;
  changed();
}

export function useInstallMode(): InstallMode {
  useSyncExternalStore(
    (f) => {
      listeners.add(f);
      return () => listeners.delete(f);
    },
    () => version,
  );
  return installMode();
}
