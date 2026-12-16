/** One shared AudioContext, created on the first user gesture. */
let ctx: AudioContext | null = null;

export function audioCtx(): AudioContext {
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx = new Ctor();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** A short run of beeps, used by timers when they finish. */
export function beep(times = 3, freq = 880): void {
  try {
    const c = audioCtx();
    for (let k = 0; k < times; k++) {
      const o = c.createOscillator();
      const g = c.createGain();
      const t = c.currentTime + k * 0.32;
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.3, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
      o.connect(g).connect(c.destination);
      o.start(t);
      o.stop(t + 0.26);
    }
  } catch {
    /* audio blocked; the visual cue is enough */
  }
}

export function noiseBuffer(c: AudioContext, kind: 'white' | 'pink' | 'brown', seconds = 4): AudioBuffer {
  const n = Math.floor(c.sampleRate * seconds);
  const buf = c.createBuffer(1, n, c.sampleRate);
  const d = buf.getChannelData(0);
  if (kind === 'white') {
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  } else if (kind === 'pink') {
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < n; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856;
      b4 = 0.55 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.016898;
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
      b6 = w * 0.115926;
    }
  } else {
    let last = 0;
    for (let i = 0; i < n; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.02 * w) / 1.02;
      d[i] = last * 3.5;
    }
  }
  // Fade the loop seam so it does not click
  const fade = Math.min(2000, Math.floor(n / 10));
  for (let i = 0; i < fade; i++) {
    const g = i / fade;
    d[i] *= g;
    d[n - 1 - i] *= g;
  }
  return buf;
}
