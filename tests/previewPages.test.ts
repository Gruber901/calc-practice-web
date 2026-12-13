import { describe as group, expect, it } from "vitest";
import { describe, graphPages, lessonPages, mathToText, pageHtml } from "../scripts/preview-pages";
import { store } from "../src/lib/content";
import { VISIBLE_GRAPHS } from "../src/graphs/registry";

group("link-preview pages", () => {
  const lessons = lessonPages();
  const graphs = graphPages();

  it("has one page per written lesson and per gallery graph", () => {
    const written = [...store().titles.keys()].filter((id) => store().lessonExists(id));
    expect(lessons.map((p) => p.route).sort()).toEqual(written.map((id) => `/learn/${id}`).sort());
    expect(graphs.map((p) => p.route).sort()).toEqual(VISIBLE_GRAPHS.map((g) => `/graphs/${g.id}`).sort());
  });

  it("gives every page a readable description with no leftover math", () => {
    for (const p of [...lessons, ...graphs]) {
      expect(p.description.length, p.path).toBeGreaterThan(40);
      expect(p.description.length, p.path).toBeLessThanOrEqual(260);
      expect(p.description, p.path).not.toMatch(/[$\\{}]/);
    }
  });

  it("turns simple math into text and refuses what it can't", () => {
    expect(mathToText("\\int x\\,e^x\\,dx")).toBe("∫ x eˣ dx");
    expect(mathToText("\\frac{1}{2^n + 1}")).toBe("1/(2ⁿ + 1)");
    expect(mathToText("\\sum_{n=1}^{\\infty} a_n")).toBeNull();
    // Stops at the first sentence whose math won't read as text, so what's kept reads in order.
    expect(describe("Series add numbers forever. Some still have a finite total, like $1 + \\frac{1}{2} + \\ldots$. The sum $\\sum_{n=1}^{\\infty} a_n$ is one. Later text."))
      .toBe("Series add numbers forever. Some still have a finite total, like 1 + 1/2 + ….");
    // Unconvertible math after a colon or "like" cuts the sentence there.
    expect(describe("Some integrals have no antiderivative: $\\int_0^1 e^{-x^2}\\,dx$. More text."))
      .toBe("Some integrals have no antiderivative.");
  });

  it("writes a page that previews the lesson and then opens it in the app", () => {
    const html = pageHtml({ path: "l/ftc/", route: "/learn/ftc", title: 'A "quoted" <title>', description: "D & E",
      image: "og-image.png", imageSize: [1200, 630], imageAlt: "alt" }, "https://example.org/site/");
    expect(html).toContain('location.replace("../../#/learn/ftc")');
    expect(html).toContain('<meta property="og:url" content="https://example.org/site/l/ftc/" />');
    expect(html).toContain('<meta property="og:image" content="https://example.org/site/og-image.png" />');
    expect(html).toContain('content="A &quot;quoted&quot; &lt;title&gt;"');
    expect(html).toContain('content="D &amp; E"');
  });
});
