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
  expect(Object.keys(delta.game).sort()).toEqual(["lastEvent", "phase", "revision"]);
  expect(decode(delta)).toEqual({ type: "room_state", room: changed });
  expect(() => createPlatformRoomDecoder()(delta)).toThrow();
  expect(encode(snapshot("c", next)).type).toBe("room_state");
});
