// Whether the app tour is running (components/Tour.tsx draws it). While it runs, screens
// it walks through must not save anything as if the user had done it (Learn's last lesson).
import { useSyncExternalStore } from "react";

let active = false;
const listeners = new Set<() => void>();
const set = (v: boolean) => {
  active = v;
  listeners.forEach((l) => l());
};

export const tourActive = () => active;
export const startTour = () => set(true);
export const stopTour = () => set(false);

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};
export const useTourActive = () => useSyncExternalStore(subscribe, tourActive, tourActive);
