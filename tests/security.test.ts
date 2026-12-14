import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { addCsp, cspFor, inlineScripts } from "../scripts/csp";
import { COUNT_ENDPOINT, countUrl } from "../src/lib/analytics";
import { clean, isCard } from "../src/lib/userData";

const directive = (policy: string, name: string) => policy.split("; ").find((d) => d.startsWith(name + " ")) ?? "";

describe("Content-Security-Policy", () => {
  const html = `<html><head><meta charset="UTF-8" />
<script>location.replace("x");</script>
<script type="module" crossorigin src="./assets/index.js"></script></head></html>`;

  it("hashes each inline script and nothing with a src", () => {
    expect(inlineScripts(html)).toEqual([`location.replace("x");`]);
    const hash = createHash("sha256").update(`location.replace("x");`).digest("base64");
    expect(directive(cspFor(inlineScripts(html)), "script-src")).toContain(`'sha256-${hash}'`);
  });

  it("never allows inline scripts or other sites' scripts", () => {
    const script = directive(cspFor(["a"], "https://abc.supabase.co"), "script-src");
    expect(script).not.toContain("'unsafe-inline'");
    expect(script).not.toMatch(/https?:|\*/);
  });

  it("lets the app reach the Supabase project and the feedback forms only", () => {
    const connect = directive(cspFor([], "https://abc.supabase.co/"), "connect-src");
    expect(connect).toBe("connect-src 'self' https://docs.google.com https://abc.supabase.co wss://abc.supabase.co");
    expect(directive(cspFor([]), "connect-src")).toBe("connect-src 'self' https://docs.google.com");
  });

  it("goes before the first script", () => {
    const out = addCsp(html);
    expect(out.indexOf("Content-Security-Policy")).toBeGreaterThan(-1);
    expect(out.indexOf("Content-Security-Policy")).toBeLessThan(out.indexOf("<script"));
  });
});

describe("analytics", () => {
  it("counts with a plain request to GoatCounter, whose host the policy allows as an image", () => {
    const u = new URL(countUrl("/calc-practice-web/#/learn/ftc", false, "https://example.com/"));
    expect(u.origin + u.pathname).toBe(COUNT_ENDPOINT);
    expect(u.searchParams.get("p")).toBe("/calc-practice-web/#/learn/ftc");
    expect(u.searchParams.get("r")).toBe("https://example.com/");
    expect(u.searchParams.has("e")).toBe(false);
    expect(new URL(countUrl("share/learn/ftc", true)).searchParams.get("e")).toBe("true");
    expect(directive(cspFor([]), "img-src")).toContain(new URL(COUNT_ENDPOINT).origin);
  });
});

describe("saved data is checked", () => {
  it("drops malformed cards, quiz entries and progress ids", () => {
    const good = { id: "user-1", name: "Front", formula: "x", latex: "x", level: "calc1", user: true };
    const d = clean({
      userCards: [good, { id: 5, name: "x" }, { id: "user-2", name: "y", latex: { evil: true } }, null] as never,
      quizHistory: [
        { date: "2026-01-01T00:00:00Z", level: "calc1", units: ["u", 3], results: [{ question_id: "q1", topic_ids: ["t"], unit: "u", correct: true }, "junk"] },
        { date: 7, results: [] },
        "junk",
      ] as never,
      customDeck: "not a list" as never,
      lastLesson: { x: 1 } as never,
      progress: { quiz: ["a", 1], cards: "nope", lessonQs: ["l#1"], seeded: true } as never,
    });
    expect(d.userCards).toEqual([good]);
    expect(d.quizHistory).toHaveLength(1);
    expect(d.quizHistory[0].units).toEqual(["u"]);
    expect(d.quizHistory[0].results).toHaveLength(1);
    expect(d.customDeck).toBeNull();
    expect(d.lastLesson).toBeNull();
    expect(d.progress).toEqual({ quiz: ["a"], cards: [], lessonQs: ["l#1"], seeded: true });
    expect(isCard({ id: "user-3", name: "n", latex: ["a", "b"] })).toBe(true);
  });
});
