import { expect, it } from "vitest";
import { actPoker, createPoker, DEFAULT_POKER_SETTINGS, freshDeck, nextPokerHand, showPokerCards } from "@catan/game-core/texas-holdem";
import { createPlatformRoomDecoder, createPlatformRoomEncoder, PLATFORM_ROOM_TRANSPORT } from "../platform-stream.js";
import { projectPoker, type PokerRoomView } from "./index.js";

function setup() {
  const settings = { ...DEFAULT_POKER_SETTINGS, handLimit: 100 };
  let state = createPoker("match", ["a", "b"].map(id => ({ id, name: id })), settings, freshDeck());
  return {
    room(viewer = "a"): PokerRoomView {
      return { id: "R", gameId: "texas-holdem", matchId: state.id, revision: state.revision, hostPlayerId: "a", settings, members: [],
        game: projectPoker(state, viewer) };
    },
    actor() { if (state.phase.kind !== "betting") throw Error(); return state.phase.actorId; },
    fold() { state = actPoker(state, this.actor(), { type: "fold" }); },
    next() { state = nextPokerHand(state, freshDeck()); },
    show(winner: string) { state = showPokerCards(state, winner); },
  };
}
it("reconstructs each seat's complete 100-hand match, keeping unchanged history off the wire", () => {
  const match = setup();
  const seats = ["a", "b"].map(id => ({ id, encode: createPlatformRoomEncoder(PLATFORM_ROOM_TRANSPORT), decode: createPlatformRoomDecoder() }));
  function step(expected: "room_state" | "append" | "show" | "retain", hand: number) {
    for (const seat of seats) {
      const view = match.room(seat.id), wire = seat.encode(view);
      if (expected !== "room_state") {
        if (wire.type !== "poker_delta") throw Error("expected poker delta");
        expect(wire.game).not.toHaveProperty("history");
        if (expected === "retain") expect(wire.history).toBeUndefined();
        else { expect(wire.history?.from).toBe(hand - 1); expect(wire.history?.records).toHaveLength(1); }
        if (hand === 100 && expected === "append") expect(JSON.stringify(wire).length).toBeLessThan(JSON.stringify(view).length / 5);
      }
      const message = JSON.parse(JSON.stringify(wire));
      expect(seat.decode(message)).toEqual({ type: "room_state", room: view });
      expect(seat.decode(message)).toEqual({ type: "room_state", room: view });
    }
  }
  step("room_state", 1);
  for (let hand = 1; hand <= 100; hand++) {
    const folded = match.actor(), winner = folded === "a" ? "b" : "a";
    match.fold(); step("append", hand);
    expect(match.room(folded).game!.players.find(p => p.id === winner)!.hole).toBeNull();
    if (hand % 10 === 0) { match.show(winner); step("show", hand); }
    if (hand < 100) { match.next(); step("retain", hand); }
  }
});

it("rejects a missing history base and starts fresh on a snapshot, new viewer or legacy connection", () => {
  const match = setup(), encode = createPlatformRoomEncoder(PLATFORM_ROOM_TRANSPORT), decode = createPlatformRoomDecoder();
  decode(encode(match.room())); match.fold(); encode(match.room());
  match.next();
  expect(() => decode(encode(match.room()))).toThrow();
  expect(decode({ type: "room_state", room: match.room() })).toEqual({ type: "room_state", room: match.room() });
  expect(decode(encode(match.room("b")))).toEqual({ type: "room_state", room: match.room("b") });
  const old = createPlatformRoomEncoder("games-v3"); old(match.room()); match.fold();
  expect(old(match.room()).type).toBe("room_state");
});

it("ignores a late snapshot from the previous match after a new hand table starts", () => {
  const match = setup(), decode = createPlatformRoomDecoder(), old = match.room();
  decode({ type: "room_state", room: old });
  const current = { ...old, revision: old.revision + 4, matchId: "new", game: { ...old.game!, id: "new" } };
  decode({ type: "room_state", room: current });
  expect(decode({ type: "room_state", room: old })).toEqual({ type: "room_state", room: current });
});

it("requires a fresh baseline for a late snapshot of another seat", () => {
  const match = setup(), decode = createPlatformRoomDecoder(), previousSeat = match.room("b");
  match.fold();
  const current = match.room();
  decode({ type: "room_state", room: current });
  expect(() => decode({ type: "room_state", room: previousSeat })).toThrow("different viewer");
  expect(decode({ type: "room_state", room: current })).toEqual({ type: "room_state", room: current });
});
