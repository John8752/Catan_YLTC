import { expect, it } from "vitest";
import { createManila } from "./opening.js";
import { board, pilot, resolveDice, routePrize } from "./navigation.js";
import type { ManilaState } from "./types.js";

function sailing(rolls: number): ManilaState {
  const s = createManila(
    ["a", "b", "c"],
    Array.from({ length: 3 }, () => ["jade", "silk", "nutmeg", "ginseng"] as const).flat(),
    "a",
    "match",
  );
  s.phase = { kind: "roll", actor: "a" };
  s.rolls = rolls;
  s.pirates = ["c", "b"];
  s.punts = [
    { ware: "jade", position: 9 },
    { ware: "silk", position: 10 },
    { ware: "nutmeg", position: 10 },
  ].map((p) => ({
    ...p,
    ware: p.ware as "jade" | "silk" | "nutmeg",
    crew: ["a"],
    destination: "sea",
    plundered: false,
  }));
  return s;
}
it("offers boarding in captain order after roll two and promotes the remaining pirate", () => {
  const s = sailing(1);
  resolveDice(s, [4, 3, 6]);
  expect(s.phase).toMatchObject({ kind: "board", actor: "c" });
  board(s, "c", "jade");
  board(s, "b", null);
  expect(s.punts[0]!.crew).toEqual(["a", "c"]);
  expect(s.pirates).toEqual(["b"]);
});
it("routes each third-roll prize independently and clears crew claims", () => {
  const s = sailing(2);
  resolveDice(s, [4, 3, 1]);
  routePrize(s, "c", "jade", "port");
  routePrize(s, "c", "silk", "yard");
  expect(s.punts.map((p) => p.destination)).toEqual(["port", "yard", "yard"]);
  expect(s.punts.filter((p) => p.plundered).map((p) => p.crew)).toEqual([[], []]);
});
it("admits unopposed ships at 13 only on the final roll", () => {
  const s = sailing(2);
  s.pirates = [];
  resolveDice(s, [4, 4, 1]);
  expect(s.punts.map((p) => p.destination)).toEqual(["port", "port", "yard"]);
});
it("allows two independent pilot steps with no pirate trigger", () => {
  const s = sailing(2);
  s.phase = { kind: "pilot", actor: "c", size: 2 };
  s.punts[0]!.position = 12;
  pilot(s, "c", [
    { ware: "jade", steps: 1 },
    { ware: "silk", steps: -1 },
  ]);
  expect(s.punts.map((p) => p.position)).toEqual([13, 9, 10]);
  expect(s.phase.kind).toBe("roll");
});
