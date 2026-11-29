// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { createPoker, actPoker, freshDeck, DEFAULT_POKER_SETTINGS } from "@catan/game-core/texas-holdem";
import { projectPoker } from "@catan/protocol/texas-holdem";
const mock = vi.hoisted(() => ({ play: vi.fn(), stop: vi.fn(), stopTurn: vi.fn(), setMuted: vi.fn(), unlock: vi.fn(async () => true), dispose: vi.fn() }));
vi.mock("./poker-audio.js", () => ({ createPokerAudio: () => mock }));
import { usePokerAudio } from "./use-poker-audio.js";
afterEach(() => { cleanup(); vi.clearAllMocks(); localStorage.clear(); });
it("sounds only fresh events, skips initial/reconnect/offline snapshots and disposes", async () => {
  const s = createPoker("m", ["a", "b"].map((id) => ({ id, name: id })), DEFAULT_POKER_SETTINGS, freshDeck());
  const first = projectPoker(s, "b"), next = projectPoker(actPoker(s, "a", { type: "call" }), "b");
  const h = renderHook(({ game, epoch, live }) => usePokerAudio(game, epoch, live), { initialProps: { game: first, epoch: 1, live: true } });
  await act(async () => { window.dispatchEvent(new Event("pointerdown")); });
  expect(mock.play).not.toHaveBeenCalled();
  h.rerender({ game: next, epoch: 1, live: true });
  expect(mock.play).toHaveBeenCalledWith("chips", 0); expect(mock.play).toHaveBeenCalledWith("turn", .18);
  mock.play.mockClear(); h.rerender({ game: next, epoch: 1, live: true }); expect(mock.play).not.toHaveBeenCalled();
  h.rerender({ game: { ...next }, epoch: 2, live: true }); expect(mock.play).not.toHaveBeenCalled();
  h.rerender({ game: { ...next, revision: 4 }, epoch: 2, live: false }); expect(mock.play).not.toHaveBeenCalled();
  h.rerender({ game: { ...next, revision: 4 }, epoch: 2, live: true }); expect(mock.play).not.toHaveBeenCalled();
  act(() => h.result.current.toggle()); expect(mock.setMuted).toHaveBeenLastCalledWith(true); expect(localStorage.getItem("yltc-poker-sound")).toBe("off");
  h.unmount(); expect(mock.dispose).toHaveBeenCalledOnce();
});

it("sounds each street and the award at their visual cue in a live preflop runout", () => {
  const state = createPoker("m", ["a", "b"].map((id) => ({ id, name: id })), DEFAULT_POKER_SETTINGS, freshDeck());
  const shove = actPoker(state, "a", { type: "all-in" });
  const initial = projectPoker(shove, "b");
  const h = renderHook(({ game }) => usePokerAudio(game, 1, true), { initialProps: { game: initial } });
  h.rerender({ game: projectPoker(actPoker(shove, "b", { type: "call" }), "b") });
  const calls = mock.play.mock.calls;
  expect(calls.find(([kind]) => kind === "showdown")?.[1]).toBe(.68);
  expect(calls.filter(([kind]) => kind === "board").map(([, time]) => time)).toEqual([1.13, 1.85, 2.39]);
  expect(calls.find(([kind]) => kind === "award")?.[1]).toBe(2.93);
});
