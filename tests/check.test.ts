import { describe, expect, it } from "vitest";
import { answerPart, equivalent } from "../src/lib/check";

describe("equivalent", () => {
  it("accepts equivalent forms", () => {
    expect(equivalent("2\\sin x\\cos x", "\\sin(2x)")).toBe("right");
    expect(equivalent("x\\cdot x", "x^2")).toBe("right");
    expect(equivalent("\\frac{1}{2\\sqrt{x}}", "\\frac12 x^{-\\frac12}", { domain: [0.1, 4] })).toBe("right");
    expect(equivalent("\\sec^2 x", "1+\\tan^2(x)")).toBe("right");
    expect(equivalent("e^{2x}\\cdot 2", "2\\exp(2x)")).toBe("right");
    expect(equivalent("3x^2\\exp(x^3)", "3x^{2}e^{x^{3}}")).toBe("right");
  });

  it("reads only the part after an equals sign", () => {
    expect(answerPart("f'(x)=3x^2")).toBe("3x^2");
    expect(equivalent("f'(x)=3x^2", "3x^2")).toBe("right");
    expect(equivalent("\\frac{dy}{dx}=\\cos x", "\\cos x")).toBe("right");
  });

  it("checks the domain: ln|x| is defined where ln x isn't", () => {
    expect(equivalent("\\ln|x|", "\\ln|x|", { constant: true })).toBe("right");
    expect(equivalent("\\ln x", "\\ln|x|", { constant: true })).toBe("wrong");
    expect(equivalent("\\ln x", "\\ln x", { constant: true, domain: [0.1, 5] })).toBe("right");
  });

  it("allows any constant on an antiderivative", () => {
    expect(equivalent("\\frac{x^3}{3}+C", "\\frac13x^3", { constant: true })).toBe("right");
    expect(equivalent("\\frac{x^3}{3}+5", "\\frac13x^3", { constant: true })).toBe("right");
    expect(equivalent("\\frac{x^3}{3}", "\\frac13x^3+C", { constant: true })).toBe("right");
    expect(equivalent("-\\cos^2x", "\\sin^2 x", { constant: true })).toBe("right"); // differ by 1
    expect(equivalent("x^3", "\\frac13x^3", { constant: true })).toBe("wrong");
  });

  it("doesn't allow a constant on a derivative", () => {
    expect(equivalent("3x^2+C", "3x^2")).toBe("wrong");
    expect(equivalent("3x^2+1", "3x^2")).toBe("wrong");
  });

  it("rejects wrong answers", () => {
    expect(equivalent("\\cos x", "-\\sin x")).toBe("wrong");
    expect(equivalent("2x", "x^2")).toBe("wrong");
    expect(equivalent("\\sin(2x)", "2\\cos(2x)")).toBe("wrong");
    expect(equivalent("x^2+10^{-3}", "x^2")).toBe("wrong");
  });

  it("compares numbers", () => {
    expect(equivalent("\\frac{14}{3}", "4+\\frac23", { vars: [] })).toBe("right");
    expect(equivalent("4.6666667", "\\frac{14}{3}", { vars: [] })).toBe("right"); // within the tolerance
    expect(equivalent("4.67", "\\frac{14}{3}", { vars: [] })).toBe("wrong");
    expect(equivalent("\\frac{7}{3}", "\\frac{14}{3}", { vars: [] })).toBe("wrong");
  });

  it("says when it can't read the answer", () => {
    expect(equivalent("", "x")).toBe("unparsable");
    expect(equivalent("2x(", "2x")).toBe("unparsable");
    expect(equivalent("\\frac{x}{", "x")).toBe("unparsable");
    expect(equivalent("x^2+", "x^2")).toBe("unparsable");
    expect(equivalent("3y^2", "3x^2")).toBe("unparsable");
  });

  it("doesn't let the engine do the calculus", () => {
    expect(equivalent("\\frac{d}{dx}x^3", "3x^2")).not.toBe("right");
  });
});
