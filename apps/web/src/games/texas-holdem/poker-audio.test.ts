// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import { createPokerAudio, pokerSoundSamples, type PokerSound } from "./poker-audio.js";
it("produces distinct finite bounded original cues", () => {
  const signatures = new Set<string>();
  for (const kind of ["deal", "chips", "check", "fold", "all-in", "board", "showdown", "award", "turn"] as PokerSound[]) {
    const samples = pokerSoundSamples(kind, 44100);
    expect(samples.every((n) => Number.isFinite(n) && Math.abs(n) <= .5)).toBe(true);
    expect(samples.some((n) => Math.abs(n) > .01)).toBe(true);
    signatures.add(`${samples.length}:${Array.from(samples.slice(100, 110)).join()}`);
  }
  expect(signatures.size).toBe(9);
});
it("does not queue locked cues and stops scheduled voices on mute and disposal", () => {
  const source = { connect: vi.fn(), disconnect: vi.fn(), start: vi.fn(), stop: vi.fn(), onended: null };
  const context = { state: "running", currentTime: 10, sampleRate: 44100, destination: {}, createBuffer: vi.fn(() => ({ copyToChannel: vi.fn() })), createBufferSource: vi.fn(() => source), resume: vi.fn().mockResolvedValue(undefined), close: vi.fn().mockResolvedValue(undefined) };
  const audio = createPokerAudio(() => context as unknown as AudioContext);
  audio.play("deal"); expect(source.start).not.toHaveBeenCalled();
  audio.unlock(); audio.play("award", .4); expect(source.start).toHaveBeenCalledExactlyOnceWith(10.4);
  audio.setMuted(true); expect(source.stop).toHaveBeenCalledTimes(1);
  audio.play("deal"); expect(source.start).toHaveBeenCalledTimes(1);
  audio.setMuted(false); audio.dispose(); audio.unlock(); audio.play("deal");
  expect(context.close).toHaveBeenCalledOnce(); expect(source.start).toHaveBeenCalledTimes(1);
});
