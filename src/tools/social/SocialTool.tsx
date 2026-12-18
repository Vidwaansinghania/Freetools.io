import { useEffect, useRef, useState } from 'react';
import { FileDropZone } from '../../components/FileDropZone';
import { downloadBlob } from '../../lib/format';

type Mode = 'maker' | 'resize' | 'profile';

const SIZES: [string, number, number][] = [
  ['Instagram post (1080 x 1080)', 1080, 1080], ['Instagram portrait (1080 x 1350)', 1080, 1350], ['Instagram story or reel (1080 x 1920)', 1080, 1920],
  ['X post image (1600 x 900)', 1600, 900], ['X header (1500 x 500)', 1500, 500], ['LinkedIn post (1200 x 627)', 1200, 627], ['LinkedIn banner (1584 x 396)', 1584, 396],
  ['Facebook post (1200 x 630)', 1200, 630], ['Facebook cover (820 x 312)', 820, 312], ['YouTube thumbnail (1280 x 720)', 1280, 720], ['YouTube banner (2560 x 1440)', 2560, 1440],
  ['Pinterest pin (1000 x 1500)', 1000, 1500], ['Open Graph link preview (1200 x 630)', 1200, 630], ['Square profile (800 x 800)', 800, 800],
];

const FONTS: [string, string][] = [
  ['system-ui, "Segoe UI", Roboto, sans-serif', 'System sans'], ['Georgia, "Times New Roman", serif', 'Serif'], ['Impact, "Arial Black", sans-serif', 'Impact'],
  ['"Trebuchet MS", sans-serif', 'Trebuchet'], ['ui-monospace, Consolas, monospace', 'Monospace'], ['"Albert Sans Variable", system-ui, sans-serif', 'Albert Sans'], ['"Tenor Sans", Georgia, serif', 'Tenor Sans'],
];

function wrap(g: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const t = line ? `${line} ${word}` : word;
      if (g.measureText(t).width > maxW && line) {
        out.push(line);
        line = word;
      } else line = t;
    }
    out.push(line);
  }
  return out;
}

function cover(g: CanvasRenderingContext2D, img: ImageBitmap, W: number, H: number, zoom = 1, ox = 0, oy = 0) {
  const k = Math.max(W / img.width, H / img.height) * zoom;
  const w = img.width * k;
  const h = img.height * k;
  g.drawImage(img, (W - w) / 2 + ox * (w - W) / 2, (H - h) / 2 + oy * (h - H) / 2, w, h);
}

export default function SocialTool({ w, h, mode = 'maker', title: defTitle }: { w?: number; h?: number; mode?: Mode; title?: string }) {
  const fixed = w !== undefined && h !== undefined;
  const [size, setSize] = useState<[number, number]>(fixed ? [w!, h!] : mode === 'profile' ? [800, 800] : [1080, 1080]);
  const [W, H] = size;
  const [text, setText] = useState(defTitle ?? 'Your headline goes here');
  const [sub, setSub] = useState('A short line underneath');
  const [font, setFont] = useState(FONTS[0][0]);
  const [weight, setWeight] = useState(800);
  const [fs, setFs] = useState(Math.round(Math.min(W, H) / 9));
  const [align, setAlign] = useState<'left' | 'center'>('left');
  const [fg, setFg] = useState('#ffffff');
  const [bgKind, setBgKind] = useState<'solid' | 'gradient' | 'image'>('gradient');
  const [c1, setC1] = useState('#111827');
  const [c2, setC2] = useState('#374151');
  const [angle, setAngle] = useState(135);
  const [dim, setDim] = useState(45);
  const [handle, setHandle] = useState('@yourname');
  const [accent, setAccent] = useState('#ff4d4d');
  const [img, setImg] = useState<ImageBitmap | null>(null);
  const [fit, setFit] = useState<'cover' | 'contain' | 'stretch'>('cover');
  const [zoom, setZoom] = useState(1);
  const [ox, setOx] = useState(0);
  const [oy, setOy] = useState(0);
  const [shape, setShape] = useState<'circle' | 'rounded' | 'square'>('circle');
  const [bw, setBw] = useState(0);
  const [bc, setBc] = useState('#ff4d4d');
  const [fmt, setFmt] = useState<'png' | 'jpeg'>('png');
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (mode === 'profile' && !fixed) return;
    setFs(Math.round(Math.min(W, H) / 9));
  }, [W, H, mode, fixed]);

  const onFiles = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    try {
      setImg(await createImageBitmap(f));
      if (mode === 'maker') setBgKind('image');
    } catch {
      /* not an image */
    }
  };

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    c.width = W;
    c.height = H;
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, W, H);

    if (mode === 'profile') {
      g.fillStyle = c1;
      g.fillRect(0, 0, W, H);
      g.save();
      const r = shape === 'circle' ? W / 2 : shape === 'rounded' ? W * 0.18 : 0;
      g.beginPath();
      g.roundRect(0, 0, W, H, r);
      g.clip();
      g.fillStyle = c1;
      g.fillRect(0, 0, W, H);
      if (img) cover(g, img, W, H, zoom, ox, oy);
      else {
        g.fillStyle = c2;
        g.font = `bold ${W / 3}px system-ui`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('?', W / 2, H / 2);
      }
      g.restore();
      if (bw > 0) {
        g.strokeStyle = bc;
        g.lineWidth = bw * 2;
        g.beginPath();
        g.roundRect(0, 0, W, H, shape === 'circle' ? W / 2 : shape === 'rounded' ? W * 0.18 : 0);
        g.save();
        g.clip();
        g.stroke();
        g.restore();
      }
      return;
    }

    if (mode === 'resize') {
      g.fillStyle = c1;
      g.fillRect(0, 0, W, H);
      if (img) {
        if (fit === 'cover') cover(g, img, W, H, zoom, ox, oy);
        else if (fit === 'stretch') g.drawImage(img, 0, 0, W, H);
        else {
          const k = Math.min(W / img.width, H / img.height) * zoom;
          g.drawImage(img, (W - img.width * k) / 2, (H - img.height * k) / 2, img.width * k, img.height * k);
        }
      } else {
        g.fillStyle = c2;
        g.font = `${Math.min(W, H) / 14}px system-ui`;
        g.textAlign = 'center';
        g.fillText('Add a picture to resize', W / 2, H / 2);
      }
      return;
    }

    // maker
    if (bgKind === 'image' && img) {
      cover(g, img, W, H, zoom, ox, oy);
      g.fillStyle = `rgba(0,0,0,${dim / 100})`;
      g.fillRect(0, 0, W, H);
    } else if (bgKind === 'gradient') {
      const a = (angle * Math.PI) / 180;
      const d = Math.abs(W * Math.sin(a)) + Math.abs(H * Math.cos(a));
      const cx = W / 2;
      const cy = H / 2;
      const gr = g.createLinearGradient(cx - (Math.sin(a) * d) / 2, cy + (Math.cos(a) * d) / 2, cx + (Math.sin(a) * d) / 2, cy - (Math.cos(a) * d) / 2);
      gr.addColorStop(0, c1);
      gr.addColorStop(1, c2);
      g.fillStyle = gr;
      g.fillRect(0, 0, W, H);
    } else {
      g.fillStyle = c1;
      g.fillRect(0, 0, W, H);
    }
    const pad = Math.round(Math.min(W, H) * 0.08);
    const maxW = W - pad * 2;
    g.fillStyle = fg;
    g.textBaseline = 'alphabetic';
    g.textAlign = align;
    g.font = `${weight} ${fs}px ${font}`;
    const ls = wrap(g, text, maxW);
    const lh = fs * 1.18;
    const subSize = Math.round(fs * 0.42);
    const subLines = sub.trim() ? (g.font = `400 ${subSize}px ${font}`, wrap(g, sub, maxW)) : [];
    const blockH = ls.length * lh + (subLines.length ? subSize * 0.9 + subLines.length * subSize * 1.35 : 0);
    let y = (H - blockH) / 2 + fs * 0.9;
    const x = align === 'center' ? W / 2 : pad;
    g.font = `${weight} ${fs}px ${font}`;
    ls.forEach((l) => {
      g.fillText(l, x, y);
      y += lh;
    });
    if (subLines.length) {
      g.globalAlpha = 0.85;
      g.font = `400 ${subSize}px ${font}`;
      y += subSize * 0.2;
      subLines.forEach((l) => {
        g.fillText(l, x, y);
        y += subSize * 1.35;
      });
      g.globalAlpha = 1;
    }
    g.fillStyle = accent;
    g.fillRect(align === 'center' ? W / 2 - pad : pad, pad * 0.7, pad * 2, Math.max(4, H / 160));
    if (handle.trim()) {
      g.fillStyle = fg;
      g.globalAlpha = 0.8;
      g.font = `600 ${Math.round(Math.min(W, H) * 0.035)}px ${font}`;
      g.textAlign = align === 'center' ? 'center' : 'left';
      g.fillText(handle, x, H - pad * 0.7);
      g.globalAlpha = 1;
    }
  }, [W, H, mode, text, sub, font, weight, fs, align, fg, bgKind, c1, c2, angle, dim, handle, accent, img, fit, zoom, ox, oy, shape, bw, bc]);

  const save = () => canvas.current?.toBlob((b) => b && downloadBlob(b, `${mode === 'profile' ? 'profile' : 'social'}-${W}x${H}.${fmt === 'png' ? 'png' : 'jpg'}`), fmt === 'png' ? 'image/png' : 'image/jpeg', 0.92);

  const Range = ({ label, value, set, min, max, step = 1 }: { label: string; value: number; set: (n: number) => void; min: number; max: number; step?: number }) => (
    <label className="block"><span className="jk-label mb-1.5 block">{label}: {value}</span><input type="range" min={min} max={max} step={step} value={value} onChange={(e) => set(Number(e.target.value))} className="w-full accent-[var(--papaya)]" /></label>
  );
  const Color = ({ label, value, set }: { label: string; value: string; set: (s: string) => void }) => (
    <label className="block"><span className="jk-label mb-1.5 block">{label}</span><input type="color" value={value} onChange={(e) => set(e.target.value)} className="h-9 w-full cursor-pointer border border-[var(--line-mid)] bg-[var(--field)] p-0.5" /></label>
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <div className="space-y-3">
        {!fixed && mode !== 'profile' && (
          <label className="block"><span className="jk-label mb-1.5 block">Size</span>
            <select className="jk-select" value={`${W}x${H}`} onChange={(e) => { const [a, b] = e.target.value.split('x').map(Number); setSize([a, b]); }}>
              {SIZES.map(([n, a, b]) => <option key={n} value={`${a}x${b}`}>{n}</option>)}
            </select></label>
        )}
        {mode === 'profile' && !fixed && (
          <label className="block"><span className="jk-label mb-1.5 block">Output size</span>
            <select className="jk-select" value={W} onChange={(e) => setSize([Number(e.target.value), Number(e.target.value)])}>{[256, 400, 512, 800, 1080].map((n) => <option key={n} value={n}>{n} x {n}</option>)}</select></label>
        )}

        {(mode === 'resize' || mode === 'profile' || bgKind === 'image') && <FileDropZone accept="image/*" onFiles={onFiles} hint="Choose or drop a picture" />}

        {mode === 'maker' && (
          <>
            <label className="block"><span className="jk-label mb-1.5 block">Headline</span><textarea rows={3} className="jk-textarea" value={text} onChange={(e) => setText(e.target.value)} /></label>
            <label className="block"><span className="jk-label mb-1.5 block">Subtitle</span><input className="jk-input" value={sub} onChange={(e) => setSub(e.target.value)} /></label>
            <label className="block"><span className="jk-label mb-1.5 block">Handle or website</span><input className="jk-input" value={handle} onChange={(e) => setHandle(e.target.value)} /></label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block"><span className="jk-label mb-1.5 block">Font</span><select className="jk-select" value={font} onChange={(e) => setFont(e.target.value)}>{FONTS.map(([f, n]) => <option key={n} value={f}>{n}</option>)}</select></label>
              <label className="block"><span className="jk-label mb-1.5 block">Align</span><select className="jk-select" value={align} onChange={(e) => setAlign(e.target.value as 'left' | 'center')}><option value="left">Left</option><option value="center">Center</option></select></label>
              <Range label="Text size" value={fs} set={setFs} min={20} max={Math.round(Math.max(W, H) / 4)} />
              <Range label="Weight" value={weight} set={setWeight} min={300} max={900} step={100} />
              <Color label="Text color" value={fg} set={setFg} />
              <Color label="Accent bar" value={accent} set={setAccent} />
            </div>
            <label className="block"><span className="jk-label mb-1.5 block">Background</span>
              <select className="jk-select" value={bgKind} onChange={(e) => setBgKind(e.target.value as 'solid' | 'gradient' | 'image')}><option value="solid">Solid color</option><option value="gradient">Gradient</option><option value="image">Your picture</option></select></label>
            <div className="grid grid-cols-2 gap-3">
              {bgKind !== 'image' && <Color label={bgKind === 'solid' ? 'Color' : 'Color A'} value={c1} set={setC1} />}
              {bgKind === 'gradient' && <Color label="Color B" value={c2} set={setC2} />}
              {bgKind === 'gradient' && <Range label="Angle" value={angle} set={setAngle} min={0} max={360} step={5} />}
              {bgKind === 'image' && <Range label="Darken picture (%)" value={dim} set={setDim} min={0} max={90} />}
              {bgKind === 'image' && <Range label="Zoom" value={zoom} set={setZoom} min={1} max={3} step={0.05} />}
            </div>
          </>
        )}

        {mode === 'resize' && (
          <div className="grid grid-cols-2 gap-3">
            <label className="block"><span className="jk-label mb-1.5 block">Fit</span><select className="jk-select" value={fit} onChange={(e) => setFit(e.target.value as 'cover' | 'contain' | 'stretch')}><option value="cover">Fill and crop</option><option value="contain">Fit inside</option><option value="stretch">Stretch</option></select></label>
            <Color label="Background (fit inside)" value={c1} set={setC1} />
            <Range label="Zoom" value={zoom} set={setZoom} min={0.3} max={3} step={0.05} />
            {fit === 'cover' && <Range label="Shift left / right" value={ox} set={setOx} min={-1} max={1} step={0.05} />}
            {fit === 'cover' && <Range label="Shift up / down" value={oy} set={setOy} min={-1} max={1} step={0.05} />}
          </div>
        )}

        {mode === 'profile' && (
          <div className="grid grid-cols-2 gap-3">
            <label className="block"><span className="jk-label mb-1.5 block">Shape</span><select className="jk-select" value={shape} onChange={(e) => setShape(e.target.value as 'circle' | 'rounded' | 'square')}><option value="circle">Circle</option><option value="rounded">Rounded square</option><option value="square">Square</option></select></label>
            <Color label="Background" value={c1} set={setC1} />
            <Range label="Zoom" value={zoom} set={setZoom} min={1} max={3} step={0.05} />
            <Range label="Border" value={bw} set={setBw} min={0} max={Math.round(W / 10)} />
            <Color label="Border color" value={bc} set={setBc} />
            <Range label="Shift left / right" value={ox} set={setOx} min={-1} max={1} step={0.05} />
            <Range label="Shift up / down" value={oy} set={setOy} min={-1} max={1} step={0.05} />
          </div>
        )}
      </div>
      <div className="space-y-3">
        <div className="flex items-start justify-center overflow-auto border border-[var(--line-soft)] bg-[var(--paper-2)] p-3" style={mode === 'profile' ? { backgroundImage: 'repeating-conic-gradient(#8883 0% 25%, transparent 0% 50%)', backgroundSize: '16px 16px' } : undefined}>
          <canvas ref={canvas} className="block h-auto max-h-[640px] max-w-full" aria-label="Preview of the image" role="img" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select className="jk-select w-32" value={fmt} onChange={(e) => setFmt(e.target.value as 'png' | 'jpeg')} aria-label="File type"><option value="png">PNG</option><option value="jpeg">JPG</option></select>
          <button type="button" className="jk-btn jk-btn-primary" onClick={save}>Download {W} x {H}</button>
        </div>
        <p className="text-xs text-[var(--ink-3)]">Everything is drawn in your browser. Check each platform’s current size guide, since they change.</p>
      </div>
    </div>
  );
}
