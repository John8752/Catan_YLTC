export type PokerSound = "deal" | "chips" | "check" | "fold" | "all-in" | "board" | "showdown" | "award" | "turn";
/** Original synthetic paper/chip textures and restrained confirmation tones. */
export function pokerSoundSamples(kind: PokerSound, rate: number): Float32Array<ArrayBuffer> {
  const duration = { deal: .18, chips: .22, check: .10, fold: .18, "all-in": .4, board: .12, showdown: .32, award: .55, turn: .32 }[kind];
  const samples = new Float32Array(Math.ceil(rate * duration));
  let seed = 173, noise = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate;
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    noise = noise * .35 + (seed / 0xffffffff * 2 - 1) * .65;
    const tail = Math.min(1, (duration - t) / .015);
    if (kind === "board") {
      // A card edge landing on felt: brief contact followed by damped flex.
      const attack = 1 - Math.exp(-t * 1250);
      const contact = noise * .065 * Math.exp(-t * 260);
      const body = Math.sin(2 * Math.PI * (235 * t + .9 * (1 - Math.exp(-t * 65)))) * .16 * Math.exp(-t * 61);
      const edge = Math.sin(2 * Math.PI * 920 * t) * .065 * Math.exp(-t * 150);
      samples[i] = attack * (contact + body + edge) * tail;
    } else if (kind === "deal" || kind === "fold") {
      const envelope = Math.sin(Math.PI * t / duration) ** 2;
      samples[i] = noise * envelope * (kind === "fold" ? .13 : .2) + Math.sin(2 * Math.PI * 180 * t) * Math.exp(-t * 45) * .08;
    } else {
      const notes = kind === "award" ? [660, 830, 990] : kind === "turn" ? [590, 790] : kind === "showdown" ? [440, 660] : kind === "all-in" ? [260, 390, 520] : kind === "check" ? [240] : [1250, 1700, 1450];
      notes.forEach((frequency, n) => {
        const elapsed = t - n * (kind === "chips" ? .045 : .09);
        if (elapsed < 0) return;
        const envelope = Math.min(1, elapsed / .004) * Math.exp(-elapsed * (kind === "chips" || kind === "check" ? 45 : 17));
        samples[i]! += Math.sin(2 * Math.PI * frequency * elapsed) * envelope * .14 * tail;
      });
    }
  }
  return samples;
}
export function createPokerAudio(makeContext = (): AudioContext | null => {
  const Constructor = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  return Constructor ? new Constructor() : null;
}) {
  let context: AudioContext | null = null, muted = false, disposed = false;
  const sources = new Set<AudioBufferSourceNode>(), buffers = new Map<PokerSound, AudioBuffer>();
  let turn: AudioBufferSourceNode | null = null;
  function stopTurn() {
    if (!turn) return;
    turn.onended = null; sources.delete(turn); turn.stop(); turn.disconnect(); turn = null;
  }
  function stop() { turn = null; for (const source of sources) { try { source.stop(); source.disconnect(); } catch { /* Already ended. */ } } sources.clear(); }
  return {
    async unlock() {
      if (muted || disposed) return false;
      try {
        if (!context || context.state === "closed") { context = makeContext(); buffers.clear(); }
        if (context && context.state !== "running") await context.resume();
        return !disposed && !muted && context?.state === "running";
      } catch { return false; }
    },
    play(kind: PokerSound, delay = 0) {
      if (muted || disposed || context?.state !== "running" || document.visibilityState !== "visible" || sources.size >= 16) return;
      try {
        let buffer = buffers.get(kind);
        if (!buffer) { const samples = pokerSoundSamples(kind, context.sampleRate); buffer = context.createBuffer(1, samples.length, context.sampleRate); buffer.copyToChannel(samples, 0); buffers.set(kind, buffer); }
        const source = context.createBufferSource(); source.buffer = buffer; source.connect(context.destination);
        source.onended = () => { sources.delete(source); source.disconnect(); if (turn === source) turn = null; };
        if (kind === "turn") { stopTurn(); turn = source; }
        sources.add(source); source.start(context.currentTime + Math.max(0, delay));
      } catch { /* Device interruptions remain silent. */ }
    },
    stop, stopTurn,
    setMuted(value: boolean) { muted = value; if (muted) stop(); },
    dispose() { disposed = true; stop(); if (context && context.state !== "closed") void context.close().catch(() => {}); context = null; buffers.clear(); },
  };
}
