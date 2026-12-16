import { useEffect, useRef, useState } from 'react';
import { beep } from '../shared/audio';
import { ZONES, formatInZone, fmtOffset, zoneOffsetMinutes } from '../../lib/specs/utils2';
import { pad2 } from '../../lib/specs/util';

type Kind = 'stopwatch' | 'timer' | 'pomodoro' | 'countdown' | 'worldclock';

function useTick(ms: number, on = true) {
  const [, setN] = useState(0);
  useEffect(() => {
    if (!on) return;
    const id = setInterval(() => setN((n) => n + 1), ms);
    return () => clearInterval(id);
  }, [ms, on]);
}

const hms = (s: number) => `${pad2(Math.floor(s / 3600))}:${pad2(Math.floor((s % 3600) / 60))}:${pad2(Math.floor(s % 60))}`;

function Big({ children }: { children: string }) {
  return <div className="font-mono text-5xl font-bold tabular-nums sm:text-7xl" aria-live="off">{children}</div>;
}

function Btn({ onClick, children, primary, disabled }: { onClick: () => void; children: string; primary?: boolean; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={`jk-btn ${primary ? 'jk-btn-primary' : ''}`}>
      {children}
    </button>
  );
}

function Stopwatch() {
  const [running, setRunning] = useState(false);
  const [base, setBase] = useState(0);
  const startRef = useRef(0);
  const [laps, setLaps] = useState<number[]>([]);
  useTick(41, running);
  const elapsed = base + (running ? performance.now() - startRef.current : 0);
  const fmtMs = (ms: number) => `${hms(ms / 1000)}.${pad2(Math.floor((ms % 1000) / 10))}`;
  const toggle = () => {
    if (running) {
      setBase(elapsed);
      setRunning(false);
    } else {
      startRef.current = performance.now();
      setRunning(true);
    }
  };
  return (
    <div className="space-y-5">
      <Big>{fmtMs(elapsed)}</Big>
      <div className="flex flex-wrap gap-2">
        <Btn primary onClick={toggle}>{running ? 'Stop' : base ? 'Resume' : 'Start'}</Btn>
        <Btn onClick={() => setLaps((l) => [elapsed, ...l])} disabled={!running}>Lap</Btn>
        <Btn onClick={() => { setRunning(false); setBase(0); setLaps([]); }}>Reset</Btn>
      </div>
      {laps.length > 0 && (
        <table className="w-full max-w-md font-mono text-sm">
          <tbody>
            {laps.map((t, i) => (
              <tr key={i} className="border-b border-[var(--line-soft)]">
                <td className="py-1.5">Lap {laps.length - i}</td>
                <td className="text-right">{fmtMs(t)}</td>
                <td className="text-right text-[var(--ink-3)]">+{fmtMs(t - (laps[i + 1] ?? 0))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

function Timer() {
  const [h, setH] = useState('0');
  const [m, setM] = useState('5');
  const [s, setS] = useState('0');
  const [end, setEnd] = useState<number | null>(null);
  const [left, setLeft] = useState<number | null>(null);
  const [done, setDone] = useState(false);
  useTick(200, end !== null);
  const total = Math.max(0, (Number(h) || 0) * 3600 + (Number(m) || 0) * 60 + (Number(s) || 0));
  const remaining = end !== null ? Math.max(0, (end - Date.now()) / 1000) : left !== null ? left : total;
  useEffect(() => {
    if (end !== null && remaining <= 0) {
      setEnd(null);
      setLeft(null);
      setDone(true);
      beep(4);
    }
  }, [end, remaining]);
  const start = () => {
    setDone(false);
    setEnd(Date.now() + (left ?? total) * 1000);
    setLeft(null);
  };
  const pause = () => {
    setLeft(remaining);
    setEnd(null);
  };
  const reset = () => {
    setEnd(null);
    setLeft(null);
    setDone(false);
  };
  const running = end !== null;
  return (
    <div className="space-y-5">
      <Big>{hms(Math.ceil(remaining))}</Big>
      {done && <div className="text-lg font-bold text-[var(--accent)]">Time is up.</div>}
      {!running && left === null && (
        <div className="grid max-w-md grid-cols-3 gap-3">
          {[['Hours', h, setH], ['Minutes', m, setM], ['Seconds', s, setS]].map(([label, val, set]) => (
            <label key={label as string} className="block">
              <span className="jk-label mb-1.5 block">{label as string}</span>
              <input type="number" min={0} className="jk-input font-mono" value={val as string} onChange={(e) => (set as (v: string) => void)(e.target.value)} />
            </label>
          ))}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {running ? <Btn primary onClick={pause}>Pause</Btn> : <Btn primary onClick={start} disabled={(left ?? total) <= 0}>{left !== null ? 'Resume' : 'Start'}</Btn>}
        <Btn onClick={reset}>Reset</Btn>
        {[1, 5, 10, 25].map((x) => (
          <Btn key={x} onClick={() => { reset(); setH('0'); setM(String(x)); setS('0'); }}>{`${x} min`}</Btn>
        ))}
      </div>
    </div>
  );
}

function Pomodoro() {
  const [work, setWork] = useState('25');
  const [short, setShort] = useState('5');
  const [long, setLong] = useState('15');
  const [every, setEvery] = useState('4');
  const [phase, setPhase] = useState<'work' | 'short' | 'long'>('work');
  const [count, setCount] = useState(0);
  const [end, setEnd] = useState<number | null>(null);
  const [left, setLeft] = useState<number | null>(null);
  useTick(250, end !== null);
  const dur = (p: typeof phase) => Math.max(1, Number(p === 'work' ? work : p === 'short' ? short : long) || 1) * 60;
  const remaining = end !== null ? Math.max(0, (end - Date.now()) / 1000) : left ?? dur(phase);
  useEffect(() => {
    if (end !== null && remaining <= 0) {
      beep(3);
      let next: typeof phase;
      let c = count;
      if (phase === 'work') {
        c = count + 1;
        setCount(c);
        next = c % Math.max(1, Number(every) || 4) === 0 ? 'long' : 'short';
      } else next = 'work';
      setPhase(next);
      setEnd(Date.now() + dur(next) * 1000);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [end, remaining]);
  const label = phase === 'work' ? 'Focus' : phase === 'short' ? 'Short break' : 'Long break';
  return (
    <div className="space-y-5">
      <div className="jk-label">{label} · session {count + (phase === 'work' ? 1 : 0)}</div>
      <Big>{`${pad2(Math.floor(Math.ceil(remaining) / 60))}:${pad2(Math.ceil(remaining) % 60)}`}</Big>
      <div className="flex flex-wrap gap-2">
        {end !== null ? (
          <Btn primary onClick={() => { setLeft(remaining); setEnd(null); }}>Pause</Btn>
        ) : (
          <Btn primary onClick={() => { setEnd(Date.now() + (left ?? dur(phase)) * 1000); setLeft(null); }}>{left !== null ? 'Resume' : 'Start'}</Btn>
        )}
        <Btn onClick={() => { setEnd(null); setLeft(null); setPhase('work'); setCount(0); }}>Reset</Btn>
        <Btn onClick={() => { setEnd(null); setLeft(null); setPhase(phase === 'work' ? 'short' : 'work'); }}>Skip</Btn>
      </div>
      {end === null && left === null && (
        <div className="grid max-w-xl grid-cols-2 gap-3 sm:grid-cols-4">
          {[['Focus (min)', work, setWork], ['Short break', short, setShort], ['Long break', long, setLong], ['Long break every', every, setEvery]].map(([l, val, set]) => (
            <label key={l as string} className="block">
              <span className="jk-label mb-1.5 block">{l as string}</span>
              <input type="number" min={1} className="jk-input font-mono" value={val as string} onChange={(e) => (set as (v: string) => void)(e.target.value)} />
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

function Countdown() {
  const nextYear = new Date().getFullYear() + 1;
  const [target, setTarget] = useState(`${nextYear}-01-01T00:00`);
  const [label, setLabel] = useState('New Year');
  useTick(250);
  const t = new Date(target).getTime();
  const valid = Number.isFinite(t);
  const diff = valid ? Math.floor((t - Date.now()) / 1000) : 0;
  const past = diff < 0;
  const a = Math.abs(diff);
  const parts: [string, number][] = [['days', Math.floor(a / 86400)], ['hours', Math.floor((a % 86400) / 3600)], ['minutes', Math.floor((a % 3600) / 60)], ['seconds', a % 60]];
  return (
    <div className="space-y-5">
      <div className="grid max-w-xl gap-3 sm:grid-cols-2">
        <label className="block"><span className="jk-label mb-1.5 block">Event name</span><input className="jk-input" value={label} onChange={(e) => setLabel(e.target.value)} /></label>
        <label className="block"><span className="jk-label mb-1.5 block">Date and time</span><input type="datetime-local" className="jk-input" value={target} onChange={(e) => setTarget(e.target.value)} /></label>
      </div>
      {valid ? (
        <>
          <div className="jk-label">{past ? `${label} was` : `Until ${label}`}</div>
          <div className="grid max-w-3xl grid-cols-4 gap-3">
            {parts.map(([n, v]) => (
              <div key={n} className="jk-card-flat p-3 text-center">
                <div className="font-mono text-3xl font-bold tabular-nums sm:text-5xl">{v}</div>
                <div className="jk-label mt-1">{n}</div>
              </div>
            ))}
          </div>
          {past && <div className="text-sm text-[var(--ink-3)]">That moment has passed. The numbers show how long ago it was.</div>}
        </>
      ) : (
        <div className="text-sm text-[var(--danger)]">Pick a date and time.</div>
      )}
    </div>
  );
}

function WorldClock() {
  const local = (() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch {
      return 'UTC';
    }
  })();
  const [zones, setZones] = useState<string[]>(() => Array.from(new Set([local, 'UTC', 'America/New_York', 'Europe/London', 'Asia/Kolkata', 'Asia/Tokyo'])).filter((z) => ZONES.includes(z)));
  const [add, setAdd] = useState('');
  useTick(1000);
  const now = Date.now();
  return (
    <div className="space-y-5">
      <div className="flex max-w-xl gap-2">
        <select className="jk-select flex-1" value={add} onChange={(e) => setAdd(e.target.value)} aria-label="Add a city or zone">
          <option value="">Add a time zone…</option>
          {ZONES.filter((z) => !zones.includes(z)).map((z) => (
            <option key={z} value={z}>{z.replace(/_/g, ' ')}</option>
          ))}
        </select>
        <Btn disabled={!add} onClick={() => { setZones((z) => [...z, add]); setAdd(''); }}>Add</Btn>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {zones.map((z) => (
          <div key={z} className="jk-card-flat flex items-start justify-between gap-2 p-4">
            <div>
              <div className="jk-label">{z.replace(/_/g, ' ')}{z === local ? ' (you)' : ''}</div>
              <div className="mt-1 font-mono text-3xl font-bold tabular-nums">
                {new Intl.DateTimeFormat('en-GB', { timeZone: z, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).format(now)}
              </div>
              <div className="mt-1 text-xs text-[var(--ink-3)]">{formatInZone(now, z).replace(/,? \d{2}:\d{2}$/, '')} · {fmtOffset(zoneOffsetMinutes(z, now))}</div>
            </div>
            <button type="button" className="text-xs text-[var(--ink-3)] underline" onClick={() => setZones((all) => all.filter((x) => x !== z))} aria-label={`Remove ${z}`}>Remove</button>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ClockTool({ kind }: { kind: Kind }) {
  switch (kind) {
    case 'stopwatch': return <Stopwatch />;
    case 'timer': return <Timer />;
    case 'pomodoro': return <Pomodoro />;
    case 'countdown': return <Countdown />;
    default: return <WorldClock />;
  }
}
