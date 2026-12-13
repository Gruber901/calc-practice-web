import { describe, expect, it } from "vitest";
import { flashcardsRoute, shareUrl } from "../src/lib/share";

describe("share links", () => {
  const site = { origin: "https://example.github.io", pathname: "/calc-practice-web/" };

  it("puts the route after the site's #", () => {
    expect(shareUrl("/learn/ftc", site)).toBe("https://example.github.io/calc-practice-web/#/learn/ftc");
  });

  it("builds flashcard routes with only the parts given", () => {
    expect(flashcardsRoute(null, null)).toBe("/flashcards");
    expect(flashcardsRoute("series", null)).toBe("/flashcards?deck=series");
    expect(flashcardsRoute(null, "d-power")).toBe("/flashcards?card=d-power");
    expect(flashcardsRoute("trig", "a b")).toBe("/flashcards?deck=trig&card=a+b");
  });
});
