import { expect, it } from "vitest";
import { createDrawGuess, executeDrawGuess, taskFor } from "@catan/game-core/draw-guess";
import { DEFAULT_DRAW_GUESS_SETTINGS, projectDrawGuess, type DrawGuessRoomView } from "./index.js";
import { createPlatformRoomDecoder, createPlatformRoomEncoder, PLATFORM_ROOM_TRANSPORT } from "../platform-stream.js";

it("reconstructs six private tasks, every revealed page and reactions without repeating published strokes", () => {
  const members = Array.from({ length: 6 }, (_, i) => ({ id: String(i), name: "玩家" + i, color: "ocean" as const, isHost: !i }));
  let state = createDrawGuess("album", members, 92);
  const clients = members.map(({ id }) => ({ id, encode: createPlatformRoomEncoder(PLATFORM_ROOM_TRANSPORT), decode: createPlatformRoomDecoder() }));
  function view(id: string): DrawGuessRoomView {
    return { id: "R", gameId: "draw-guess", matchId: state.id, revision: state.revision, hostPlayerId: "0", members,
      settings: DEFAULT_DRAW_GUESS_SETTINGS, game: projectDrawGuess(state, id, null) };
  }
  function check(reaction = false) {
    for (const client of clients) {
      const snapshot = view(client.id), wire = client.encode(snapshot);
      const packet = JSON.parse(JSON.stringify(wire));
      const decoded = client.decode(packet);
      expect(decoded).toEqual({ type: "room_state", room: snapshot });
      expect(client.decode(packet)).toEqual(decoded);
      if (reaction) {
        expect(wire.type).toBe("draw_delta");
        const json = JSON.stringify(packet);
        expect(json).not.toContain('"strokes"');
        expect(json.length).toBeLessThan(JSON.stringify(snapshot).length / 20);
      }
      if (state.phase.kind === "work") {
        expect(snapshot.game!.albums).toEqual([]);
        if (wire.type === "draw_delta" && state.phase.step === 0 && client.id !== "0")
          expect(JSON.stringify(wire)).not.toContain('"strokes"');
      }
    }
  }
  check();
  const points = Array.from({ length: 1500 }, (_, i) => [i % 800, i % 600] as const);
  const page = { kind: "opening" as const, word: state.suggestions["0"]![0]!, strokes: [{ color: "#222222", width: 8, points }] };
  state = executeDrawGuess(state, "0", { type: "draft", sequence: 1, page, matchId: state.id, taskId: taskFor(state, "0")!.id });
  check();
  state = executeDrawGuess(state, "0", { type: "submit", page, matchId: state.id, taskId: taskFor(state, "0")!.id }); check();
  while (state.phase.kind === "work") {
    state = executeDrawGuess(state, null, { type: "expire", step: state.phase.step, matchId: state.id }); check();
  }
  while (state.phase.kind === "reveal") {
    state = executeDrawGuess(state, null, { type: "reveal", expectedCursor: state.phase.cursor, matchId: state.id }); check();
  }
  state = executeDrawGuess(state, "1", { type: "react", albumOwnerId: "0", step: 0, reaction: "up", matchId: state.id }); check(true);
  const encoder = createPlatformRoomEncoder(PLATFORM_ROOM_TRANSPORT);
  encoder(view("0"));
  const delta = encoder(view("0"));
  expect(() => createPlatformRoomDecoder()(delta)).toThrow();
  expect(encoder(view("1")).type).toBe("room_state");
  const legacy = createPlatformRoomEncoder("games-v3"); legacy(view("0")); expect(legacy(view("0")).type).toBe("room_state");
});
