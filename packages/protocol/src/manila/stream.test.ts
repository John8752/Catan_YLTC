import { expect, it } from "vitest";
import { createManila, executeManila, wares } from "@catan/game-core/manila";
import { createPlatformRoomDecoder, createPlatformRoomEncoder } from "../platform-stream.js";
import { projectManila, type ManilaRoomView } from "./index.js";

it("sends only the active viewer's changed fields and recovers on a fresh snapshot", () => {
  const start = createManila(["a", "b", "c"], [...wares, ...wares, ...wares], "a", "match");
  const snapshot = (viewer: string, game = start): ManilaRoomView => ({
    id: "room",
    matchId: game.id,
    gameId: "manila",
    revision: game.revision,
    members: [],
    hostPlayerId: "a",
    game: projectManila(game, viewer),
  });
  const encode = createPlatformRoomEncoder("games-v3"),
    decode = createPlatformRoomDecoder();
  const original = snapshot("b");
  expect(original.game!.players.every((p) => !("shares" in p) && !("cash" in p) && !("loans" in p))).toBe(
    true,
  );
  decode(encode(original));
  const next = executeManila(start, "a", { type: "bid", amount: 5 });
  const changed = snapshot("b", next);
  const delta = encode(changed);
  expect(delta.type).toBe("manila_delta");
  if (delta.type !== "manila_delta") throw Error();
  expect(Object.keys(delta.game).sort()).toEqual(["decisionId", "lastEvent", "phase", "revision"]);
  expect(decode(delta)).toEqual({ type: "room_state", room: changed });
  expect(() => createPlatformRoomDecoder()(delta)).toThrow();
  expect(encode(snapshot("c", next)).type).toBe("room_state");
});

it("keeps the same pending auction on credit updates and gives consecutive decisions distinct ids", () => {
  let state = createManila(["a", "b", "c"], [...wares, ...wares, ...wares], "a", "match");
  const decision = () => projectManila(state, "a").decisionId;
  const first = decision();
  expect(first).not.toBeNull();
  expect(projectManila(state, "b").decisionId).toBeNull();
  state = executeManila(state, "a", { type: "credit", operation: "borrow" });
  expect(decision()).toBe(first);
  state = executeManila(state, "a", { type: "bid", amount: 2 });
  expect(decision()).toBeNull();
  state = executeManila(state, "b", { type: "bid", amount: null });
  state = executeManila(state, "c", { type: "bid", amount: null });
  const outfit = decision();
  expect(outfit).not.toBeNull(); expect(outfit).not.toBe(first);
  state = executeManila(state, "a", { type: "launch", purchase: null, courses: [
    { ware: "jade", position: 3 }, { ware: "silk", position: 3 }, { ware: "ginseng", position: 3 },
  ] });
  expect(decision()).not.toBeNull(); expect(decision()).not.toBe(outfit);
});

it("assigns fresh decisions across consecutive rolls, pirate boarding and piloting", () => {
  let state = createManila(["a", "b", "c"], [...wares, ...wares, ...wares], "a", "voyage");
  state.phase = { kind: "roll", actor: "a" };
  state.master = "a";
  state.withdrawn = ["a", "b", "c"];
  state.posts.smallPilot = "b";
  state.pirates = ["c"];
  state.punts = (["jade", "silk", "nutmeg"] as const).map(ware => ({
    ware, position: 3, destination: "sea", crew: [], plundered: false,
  }));
  const seen = new Set<string>();
  function expectDecision(actor: string) {
    for (const viewer of ["a", "b", "c"]) {
      const id = projectManila(state, viewer).decisionId;
      if (actor === viewer) {
        expect(id).not.toBeNull();
        expect(seen.has(id!)).toBe(false);
        seen.add(id!);
      } else expect(id).toBeNull();
    }
  }
  expectDecision("a");
  state = executeManila(state, "a", { type: "roll" }, [5, 1, 1]);
  expectDecision("a");
  state = executeManila(state, "a", { type: "roll" }, [5, 1, 1]);
  expectDecision("c");
  state = executeManila(state, "c", { type: "board", ware: "jade" });
  expectDecision("b");
  state = executeManila(state, "b", { type: "pilot", moves: [] });
  expectDecision("a");
});
