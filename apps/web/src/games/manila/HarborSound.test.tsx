// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { createManila, wares } from "@catan/game-core/manila";
import { projectManila } from "@catan/protocol/manila";
import { HarborSound } from "./HarborSound.js";
const audio = vi.hoisted(() => ({ play: vi.fn(), unlock: vi.fn(async () => true), release: vi.fn() }));
vi.mock("./harbor-audio.js", () => ({ harborAudio: () => audio }));
it("plays consecutive live public events only, discards reconnect baselines and persists mute", async () => {
  const game = projectManila(createManila(["a", "b", "c"], [...wares, ...wares, ...wares], "a", "m"), "a");
  const sound = (revision: number, epoch: number, live = true) => (
    <HarborSound game={{ ...game, lastEvent: "roll", revision }} epoch={epoch} live={live} />
  );
  const view = render(sound(3, 0));
  fireEvent.click(screen.getByRole("button", { name: "开启音效" }));
  await waitFor(() => expect(screen.getByRole("button", { name: "关闭音效" })).toBeTruthy());
  expect(audio.play).not.toHaveBeenCalled();
  view.rerender(sound(4, 0));
  expect(audio.play).toHaveBeenCalledOnce();
  view.rerender(sound(4, 0));
  view.rerender(sound(6, 0));
  view.rerender(sound(7, 1));
  view.rerender(sound(8, 1, false));
  view.rerender(sound(9, 1, true));
  expect(audio.play).toHaveBeenCalledOnce();
  view.rerender(sound(10, 1));
  expect(audio.play).toHaveBeenCalledTimes(2);
  fireEvent.click(screen.getByRole("button", { name: "关闭音效" }));
  expect(localStorage.getItem("yltc-manila-sound")).toBe("off");
  view.rerender(sound(11, 1));
  expect(audio.release).toHaveBeenCalled();
  expect(audio.play).toHaveBeenCalledTimes(2);
  act(() => view.unmount());
});
