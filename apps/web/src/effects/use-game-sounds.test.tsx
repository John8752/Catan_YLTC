// @vitest-environment jsdom
import { createBaseGame, type GameState } from "@catan/game-core/catan";
import { projectGameForPlayer, type GameView } from "@catan/protocol/catan";
import { act, cleanup, fireEvent, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useGameSounds } from "./use-game-sounds.js";

const audio = vi.hoisted(() => ({ play: vi.fn(), unlock: vi.fn(async () => true), setMuted: vi.fn(), dispose: vi.fn() }));
vi.mock("./game-audio.js", () => ({ createGameAudio: () => audio }));
const base = createBaseGame({ id: "audio", seed: 42, players: [
  { id: "p1", name: "甲", color: "terracotta" }, { id: "p2", name: "乙", color: "ocean" },
] });
const view = (revision: number, step: Extract<GameState["phase"], { kind: "turn" }>["step"], player = "p1", turnNumber = 1, roll = false) => projectGameForPlayer({
  ...base, revision, phase: { kind: "turn", activePlayerId: player, step, turnNumber },
}, "p1", roll ? [{ revision, event: { type: "dice_rolled", playerId: player, dice: [3, 4] } }] : []);
afterEach(() => { cleanup(); localStorage.clear(); vi.clearAllMocks(); });

async function gesture() {
  await act(async () => { fireEvent.pointerUp(document); });
}

it("plays for the first current decision and each distinct action, including mandatory steps", async () => {
  const { rerender } = renderHook(({ game }) => useGameSounds(game, 1, true), { initialProps: { game: view(1, "roll") } });
  expect(audio.play).not.toHaveBeenCalled();
  await gesture();
  rerender({ game: view(1, "roll") });
  const rolled = view(2, "action", "p1", 1, true);
  rerender({ game: rolled }); rerender({ game: rolled });
  rerender({ game: view(3, "robber") });
  expect(audio.play.mock.calls).toEqual([["your-turn"], ["dice-roll"], ["your-turn"], ["your-turn"]]);
});

it("reconnect plays only the current unheard decision and skips stale updates", async () => {
  const { rerender } = renderHook(({ game, epoch, live }) => useGameSounds(game, epoch, live), {
    initialProps: { game: view(1, "roll"), epoch: 1, live: true },
  });
  await gesture();
  rerender({ game: view(2, "roll", "p1", 2), epoch: 1, live: false });
  rerender({ game: view(2, "roll", "p1", 2), epoch: 1, live: true });
  expect(audio.play.mock.calls).toEqual([["your-turn"]]);
  rerender({ game: view(3, "action", "p1", 2, true), epoch: 2, live: true });
  rerender({ game: view(2, "roll", "p1", 2), epoch: 2, live: true });
  expect(audio.play.mock.calls).toEqual([["your-turn"], ["your-turn"]]);
});

it("sounds for both setup placements of one seat and a paired turn", async () => {
  const initial = projectGameForPlayer(base, "p2");
  const { rerender } = renderHook(({ game }: { game: GameView }) => useGameSounds(game, 1, true), { initialProps: { game: initial } });
  await gesture();
  rerender({ game: projectGameForPlayer(base, "p1") });
  if (base.phase.kind !== "setup") throw new Error("Expected setup");
  rerender({ game: projectGameForPlayer({ ...base, revision: 2, phase: { ...base.phase, step: "road", settlementVertexId: "v1" } }, "p1") });
  rerender({ game: view(3, "paired-action") });
  expect(audio.play.mock.calls).toEqual([["your-turn"], ["your-turn"], ["your-turn"]]);
});

it("unlocks during gestures, remembers mute, and cleans up listeners on unmount", () => {
  localStorage.setItem("catan-yltc-sound", "off");
  const { result, unmount } = renderHook(() => useGameSounds(null, 0, false));
  expect(result.current.enabled).toBe(false);
  expect(audio.setMuted).toHaveBeenLastCalledWith(true);
  act(() => result.current.toggle());
  expect(localStorage.getItem("catan-yltc-sound")).toBe("on");
  fireEvent.pointerUp(document);
  fireEvent.keyDown(document, { key: "Enter" });
  expect(audio.unlock).toHaveBeenCalledTimes(3);
  unmount();
  fireEvent.pointerUp(document);
  expect(audio.unlock).toHaveBeenCalledTimes(3);
  expect(audio.dispose).toHaveBeenCalledOnce();
});
