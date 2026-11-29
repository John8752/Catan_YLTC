import { expect, it, vi } from "vitest";
import { createTableAudio } from "./table-audio.js";
function context() {
  const oscillators: { start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> }[] = [];
  const parameter = () => ({ value: 0, setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn(), setTargetAtTime: vi.fn() });
  const gain = () => ({gain:parameter(),connect:vi.fn(),disconnect:vi.fn()});
  const fake = { state:"suspended",currentTime:0,destination:{},resume:vi.fn(async()=>{fake.state="running";}),close:vi.fn(async()=>{}),createGain:vi.fn(gain),createOscillator:vi.fn(()=>{
    const oscillator={type:"sine",frequency:parameter(),connect:vi.fn(),disconnect:vi.fn(),start:vi.fn(),stop:vi.fn(),onended:null}; oscillators.push(oscillator); return oscillator;
  })};
  return {fake,oscillators,make:()=>fake as unknown as AudioContext};
}
it("waits for gesture unlock, synthesizes short cues and mutes even scheduled notes", async () => {
  const {fake,oscillators,make}=context(), audio=createTableAudio(make,()=>true);
  audio.play("step");expect(oscillators).toHaveLength(0);expect(fake.createGain).not.toHaveBeenCalled();
  expect(await audio.unlock()).toBe(true);audio.play("step");expect(oscillators).toHaveLength(2);
  audio.play("turn");expect(oscillators).toHaveLength(4);
  audio.setEnabled(false);audio.play("turn");expect(oscillators).toHaveLength(4);
  expect(fake.createGain.mock.results[0]!.value.gain.setTargetAtTime).toHaveBeenLastCalledWith(0,0,.01);
  audio.dispose();expect(fake.close).toHaveBeenCalledOnce();audio.play("step");expect(oscillators).toHaveLength(4);
});
it("does not play in hidden tabs or fail when audio is unavailable", async () => {
  const {make,oscillators}=context(), hidden=createTableAudio(make,()=>false);
  await hidden.unlock();hidden.play("turn");expect(oscillators).toHaveLength(0);
  const unavailable=createTableAudio(()=>null,()=>true);expect(await unavailable.unlock()).toBe(false);expect(()=>unavailable.play("step")).not.toThrow();
});
