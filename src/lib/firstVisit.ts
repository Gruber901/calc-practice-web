// When to offer the app tour: once, to someone who picked their level during this visit, and
// never on top of the page they arrived on from a link: only on Home, or once they've opened a
// second screen.
export interface TourOfferState {
  level: string | null;
  tourSeen: boolean;
  touring: boolean;
  choseLevelThisVisit: boolean; // the level banner (or Home's buttons) was answered in this visit
  screensSeen: number; // distinct screens opened in this visit, the landing page included
  path: string;
}

export function shouldOfferTour(s: TourOfferState): boolean {
  if (s.level === null || s.tourSeen || s.touring || !s.choseLevelThisVisit) return false;
  return s.path === "/" || s.screensSeen >= 2;
}
