import { describe, expect, it } from "vitest";
import { createManila, bid, launch, fortune, adjustCredit } from "./opening.js";

const deck = (["silk", "jade", "nutmeg", "ginseng"] as const).flatMap((w) => [w, w, w]);
const start = () => createManila(["a", "b", "c"], deck, "b", "match");
describe("Manila opening voyage", () => {
  it("conserves twenty shares and deals from the restricted twelve", () => {
    const s = start();
    expect(s.players.map((p) => p.shares.length)).toEqual([2, 2, 2]);
    expect(Object.values(s.supply).reduce((a, b) => a + b)).toBe(14);
    expect(() => createManila(["a", "b", "c"], Array(12).fill("jade"), "b", "match")).toThrow();
  });
  it("charges a winning credit-backed bid once and keeps opponents' cash intact", () => {
    const s = bid(bid(bid(start(), "b", 41), "c", null), "a", null);
    expect(s.players[1]).toMatchObject({ cash: 1, loans: 1 });
    expect(fortune(s, s.players[1]!)).toBe(-14);
    expect(s.phase).toEqual({ kind: "outfit", actor: "b" });
  });
  it("retains the opener on an all-pass and validates the launch before buying", () => {
    const s = bid(bid(bid(start(), "b", null), "c", null), "a", null);
    const boats = [
      { ware: "silk", position: 5 },
      { ware: "jade", position: 4 },
      { ware: "nutmeg", position: 0 },
    ] as const;
    expect(() => launch(s, "b", "jade", [boats[0], boats[0], boats[2]])).toThrow();
    const next = launch(s, "b", "jade", boats);
    expect(next.players[1]!.cash).toBe(25);
    expect(next.supply.jade).toBe(s.supply.jade - 1);
    expect(s.players[1]!.cash).toBe(30);
  });
  it("preserves share ownership when a loan is repaid", () => {
    const s = adjustCredit(adjustCredit(start(), "a", "borrow"), "a", "repay");
    expect(s.players[0]).toMatchObject({ cash: 27, loans: 0, shares: ["silk", "silk"] });
  });
});
