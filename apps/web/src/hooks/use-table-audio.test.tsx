// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useTableAudio } from "./use-table-audio.js";

const audio = vi.hoisted(() => ({ play: vi.fn(), unlock: vi.fn(async () => true), setEnabled: vi.fn(), dispose: vi.fn() }));
vi.mock("../lib/table-audio.js", () => ({ createTableAudio: () => audio }));
afterEach(() => { cleanup(); localStorage.clear(); vi.clearAllMocks(); });

it("plays only currently actionable decisions on unlock, reconnect, unmute and return to the tab", async () => {
  const first = { scope: "match/you", task: "1", epoch: 1, live: true };
  const hook = renderHook(({ scope, task, epoch, live }) => useTableAudio("sound", scope, task, epoch, live), { initialProps: first });
  expect(audio.play).not.toHaveBeenCalled();
  await act(async () => { window.dispatchEvent(new Event("pointerdown")); });
  expect(audio.play).toHaveBeenCalledExactlyOnceWith("turn");
  hook.rerender({ ...first }); // repeated projection
  hook.rerender({ ...first, live: false });
  hook.rerender({ ...first, task: "2", live: true }); // socket open, old baseline
  expect(audio.play).toHaveBeenCalledTimes(1);
  hook.rerender({ ...first, task: "2", epoch: 2 });
  expect(audio.play).toHaveBeenCalledTimes(2);
  act(() => hook.result.current.toggle());
  hook.rerender({ ...first, task: "3", epoch: 2 });
  hook.rerender({ ...first, task: "4", epoch: 2 });
  expect(audio.play).toHaveBeenCalledTimes(2);
  await act(async () => { hook.result.current.toggle(); });
  expect(audio.play).toHaveBeenCalledTimes(3);
  const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  try {
    act(() => document.dispatchEvent(new Event("visibilitychange")));
    hook.rerender({ ...first, task: "5", epoch: 2 });
    hook.rerender({ ...first, task: "6", epoch: 2 });
    expect(audio.play).toHaveBeenCalledTimes(3);
    hidden.mockReturnValue(false);
    await act(async () => { document.dispatchEvent(new Event("visibilitychange")); });
    expect(audio.play).toHaveBeenCalledTimes(4);
    hook.rerender({ ...first, scope: "another/you", task: "6", epoch: 3 });
    expect(audio.play).toHaveBeenCalledTimes(5);
  } finally { hidden.mockRestore(); }
});
