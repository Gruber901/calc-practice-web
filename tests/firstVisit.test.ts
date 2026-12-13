import { describe, expect, it } from "vitest";
import { shouldOfferTour, type TourOfferState } from "../src/lib/firstVisit";

const base: TourOfferState = { level: "calc2", tourSeen: false, touring: false, choseLevelThisVisit: true, screensSeen: 1, path: "/" };

describe("shouldOfferTour", () => {
  it("offers on Home right after the level is picked", () => expect(shouldOfferTour(base)).toBe(true));
  it("waits until a level is picked", () => expect(shouldOfferTour({ ...base, level: null })).toBe(false));
  it("never on the page a link opened", () => expect(shouldOfferTour({ ...base, path: "/learn/ftc" })).toBe(false));
  it("once a second screen is opened", () => expect(shouldOfferTour({ ...base, path: "/learn/ftc", screensSeen: 2 })).toBe(true));
  it("not after the tour was seen or declined", () => expect(shouldOfferTour({ ...base, tourSeen: true })).toBe(false));
  it("not during the tour", () => expect(shouldOfferTour({ ...base, touring: true })).toBe(false));
  it("not to returning users who chose a level before", () => expect(shouldOfferTour({ ...base, choseLevelThisVisit: false })).toBe(false));
});
