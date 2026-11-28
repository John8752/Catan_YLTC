import { expect, it } from "vitest";
import { createManila, executeManila, wares, type ManilaAction } from "./index.js";

it.each([3, 4, 5])("plays a deterministic %i-player match through the whole market track", (n) => {
  const ids = Array.from({ length: n }, (_, i) => String(i));
  let s = createManila(ids, [...wares, ...wares, ...wares], ids[0]!, "match");
  const courses = [
    { ware: "jade", position: 3 },
    { ware: "silk", position: 3 },
    { ware: "nutmeg", position: 3 },
  ] as const;
  const steps: number[] = [];
  for (let i = 0; i < 500 && s.phase.kind !== "finished"; i++) {
    const phase = s.phase;
    let action: ManilaAction;
    switch (phase.kind) {
      case "auction":
        action = { type: "bid", amount: null };
        break;
      case "outfit":
        action = { type: "launch", purchase: null, courses };
        break;
      case "place":
        action = { type: "place", target: phase.actor === "0" && s.placements === 0 ? "jade" : null };
        break;
      case "roll":
        action = { type: "roll" };
        break;
      case "settle":
        steps.push(s.prices.jade);
        action = { type: "settle" };
        break;
      default:
        throw Error(phase.kind);
    }
    s = executeManila(s, phase.actor, action, [6, 6, 6]);
  }
  expect(steps).toEqual([0, 5, 10, 20]);
  expect(s.phase.kind).toBe("finished");
  expect(s.players[0]!.cash).toBe(30 + 4 * (36 - 3));
});

it("charges an insolvent insurer for empty yards and pays the yard worker in full", () => {
  const s = createManila(["a", "b", "c"], [...wares, ...wares, ...wares], "a", "match");
  s.phase = { kind: "settle", actor: "a" };
  s.posts = { insurance: "a", yardC: "b" };
  s.players[0]!.cash = 4;
  s.players[0]!.loans = 1;
  s.punts = wares
    .slice(0, 3)
    .map((ware) => ({ ware, position: 6, crew: [], plundered: false, destination: "yard" }));
  const next = executeManila(s, "a", { type: "settle" });
  expect(next.players[0]).toMatchObject({ cash: 0, loans: 2 });
  expect(next.players[1]!.cash).toBe(45);
  expect(next.prices).toEqual(s.prices);
});
