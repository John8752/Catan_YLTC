import type { VoyageEvent } from "@catan/protocol/manila";
type Note = readonly [start: number, hz: number, length: number, material: "wood" | "brass"];
const knock = (at: number, hz: number): Note => [at, hz, 0.075, "wood"];
const bell = (at: number, hz: number, length = 0.17): Note => [at, hz, length, "brass"];
const roll = [knock(0, 420), knock(0.048, 315), knock(0.11, 275), knock(0.18, 205)];
const cues: Record<VoyageEvent | "turn", readonly Note[]> = {
  turn: [bell(0, 523), bell(0.14, 784, 0.22)],
  bid: [bell(0, 1430, 0.1), bell(0.035, 2150, 0.11)],
  launch: [bell(0, 610), bell(0.11, 913, 0.23)],
  assignment: [knock(0, 255)],
  roll,
  "roll-arrival": [...roll, bell(0.25, 760, 0.24)],
  arrival: [bell(0, 760, 0.24)],
  boarding: [knock(0, 220), knock(0.085, 310)],
  plunder: [knock(0, 185), knock(0.07, 140), bell(0.15, 490)],
  settlement: [bell(0, 780), bell(0.09, 985)],
  finish: [bell(0, 640), bell(0.105, 806), bell(0.22, 960, 0.31)],
};
// Render once at the first use of each cue. Even all ten mono buffers occupy less than 200 KiB.
function synth(context: AudioContext, notes: readonly Note[]) {
  const rate = 16000,
    length = Math.ceil(Math.max(...notes.map(([at, , duration]) => at + duration)) * rate);
  const buffer = context.createBuffer(1, length, rate),
    data = buffer.getChannelData(0);
  for (const [at, hz, duration, material] of notes) {
    const offset = Math.round(at * rate),
      wood = material === "wood";
    for (let i = 0; i < Math.min(rate * duration, length - offset); i++) {
      const t = i / rate,
        phase = 2 * Math.PI * hz * t;
      const envelope = Math.min(1, t / 0.002) * Math.exp((-7 * t) / duration);
      const timbre = wood
        ? Math.sin(phase * (1 - (0.25 * t) / duration)) + 0.4 * Math.sin(phase * 2.72)
        : Math.sin(phase) + 0.3 * Math.sin(phase * 2.48) + 0.1 * Math.sin(phase * 3.86);
      data[offset + i]! += 0.12 * envelope * timbre;
    }
  }
  return buffer;
}
function browserContext() {
  const Ctor =
    window.AudioContext ??
    (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  return Ctor ? new Ctor() : null;
}
export function harborAudio(makeContext = browserContext) {
  let context: AudioContext | null = null,
    voice: AudioBufferSourceNode | null = null;
  let turn: AudioBufferSourceNode | null = null;
  const cache = new Map<VoyageEvent | "turn", AudioBuffer>();
  let publicEndsAt = 0;
  function stopTurn() {
    if (!turn) return;
    turn.onended = null; turn.stop(); turn.disconnect(); turn = null;
  }
  function stop() {
    if (voice) {
      voice.onended = null;
      voice.stop();
      voice.disconnect();
      voice = null;
    }
  }
  return {
    stopTurn,
    async unlock() {
      try {
        const ctx = (context ??= makeContext());
        if (ctx && ctx.state !== "running") await ctx.resume();
        return !!ctx && ctx === context && ctx.state === "running";
      } catch {
        return false;
      }
    },
    play(event: VoyageEvent | "turn") {
      if (context?.state !== "running") return;
      let buffer = cache.get(event);
      if (!buffer) {
        buffer = synth(context, cues[event]);
        cache.set(event, buffer);
      }
      if (event === "turn") stopTurn();
      else stop();
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(context.destination);
      if (event === "turn") turn = source;
      else voice = source;
      source.onended = () => {
        source.disconnect();
        if (voice === source) voice = null;
        if (turn === source) turn = null;
      };
      if (event !== "turn") publicEndsAt = context.currentTime + buffer.duration;
      source.start(event === "turn" && voice ? Math.max(context.currentTime, publicEndsAt) : 0);
    },
    release() {
      stop();
      stopTurn();
      cache.clear();
      const old = context;
      context = null;
      if (old) void old.close().catch(() => {});
    },
  };
}
