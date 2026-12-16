import { useEffect, useMemo, useRef, useState } from 'react';
import { ErrorBox } from '../../components/ui';
import { parseCsv } from '../../lib/codecs';
import { detectDelimiter } from '../../lib/specs/data';
import { downloadBlob } from '../../lib/format';

const SAMPLE = 'month,revenue,costs\nJan,120,80\nFeb,150,95\nMar,170,110\nApr,160,105\nMay,210,130\nJun,240,150';
const PALETTE = ['#cedc00', '#4f8cff', '#ff6b6b', '#2ec4b6', '#b388ff', '#ff9f1c', '#8d99ae', '#06d6a0'];
type Kind = 'bar' | 'hbar' | 'line' | 'area' | 'pie';

const num = (s: string) => Number(String(s).replace(/[,$%\s]/g, ''));
const nice = (max: number) => {
  const p = 10 ** Math.floor(Math.log10(max || 1));
  const m = max / p;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p;
};

export default function CsvChartTool() {
  const [text, setText] = useState(SAMPLE);
  const [kind, setKind] = useState<Kind>('bar');
  const [title, setTitle] = useState('Revenue and costs');
  const [dark, setDark] = useState(false);
  const [w, setW] = useState(900);
  const [h, setH] = useState(520);
  const [stack, setStack] = useState(false);
  const [labelCol, setLabelCol] = useState(0);
  const [sel, setSel] = useState<number[]>([]);
  const canvas = useRef<HTMLCanvasElement>(null);

  const data = useMemo(() => {
    const rows = parseCsv(text.replace(/^﻿/, ''), detectDelimiter(text)).filter((r) => r.some((c) => c.trim() !== ''));
    if (rows.length < 2) return { error: 'Add a header row and at least one data row.', head: [] as string[], body: [] as string[][] };
    return { error: '', head: rows[0], body: rows.slice(1) };
  }, [text]);

  const numericCols = useMemo(() => data.head.map((_, k) => k).filter((k) => k !== labelCol && data.body.length > 0 && data.body.every((r) => Number.isFinite(num(r[k] ?? '')) && (r[k] ?? '') !== '')), [data, labelCol]);
  const series = (sel.length ? sel.filter((k) => numericCols.includes(k)) : numericCols);

  useEffect(() => {
    const c = canvas.current;
    if (!c || data.error) return;
    const dpr = 1;
    c.width = w * dpr;
    c.height = h * dpr;
    const g = c.getContext('2d')!;
    const bg = dark ? '#111111' : '#ffffff';
    const fg = dark ? '#f2f2f2' : '#111111';
    const grid = dark ? '#333333' : '#dddddd';
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = fg;
    g.font = 'bold 22px sans-serif';
    g.textAlign = 'left';
    if (title) g.fillText(title, 24, 36);
    if (!series.length) {
      g.font = '16px sans-serif';
      g.fillText('No numeric columns to draw. Pick other columns.', 24, 80);
      return;
    }
    const labels = data.body.map((r) => r[labelCol] ?? '');
    const vals = series.map((k) => data.body.map((r) => num(r[k])));
    const top = title ? 56 : 24;
    const legendH = series.length > 1 || kind === 'pie' ? 28 : 0;
    const L = kind === 'hbar' ? 110 : 64;
    const R = 24;
    const B = kind === 'hbar' ? 40 : 56;
    const area = { x: L, y: top + legendH, w: w - L - R, h: h - top - legendH - B };
    g.font = '13px sans-serif';

    const legend = (names: string[]) => {
      let x = 24;
      names.forEach((n, i) => {
        g.fillStyle = PALETTE[i % PALETTE.length];
        g.fillRect(x, top + 4, 14, 14);
        g.fillStyle = fg;
        g.textAlign = 'left';
        g.fillText(n, x + 20, top + 16);
        x += 40 + g.measureText(n).width;
      });
    };

    if (kind === 'pie') {
      const v = vals[0];
      const total = v.reduce((a, b) => a + Math.max(0, b), 0) || 1;
      legend(labels.slice(0, 12));
      const cx = w / 2;
      const cy = area.y + area.h / 2;
      const r = Math.min(area.w, area.h) / 2 - 10;
      let a0 = -Math.PI / 2;
      v.forEach((x, i) => {
        const a1 = a0 + (Math.max(0, x) / total) * Math.PI * 2;
        g.beginPath();
        g.moveTo(cx, cy);
        g.arc(cx, cy, r, a0, a1);
        g.closePath();
        g.fillStyle = PALETTE[i % PALETTE.length];
        g.fill();
        g.strokeStyle = bg;
        g.lineWidth = 2;
        g.stroke();
        const mid = (a0 + a1) / 2;
        if ((x / total) > 0.04) {
          g.fillStyle = '#111';
          g.textAlign = 'center';
          g.fillText(`${Math.round((x / total) * 100)}%`, cx + Math.cos(mid) * r * 0.65, cy + Math.sin(mid) * r * 0.65 + 4);
        }
        a0 = a1;
      });
      g.fillStyle = fg;
      g.textAlign = 'center';
      g.fillText(`${data.head[series[0]]}`, cx, h - 14);
      return;
    }

    if (series.length > 1) legend(series.map((k) => data.head[k]));
    const stacked = stack && (kind === 'bar' || kind === 'area' || kind === 'hbar');
    const sums = labels.map((_, i) => vals.reduce((a, s) => a + Math.max(0, s[i]), 0));
    const maxV = nice(Math.max(1e-9, stacked ? Math.max(...sums) : Math.max(...vals.flat(), 0)));
    const minV = Math.min(0, ...vals.flat());
    const lo = minV < 0 ? -nice(-minV) : 0;
    const span = maxV - lo;

    g.strokeStyle = grid;
    g.fillStyle = fg;
    g.lineWidth = 1;
    const ticks = 5;
    if (kind === 'hbar') {
      for (let t = 0; t <= ticks; t++) {
        const x = area.x + (area.w * t) / ticks;
        g.beginPath(); g.moveTo(x, area.y); g.lineTo(x, area.y + area.h); g.stroke();
        g.textAlign = 'center';
        g.fillText(String(Math.round((lo + (span * t) / ticks) * 100) / 100), x, area.y + area.h + 18);
      }
      const band = area.h / labels.length;
      labels.forEach((lb, i) => {
        g.textAlign = 'right';
        g.fillStyle = fg;
        g.fillText(lb.length > 14 ? lb.slice(0, 13) + '…' : lb, area.x - 8, area.y + band * i + band / 2 + 4);
        const bh = (band * 0.7) / (stacked ? 1 : series.length);
        let acc = 0;
        series.forEach((_, si) => {
          const x0 = area.x + ((stacked ? acc : Math.min(0, vals[si][i]) - lo) / span) * area.w;
          const len = (Math.abs(vals[si][i]) / span) * area.w;
          g.fillStyle = PALETTE[si % PALETTE.length];
          g.fillRect(stacked ? x0 : area.x + ((Math.min(0, vals[si][i]) - lo) / span) * area.w, area.y + band * i + band * 0.15 + (stacked ? 0 : bh * si), len, bh);
          acc += stacked ? (Math.max(0, vals[si][i]) / span) * 0 + Math.max(0, vals[si][i]) : 0;
        });
      });
    } else {
      for (let t = 0; t <= ticks; t++) {
        const y = area.y + area.h - (area.h * t) / ticks;
        g.strokeStyle = grid;
        g.beginPath(); g.moveTo(area.x, y); g.lineTo(area.x + area.w, y); g.stroke();
        g.fillStyle = fg;
        g.textAlign = 'right';
        g.fillText(String(Math.round((lo + (span * t) / ticks) * 100) / 100), area.x - 8, y + 4);
      }
      const n = labels.length;
      const band = area.w / n;
      const yOf = (v: number) => area.y + area.h - ((v - lo) / span) * area.h;
      labels.forEach((lb, i) => {
        g.fillStyle = fg;
        g.textAlign = 'center';
        const lab = lb.length > 10 ? lb.slice(0, 9) + '…' : lb;
        if (n <= 24 || i % Math.ceil(n / 24) === 0) g.fillText(lab, area.x + band * i + band / 2, area.y + area.h + 20);
      });
      if (kind === 'bar') {
        labels.forEach((_, i) => {
          const bw = (band * 0.72) / (stacked ? 1 : series.length);
          let acc = 0;
          series.forEach((_s, si) => {
            const v = vals[si][i];
            g.fillStyle = PALETTE[si % PALETTE.length];
            const x = area.x + band * i + band * 0.14 + (stacked ? 0 : bw * si);
            if (stacked) {
              g.fillRect(x, yOf(acc + Math.max(0, v)), bw, yOf(acc) - yOf(acc + Math.max(0, v)));
              acc += Math.max(0, v);
            } else g.fillRect(x, Math.min(yOf(v), yOf(0)), bw, Math.abs(yOf(v) - yOf(0)));
          });
        });
      } else {
        const acc = labels.map(() => 0);
        series.forEach((_s, si) => {
          const pts = labels.map((_, i) => {
            const base = stacked ? acc[i] : 0;
            return [area.x + band * i + band / 2, yOf(base + vals[si][i])] as [number, number];
          });
          const bases = labels.map((_, i) => (stacked ? acc[i] : 0));
          g.strokeStyle = PALETTE[si % PALETTE.length];
          g.lineWidth = 3;
          g.beginPath();
          pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
          g.stroke();
          if (kind === 'area') {
            g.globalAlpha = 0.35;
            g.fillStyle = PALETTE[si % PALETTE.length];
            g.beginPath();
            pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
            for (let i = pts.length - 1; i >= 0; i--) g.lineTo(pts[i][0], yOf(bases[i] || lo));
            g.closePath();
            g.fill();
            g.globalAlpha = 1;
          }
          g.fillStyle = PALETTE[si % PALETTE.length];
          if (kind === 'line') pts.forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill(); });
          if (stacked) vals[si].forEach((v, i) => (acc[i] += v));
        });
      }
    }
    g.strokeStyle = fg;
    g.lineWidth = 1.5;
    g.beginPath();
    if (kind === 'hbar') { g.moveTo(area.x, area.y); g.lineTo(area.x, area.y + area.h); } else { g.moveTo(area.x, area.y + area.h - ((0 - lo) / span) * area.h); g.lineTo(area.x + area.w, area.y + area.h - ((0 - lo) / span) * area.h); }
    g.stroke();
  }, [data, kind, title, dark, w, h, stack, labelCol, series.join(','), labelCol]);

  const save = () => canvas.current?.toBlob((b) => b && downloadBlob(b, 'chart.png'), 'image/png');

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <div className="space-y-3">
        <label className="jk-label block">CSV (first row is the header)</label>
        <textarea rows={10} value={text} onChange={(e) => setText(e.target.value)} className="jk-textarea font-mono text-sm" spellCheck={false} />
        <ErrorBox message={data.error} />
        <div className="grid grid-cols-2 gap-3">
          <label className="block"><span className="jk-label mb-1.5 block">Chart</span>
            <select className="jk-select" value={kind} onChange={(e) => setKind(e.target.value as Kind)}>
              <option value="bar">Bars</option><option value="hbar">Horizontal bars</option><option value="line">Line</option><option value="area">Area</option><option value="pie">Pie</option>
            </select></label>
          <label className="block"><span className="jk-label mb-1.5 block">Labels from</span>
            <select className="jk-select" value={labelCol} onChange={(e) => { setLabelCol(Number(e.target.value)); setSel([]); }}>
              {data.head.map((hd, k) => <option key={k} value={k}>{hd || `Column ${k + 1}`}</option>)}
            </select></label>
          <label className="block col-span-2"><span className="jk-label mb-1.5 block">Title</span><input className="jk-input" value={title} onChange={(e) => setTitle(e.target.value)} /></label>
          <label className="block"><span className="jk-label mb-1.5 block">Width: {w}px</span><input type="range" min={400} max={1600} step={50} value={w} onChange={(e) => setW(Number(e.target.value))} className="w-full accent-[var(--papaya)]" /></label>
          <label className="block"><span className="jk-label mb-1.5 block">Height: {h}px</span><input type="range" min={300} max={1000} step={50} value={h} onChange={(e) => setH(Number(e.target.value))} className="w-full accent-[var(--papaya)]" /></label>
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          {numericCols.map((k) => (
            <label key={k} className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold">
              <input type="checkbox" checked={series.includes(k)} onChange={(e) => setSel(e.target.checked ? [...series, k] : series.filter((x) => x !== k))} className="size-4 accent-[var(--papaya)]" />
              {data.head[k]}
            </label>
          ))}
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold"><input type="checkbox" checked={stack} onChange={(e) => setStack(e.target.checked)} className="size-4 accent-[var(--papaya)]" /> Stack series</label>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold"><input type="checkbox" checked={dark} onChange={(e) => setDark(e.target.checked)} className="size-4 accent-[var(--papaya)]" /> Dark chart</label>
        </div>
      </div>
      <div className="space-y-3">
        <div className="overflow-auto border border-[var(--line-soft)]"><canvas ref={canvas} className="block max-w-full" style={{ width: '100%', height: 'auto', aspectRatio: `${w} / ${h}` }} aria-label="Chart preview" role="img" /></div>
        <button type="button" className="jk-btn jk-btn-primary" onClick={save}>Download PNG</button>
      </div>
    </div>
  );
}
