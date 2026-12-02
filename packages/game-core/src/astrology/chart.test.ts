import { describe, expect, it } from "vitest";
import { BODIES, composeChart, normalizeDegrees, signAt, type EphemerisSample } from "./index.js";

const sample = (overrides: Partial<Record<(typeof BODIES)[number]["id"], number>> = {}, ascendant = 35): EphemerisSample => ({
  ascendant, midheaven: 300, ...{ longitudes: { ...Object.fromEntries(BODIES.map((body, index) => [body.id, index * 31 + 10])), ...overrides } as EphemerisSample["longitudes"] },
});

describe("astrology tropical whole-sign chart", () => {
  it("normalizes wraparound and assigns the next sign exactly at 30 degrees", () => {
    expect(normalizeDegrees(-1)).toBe(359);
    expect(signAt(360)).toBe("aries");
    expect(signAt(30)).toBe("taurus");
    expect(signAt(29.999)).toBe("aries");
  });
  it("uses whole signs for houses rather than the ascendant degree", () => {
    const chart = composeChart([sample({ sun: 30, moon: 29, mercury: 359 })], "exact");
    expect(chart.placements.find(p => p.body === "sun")?.house).toBe(1);
    expect(chart.placements.find(p => p.body === "moon")?.house).toBe(12);
    expect(chart.placements.find(p => p.body === "mercury")?.house).toBe(11);
    expect(chart.angles[0]?.longitude).toBe(35);
  });
  it("finds a conjunction across zero and keeps the six degree orb inclusive", () => {
    const chart = composeChart([sample({ sun: 359, moon: 1, mercury: 65 })], "exact");
    expect(chart.aspects.find(a => a.id === "aspect:sun:moon:conjunction")?.orb).toBe(2);
    expect(chart.aspects.find(a => a.id === "aspect:sun:mercury:sextile")?.orb).toBe(6);
  });
  it("never invents houses, ascendant or exact degrees for unknown time", () => {
    const chart = composeChart([sample({ moon: 29 }), sample({ moon: 31 })], "unknown");
    expect(chart.angles).toEqual([]);
    expect(chart.placements.every(p => p.house === null && p.longitude === null)).toBe(true);
    expect(chart.placements.find(p => p.body === "moon")).toMatchObject({ stable: false, signs: ["aries", "taurus"] });
  });
  it("withholds near-boundary signs and transient aspects for approximate time", () => {
    const chart = composeChart([sample({ sun: 29.9, moon: 35.8 }), sample({ sun: 29.95, moon: 37 })], "approximate");
    expect(chart.placements.find(p => p.body === "sun")?.stable).toBe(false);
    expect(chart.aspects.some(a => a.id === "aspect:sun:moon:conjunction")).toBe(false);
  });
  it("is deterministic, serializable, and rejects missing/nonfinite ephemeris", () => {
    expect(composeChart([sample()], "exact")).toEqual(composeChart([sample()], "exact"));
    expect(JSON.parse(JSON.stringify(composeChart([sample()], "exact")))).toEqual(composeChart([sample()], "exact"));
    expect(() => composeChart([], "unknown")).toThrow();
    expect(() => composeChart([sample({ sun: Number.NaN })], "exact")).toThrow();
    expect(() => composeChart([sample(), sample()], "exact")).toThrow();
  });
});
