import { expect, it } from "vitest";
import { createManila, executeManila, wares, type ManilaState } from "@catan/game-core/manila";
import { projectManila } from "@catan/protocol/manila";
import { boardPieces, stationPose } from "./board-pieces.js";
import { HarborMotion } from "./board-motion.js";

function sailing(rolls: number) {
  const s = createManila(["a", "b", "c"], [...wares, ...wares, ...wares], "a", "match");
  s.phase = { kind: "roll", actor: "a" };
  s.rolls = rolls;
  s.pirates = ["c", "b"];
  s.punts = (["jade", "silk", "nutmeg"] as const).map((ware, i) => ({
    ware,
    position: i ? 10 : 9,
    destination: "sea",
    crew: ["a"],
    plundered: false,
  }));
  return s;
}
const pieces = (s: ManilaState) => boardPieces(projectManila(s, "a"));
const frame = (m: HarborMotion, t: number) => new Map([...m.sample(t)].map((p) => [p.id, p]));

it("places every shore post on a distinct station and carries workers on their actual hulls", () => {
  const s = sailing(0);
  s.posts = Object.fromEntries(Object.keys(stationPose).map((k) => [k, "c"]));
  const b = pieces(s);
  for (const [key, pose] of Object.entries(stationPose))
    expect(b.find((p) => p.id === key)).toMatchObject({ ...pose, owner: "c" });
  expect(new Set(Object.values(stationPose).map((p) => [p.x, p.z].join("/"))).size).toBe(9);
  for (const p of b.filter((p) => p.aboard)) {
    const ship = b.find((q) => q.id === p.aboard)!;
    expect(Math.hypot(p.x - ship.x, p.z - ship.z)).toBeLessThan(0.5);
  }
});

it("marks only eligible decks, then moves the boarding pirate from the black boat onto the chosen cargo", () => {
  let s = sailing(1);
  s.punts[1]!.crew = ["a", "a", "b"];
  s = executeManila(s, "a", { type: "roll" }, [4, 3, 6]);
  const before = pieces(s),
    raider = before.find((p) => p.id === "raider")!;
  expect(before.filter((p) => p.kind === "boarding").map((p) => p.aboard)).toEqual(["jade"]);
  expect(Math.abs(raider.x - before.find((p) => p.id === "jade")!.x)).toBeLessThan(0.6);
  const m = new HarborMotion();
  m.update(before, 0, false);
  s = executeManila(s, "c", { type: "board", ware: "jade" });
  m.update(pieces(s), 100, true);
  const first = frame(m, 100).get("jade-1")!,
    old = before.find((p) => p.id === "pirate-c-0")!;
  expect([first.x, first.z]).toEqual([old.x, old.z]);
  expect(frame(m, 425).get("jade-1")!.y).toBeGreaterThan(first.y);
  expect(frame(m, 750).get("jade-1")).toMatchObject({ aboard: "jade", owner: "c" });
  expect(m.moving).toBe(false);
});

it("stages the final die advance before the slip, marks each prize, then clears crew and sends prizes to separate destinations", () => {
  let s = sailing(2);
  const m = new HarborMotion();
  m.update(pieces(s), 0, false);
  s = executeManila(s, "a", { type: "roll" }, [4, 3, 1]);
  m.update(pieces(s), 0, true, true);
  const staged = frame(m, 312).get("nutmeg")!;
  expect(staged.z).toBeCloseTo(staged.approach!.z);
  const after = frame(m, 650);
  expect(after.get("nutmeg")!.z).toBeGreaterThan(staged.z);
  expect([...after.values()].filter((p) => p.kind === "seized").map((p) => p.aboard)).toEqual([
    "jade",
    "silk",
  ]);
  s = executeManila(s, "c", { type: "plunder", ware: "jade", destination: "port" });
  s = executeManila(s, "c", { type: "plunder", ware: "silk", destination: "yard" });
  m.update(pieces(s), 700, true);
  const end = frame(m, 1350);
  expect(end.get("jade")!.z).toBeLessThan(-2);
  expect(end.get("silk")!.z).toBeGreaterThan(3);
  expect(end.has("jade-0") || end.has("silk-0")).toBe(false);
  expect(end.get("seized-silk")!.z).toBe(end.get("silk")!.z);
});

it("rebases an interrupted move, supports reverse pilot movement, and snaps restored snapshots immediately", () => {
  const s = sailing(2);
  s.phase = { kind: "pilot", actor: "a", size: 2 };
  const m = new HarborMotion();
  m.update(pieces(s), 0, false);
  const older = frame(m, 0).get("jade")!;
  const pilot = executeManila(s, "a", { type: "pilot", moves: [{ ware: "jade", steps: -1 }] });
  m.update(pieces(pilot), 10, true);
  const intermediate = frame(m, 330).get("jade")!;
  expect(intermediate.z).toBeGreaterThan(older.z);
  const rolled = executeManila(pilot, "a", { type: "roll" }, [5, 4, 1]);
  m.update(pieces(rolled), 330, true);
  expect(frame(m, 330).get("jade")!.z).toBeCloseTo(intermediate.z);
  m.update(pieces(rolled), 331, false);
  expect(m.moving).toBe(false);
  expect([...m.sample(331)]).toEqual(pieces(rolled));
});
