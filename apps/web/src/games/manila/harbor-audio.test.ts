import { expect, it, vi } from "vitest";
import { harborAudio } from "./harbor-audio.js";

it("creates audio on demand, reuses bounded mono samples, and stops and releases active voices", async () => {
  const voices: { stop: ReturnType<typeof vi.fn>; disconnect: ReturnType<typeof vi.fn> }[] = [];
  const ctx = {
    state: "running",
    close: vi.fn(async () => {}),
    destination: {},
    createBuffer: vi.fn((_channels: number, length: number) => {
      const data = new Float32Array(length);
      return { getChannelData: () => data };
    }),
    createBufferSource: () => {
      const v = { start: vi.fn(), stop: vi.fn(), connect: vi.fn(), disconnect: vi.fn() };
      voices.push(v);
      return v;
    },
  };
  const make = vi.fn(() => ctx as unknown as AudioContext),
    audio = harborAudio(make);
  audio.play("roll");
  expect(make).not.toHaveBeenCalled();
  await audio.unlock();
  audio.play("roll");
  audio.play("roll");
  expect(ctx.createBuffer).toHaveBeenCalledTimes(1);
  expect(voices[0]!.stop).toHaveBeenCalledOnce();
  audio.play("roll-arrival");
  audio.play("bid");
  audio.play("launch");
  audio.play("assignment");
  audio.play("arrival");
  audio.play("boarding");
  audio.play("plunder");
  audio.play("settlement");
  audio.play("finish");
  const bytes = ctx.createBuffer.mock.calls.reduce((n, [channels, length]) => n + channels * length * 4, 0);
  expect(bytes).toBeLessThan(200 * 1024);
  expect(
    ctx.createBuffer.mock.results.every((r) => r.value.getChannelData().some((v: number) => v !== 0)),
  ).toBe(true);
  audio.release();
  expect(ctx.close).toHaveBeenCalledOnce();
  expect(voices.every((v) => v.disconnect.mock.calls.length === 1)).toBe(true);
  audio.play("bid");
  expect(voices).toHaveLength(11);
});
