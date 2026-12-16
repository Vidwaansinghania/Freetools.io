import { useEffect, useRef, useState } from 'react';
import { audioCtx, noiseBuffer } from '../shared/audio';

type Kind = 'tone' | 'noise' | 'metronome';

function Slider({ label, value, set, min, max, step = 1, unit = '' }: { label: string; value: number; set: (n: number) => void; min: number; max: number; step?: number; unit?: string }) {
  return (
    <label className="block">
      <span className="jk-label mb-1.5 block">{label}: {value}{unit}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => set(Number(e.target.value))} className="w-full accent-[var(--papaya)]" />
    </label>
  );
}

const NOTES: [string, number][] = [['C4', 261.63], ['D4', 293.66], ['E4', 329.63], ['F4', 349.23], ['G4', 392], ['A4', 440], ['B4', 493.88], ['C5', 523.25]];

function Tone() {
  const [freq, setFreq] = useState(440);
  const [wave, setWave] = useState<OscillatorType>('sine');
  const [vol, setVol] = useState(30);
  const [on, setOn] = useState(false);
  const osc = useRef<OscillatorNode | null>(null);
  const gain = useRef<GainNode | null>(null);

  useEffect(() => {
    if (osc.current) osc.current.frequency.value = freq;
  }, [freq]);
  useEffect(() => {
    if (osc.current) osc.current.type = wave;
  }, [wave]);
  useEffect(() => {
    if (gain.current) gain.current.gain.value = vol / 100;
  }, [vol]);

  const stop = () => {
    try {
      osc.current?.stop();
    } catch {
      /* already stopped */
    }
    osc.current?.disconnect();
    osc.current = null;
    setOn(false);
  };
  const start = () => {
    const c = audioCtx();
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = wave;
    o.frequency.value = freq;
    g.gain.value = vol / 100;
    o.connect(g).connect(c.destination);
    o.start();
    osc.current = o;
    gain.current = g;
    setOn(true);
  };
  useEffect(() => stop, []);

  return (
    <div className="max-w-xl space-y-5">
      <div className="font-mono text-5xl font-bold tabular-nums">{freq} Hz</div>
      <Slider label="Frequency" value={freq} set={setFreq} min={20} max={20000} step={1} unit=" Hz" />
      <Slider label="Volume" value={vol} set={setVol} min={0} max={100} unit="%" />
      <label className="block">
        <span className="jk-label mb-1.5 block">Waveform</span>
        <select className="jk-select" value={wave} onChange={(e) => setWave(e.target.value as OscillatorType)}>
          {['sine', 'square', 'sawtooth', 'triangle'].map((w) => <option key={w}>{w}</option>)}
        </select>
      </label>
      <div className="flex flex-wrap gap-2">
        {NOTES.map(([n, f]) => <button key={n} type="button" className="jk-btn px-2.5 py-1 text-xs" onClick={() => setFreq(f)}>{n}</button>)}
      </div>
      <button type="button" className="jk-btn jk-btn-primary" onClick={on ? stop : start}>{on ? 'Stop' : 'Play'}</button>
      <p className="text-xs text-[var(--ink-3)]">Start with the volume low. Very high and very low pitches can be hard on ears and speakers.</p>
    </div>
  );
}

function Noise() {
  const [kind, setKind] = useState<'white' | 'pink' | 'brown'>('pink');
  const [vol, setVol] = useState(25);
  const [on, setOn] = useState(false);
  const src = useRef<AudioBufferSourceNode | null>(null);
  const gain = useRef<GainNode | null>(null);

  const stop = () => {
    try {
      src.current?.stop();
    } catch {
      /* already stopped */
    }
    src.current = null;
    setOn(false);
  };
  const start = (k = kind) => {
    stop();
    const c = audioCtx();
    const s = c.createBufferSource();
    const g = c.createGain();
    s.buffer = noiseBuffer(c, k);
    s.loop = true;
    g.gain.value = vol / 100;
    s.connect(g).connect(c.destination);
    s.start();
    src.current = s;
    gain.current = g;
    setOn(true);
  };
  useEffect(() => {
    if (gain.current) gain.current.gain.value = vol / 100;
  }, [vol]);
  useEffect(() => stop, []);

  return (
    <div className="max-w-xl space-y-5">
      <div className="flex flex-wrap gap-2">
        {(['white', 'pink', 'brown'] as const).map((k) => (
          <button key={k} type="button" className={`jk-btn ${kind === k ? 'jk-btn-primary' : ''}`} onClick={() => { setKind(k); if (on) start(k); }}>
            {k[0].toUpperCase() + k.slice(1)} noise
          </button>
        ))}
      </div>
      <Slider label="Volume" value={vol} set={setVol} min={0} max={100} unit="%" />
      <button type="button" className="jk-btn jk-btn-primary" onClick={() => (on ? stop() : start())}>{on ? 'Stop' : 'Play'}</button>
      <p className="text-xs text-[var(--ink-3)]">White noise is even across all pitches, pink noise is softer in the highs, and brown noise is deep and rumbling.</p>
    </div>
  );
}

function Metronome() {
  const [bpm, setBpm] = useState(100);
  const [beats, setBeats] = useState(4);
  const [on, setOn] = useState(false);
  const [beat, setBeat] = useState(-1);
  const taps = useRef<number[]>([]);
  const state = useRef({ bpm, beats, next: 0, i: 0 });
  state.current.bpm = bpm;
  state.current.beats = beats;

  useEffect(() => {
    if (!on) return;
    const c = audioCtx();
    state.current.next = c.currentTime + 0.05;
    state.current.i = 0;
    const id = setInterval(() => {
      const st = state.current;
      while (st.next < c.currentTime + 0.15) {
        const accent = st.i % st.beats === 0;
        const o = c.createOscillator();
        const g = c.createGain();
        o.frequency.value = accent ? 1200 : 800;
        g.gain.setValueAtTime(0.0001, st.next);
        g.gain.exponentialRampToValueAtTime(accent ? 0.5 : 0.3, st.next + 0.002);
        g.gain.exponentialRampToValueAtTime(0.0001, st.next + 0.05);
        o.connect(g).connect(c.destination);
        o.start(st.next);
        o.stop(st.next + 0.06);
        const shown = st.i % st.beats;
        const delay = Math.max(0, (st.next - c.currentTime) * 1000);
        setTimeout(() => setBeat(shown), delay);
        st.next += 60 / st.bpm;
        st.i++;
      }
    }, 25);
    return () => {
      clearInterval(id);
      setBeat(-1);
    };
  }, [on]);

  const tap = () => {
    const now = performance.now();
    const t = taps.current.filter((x) => now - x < 2500);
    t.push(now);
    taps.current = t;
    if (t.length >= 2) {
      const avg = (t[t.length - 1] - t[0]) / (t.length - 1);
      setBpm(Math.min(300, Math.max(30, Math.round(60000 / avg))));
    }
  };

  return (
    <div className="max-w-xl space-y-5">
      <div className="font-mono text-6xl font-bold tabular-nums">{bpm} <span className="text-2xl text-[var(--ink-3)]">BPM</span></div>
      <div className="flex gap-2">
        {Array.from({ length: beats }, (_, i) => (
          <span key={i} className={`size-6 border border-[var(--line-mid)] ${beat === i ? 'bg-[var(--accent)]' : ''} ${i === 0 ? 'ring-1 ring-[var(--accent)]' : ''}`} />
        ))}
      </div>
      <Slider label="Tempo" value={bpm} set={setBpm} min={30} max={300} />
      <Slider label="Beats per bar" value={beats} set={setBeats} min={1} max={12} />
      <div className="flex flex-wrap gap-2">
        <button type="button" className="jk-btn jk-btn-primary" onClick={() => setOn((x) => !x)}>{on ? 'Stop' : 'Start'}</button>
        <button type="button" className="jk-btn" onClick={tap}>Tap tempo</button>
        <button type="button" className="jk-btn" onClick={() => setBpm((b) => Math.max(30, b - 1))}>-1</button>
        <button type="button" className="jk-btn" onClick={() => setBpm((b) => Math.min(300, b + 1))}>+1</button>
      </div>
    </div>
  );
}

export default function AudioTool({ kind }: { kind: Kind }) {
  return kind === 'tone' ? <Tone /> : kind === 'noise' ? <Noise /> : <Metronome />;
}
