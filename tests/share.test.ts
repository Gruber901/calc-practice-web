import { describe, expect, it } from "vitest";
import { flashcardsRoute, previewPage, shareUrl } from "../src/lib/share";
import { graphPages, lessonPages } from "../scripts/preview-pages";

describe("share links", () => {
  const site = { origin: "https://example.github.io", pathname: "/calc-practice-web/" };

  it("puts the route after the site's # (dev, or routes without a preview page)", () => {
    expect(shareUrl("/learn/ftc", site, false)).toBe("https://example.github.io/calc-practice-web/#/learn/ftc");
    expect(shareUrl("/flashcards?deck=trig", site, true)).toBe("https://example.github.io/calc-practice-web/#/flashcards?deck=trig");
    expect(shareUrl("/quiz", { ...site, pathname: "/calc-practice-web/index.html" }, true)).toBe("https://example.github.io/calc-practice-web/#/quiz");
  });

  it("links lessons and graphs to their preview pages in the built site", () => {
    expect(shareUrl("/learn/ftc", site, true)).toBe("https://example.github.io/calc-practice-web/l/ftc/");
    expect(shareUrl("/graphs/unit-circle", site, true)).toBe("https://example.github.io/calc-practice-web/g/unit-circle/");
    expect(previewPage("/learn/topic/d-power")).toBeNull();
    expect(previewPage("/graphs")).toBeNull();
  });

  it("has a built preview page for every lesson and graph a Share button can link", () => {
    const built = new Set([...lessonPages(), ...graphPages()].map((p) => p.path));
    for (const p of [...lessonPages(), ...graphPages()]) expect(built.has(previewPage(p.route)!), p.route).toBe(true);
  });

  it("builds flashcard routes with only the parts given", () => {
    expect(flashcardsRoute(null, null)).toBe("/flashcards");
    expect(flashcardsRoute("series", null)).toBe("/flashcards?deck=series");
    expect(flashcardsRoute(null, "d-power")).toBe("/flashcards?card=d-power");
    expect(flashcardsRoute("trig", "a b")).toBe("/flashcards?deck=trig&card=a+b");
  });
});
