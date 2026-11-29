/** Locally synthesized cues: no remote files and no gameplay decisions. */
export function createTableAudio(makeContext: () => AudioContext | null = browserContext, visible = () => document.visibilityState === "visible") {
  let context: AudioContext | null = null, master: GainNode | null = null, enabled = true, disposed = false;
  async function unlock() {
    if (disposed) return false;
    try {
      if (!context) {
        context = makeContext();
        if (!context) return false;
        master = context.createGain(); master.gain.value = enabled ? .65 : 0; master.connect(context.destination);
      }
      if (context.state !== "running") await context.resume();
      return context.state === "running";
    } catch { return false; }
  }
  function tone(frequency: number, offset: number, length: number, wooden: boolean) {
    if (!context || !master) return;
    const at = context.currentTime + offset, oscillator = context.createOscillator(), envelope = context.createGain();
    oscillator.type = wooden ? "triangle" : "sine";
    oscillator.frequency.setValueAtTime(frequency, at);
    if (wooden) oscillator.frequency.exponentialRampToValueAtTime(frequency * .45, at + length);
    envelope.gain.setValueAtTime(.0001, at);
    envelope.gain.exponentialRampToValueAtTime(wooden ? .11 : .09, at + .006);
    envelope.gain.exponentialRampToValueAtTime(.0001, at + length);
    oscillator.connect(envelope); envelope.connect(master);
    oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect(); };
    oscillator.start(at); oscillator.stop(at + length + .015);
  }
  function play(kind: "turn" | "step") {
    if (disposed || !enabled || context?.state !== "running" || !visible()) return;
    if (kind === "turn") { tone(523.25, 0, .17, false); tone(783.99, .14, .22, false); }
    else { tone(180, 0, .065, true); tone(130, .075, .06, true); }
  }
  return {
    unlock, play,
    setEnabled(value: boolean) { enabled = value; if (master && context) master.gain.setTargetAtTime(value ? .65 : 0, context.currentTime, .01); },
    dispose() { disposed = true; if (context) void context.close().catch(() => {}); context = null; master = null; },
  };
}
function browserContext(): AudioContext | null {
  const Constructor = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  return Constructor ? new Constructor() : null;
}
