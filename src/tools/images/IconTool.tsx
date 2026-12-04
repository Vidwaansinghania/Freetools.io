import { useState } from 'react';
import { CheckField, ColorField, DownloadButton, ErrorBox, Grid, NumberField, PreviewCanvas, RangeField, SelectField, TextField, Busy, useRendered, useSingleImage } from '../../components/ui';
import { canvasToBlob, ctxOf, makeCanvas, zipFiles } from '../../lib/imageio';
import { downloadBlob } from '../../lib/format';

type Kind = 'favicon' | 'app-icon' | 'ico' | 'text';

const FAVICON_SIZES = [16, 32, 48, 64, 96, 128, 180, 192, 256, 512];
const APP_SIZES: { name: string; size: number }[] = [
  { name: 'ios/icon-1024', size: 1024 },
  { name: 'ios/icon-180', size: 180 },
  { name: 'ios/icon-167', size: 167 },
  { name: 'ios/icon-152', size: 152 },
  { name: 'ios/icon-120', size: 120 },
  { name: 'ios/icon-87', size: 87 },
  { name: 'ios/icon-80', size: 80 },
  { name: 'ios/icon-60', size: 60 },
  { name: 'ios/icon-40', size: 40 },
  { name: 'android/mipmap-xxxhdpi/ic_launcher', size: 192 },
  { name: 'android/mipmap-xxhdpi/ic_launcher', size: 144 },
  { name: 'android/mipmap-xhdpi/ic_launcher', size: 96 },
  { name: 'android/mipmap-hdpi/ic_launcher', size: 72 },
  { name: 'android/mipmap-mdpi/ic_launcher', size: 48 },
  { name: 'android/play-store-512', size: 512 },
  { name: 'pwa/icon-512', size: 512 },
  { name: 'pwa/icon-192', size: 192 },
];

/** Build an .ico file that holds PNG-encoded images (supported by every modern browser and Windows). */
export async function buildIco(canvas: HTMLCanvasElement, sizes: number[]): Promise<Blob> {
  const pngs: { size: number; data: Uint8Array }[] = [];
  for (const s of sizes) {
    const c = makeCanvas(s, s);
    const ctx = ctxOf(c);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(canvas, 0, 0, s, s);
    pngs.push({ size: s, data: new Uint8Array(await (await canvasToBlob(c, 'image/png')).arrayBuffer()) });
  }
  const headerLen = 6 + 16 * pngs.length;
  const total = headerLen + pngs.reduce((a, p) => a + p.data.length, 0);
  const buf = new Uint8Array(total);
  const dv = new DataView(buf.buffer);
  dv.setUint16(0, 0, true);
  dv.setUint16(2, 1, true);
  dv.setUint16(4, pngs.length, true);
  let offset = headerLen;
  pngs.forEach((p, i) => {
    const o = 6 + i * 16;
    buf[o] = p.size >= 256 ? 0 : p.size;
    buf[o + 1] = p.size >= 256 ? 0 : p.size;
    dv.setUint16(o + 4, 1, true);
    dv.setUint16(o + 6, 32, true);
    dv.setUint32(o + 8, p.data.length, true);
    dv.setUint32(o + 12, offset, true);
    buf.set(p.data, offset);
    offset += p.data.length;
  });
  return new Blob([buf], { type: 'image/x-icon' });
}

function squareFrom(src: ImageBitmap | HTMLCanvasElement, size: number, fit: 'cover' | 'contain', bg: string | null, radius: number): HTMLCanvasElement {
  const c = makeCanvas(size, size);
  const ctx = ctxOf(c);
  ctx.imageSmoothingQuality = 'high';
  if (radius > 0) {
    const r = (radius / 100) * size * 0.5;
    ctx.beginPath();
    ctx.roundRect(0, 0, size, size, r);
    ctx.clip();
  }
  if (bg) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);
  }
  const k = fit === 'cover' ? Math.max(size / src.width, size / src.height) : Math.min(size / src.width, size / src.height);
  const w = src.width * k;
  const h = src.height * k;
  ctx.drawImage(src, (size - w) / 2, (size - h) / 2, w, h);
  return c;
}

function textIcon(size: number, text: string, bg: string, fg: string, shape: string, font: string): HTMLCanvasElement {
  const c = makeCanvas(size, size);
  const ctx = ctxOf(c);
  ctx.fillStyle = bg;
  if (shape === 'circle') {
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (shape === 'rounded') {
    ctx.beginPath();
    ctx.roundRect(0, 0, size, size, size * 0.22);
    ctx.fill();
  } else ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = fg;
  const chars = Array.from(text).slice(0, 2).join('');
  ctx.font = `bold ${Math.round(size * (Array.from(chars).length > 1 ? 0.5 : 0.62))}px ${font}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(chars, size / 2, size / 2 + size * 0.04);
  return c;
}

export default function IconTool({ kind }: { kind: Kind }) {
  const { img, error, zone } = useSingleImage('Drop a square-ish logo or picture. It is centered and resized for each icon size.');
  const [fit, setFit] = useState<'cover' | 'contain'>('cover');
  const [bg, setBg] = useState('#ffffff');
  const [useBg, setUseBg] = useState(false);
  const [radius, setRadius] = useState(0);
  const [sizes, setSizes] = useState<number[]>([16, 32, 48, 256]);
  const [text, setText] = useState('F');
  const [tbg, setTbg] = useState('#ff8000');
  const [tfg, setTfg] = useState('#000000');
  const [shape, setShape] = useState('rounded');
  const [busy, setBusy] = useState(false);

  const source = (): HTMLCanvasElement | null => {
    if (kind === 'text') return textIcon(512, text || '?', tbg, tfg, shape, 'system-ui, "Segoe UI Emoji", "Apple Color Emoji", sans-serif');
    if (!img) return null;
    return squareFrom(img.bitmap, 512, fit, useBg ? bg : null, radius);
  };
  const { out, err } = useRendered(source, [kind, img, fit, bg, useBg, radius, text, tbg, tfg, shape]);

  const toggle = (s: number) => setSizes((p) => (p.includes(s) ? p.filter((x) => x !== s) : [...p, s].sort((a, b) => a - b)));

  const build = async () => {
    const base = source();
    if (!base) return;
    setBusy(true);
    try {
      if (kind === 'ico') {
        downloadBlob(await buildIco(base, sizes.length ? sizes : [32]), 'favicon.ico');
      } else if (kind === 'text') {
        const entries = [{ name: 'favicon.ico', blob: await buildIco(base, [16, 32, 48]) }];
        for (const s of [16, 32, 180, 192, 512]) entries.push({ name: `icon-${s}.png`, blob: await canvasToBlob(squareFrom(base, s, 'contain', null, 0), 'image/png') });
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="${shape === 'circle' ? 50 : shape === 'rounded' ? 22 : 0}" fill="${tbg}"/><text x="50" y="50" font-size="62" font-family="system-ui,sans-serif" font-weight="bold" text-anchor="middle" dominant-baseline="central" fill="${tfg}">${text.replace(/[<&>]/g, '')}</text></svg>`;
        entries.push({ name: 'favicon.svg', blob: new Blob([svg], { type: 'image/svg+xml' }) });
        downloadBlob(await zipFiles(entries), 'favicon-pack.zip');
      } else if (kind === 'favicon') {
        const entries: { name: string; blob: Blob }[] = [{ name: 'favicon.ico', blob: await buildIco(base, [16, 32, 48]) }];
        for (const s of FAVICON_SIZES) entries.push({ name: `favicon-${s}x${s}.png`, blob: await canvasToBlob(squareFrom(base, s, 'contain', null, 0), 'image/png') });
        const html = `<link rel="icon" href="/favicon.ico" sizes="48x48">\n<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">\n<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">\n<link rel="apple-touch-icon" sizes="180x180" href="/favicon-180x180.png">\n`;
        entries.push({ name: 'head-snippet.html', blob: new Blob([html], { type: 'text/html' }) });
        downloadBlob(await zipFiles(entries), 'favicon-pack.zip');
      } else {
        const entries: { name: string; blob: Blob }[] = [];
        for (const a of APP_SIZES) entries.push({ name: `${a.name}.png`, blob: await canvasToBlob(squareFrom(base, a.size, 'contain', null, 0), 'image/png') });
        downloadBlob(await zipFiles(entries), 'app-icons.zip');
      }
    } finally {
      setBusy(false);
    }
  };

  const label =
    kind === 'ico' ? 'Download .ico' : kind === 'app-icon' ? 'Download all app icon sizes (ZIP)' : kind === 'text' ? 'Download favicon pack (ZIP)' : 'Download favicon pack (ZIP)';
  const ready = kind === 'text' || Boolean(img);

  return (
    <div className="space-y-5">
      {kind !== 'text' && zone}
      <ErrorBox message={error || err} />
      {ready && (
        <>
          <Grid cols={3}>
            {kind === 'text' ? (
              <>
                <TextField label="Letter or emoji (1-2 characters)" value={text} onChange={setText} />
                <ColorField label="Background" value={tbg} onChange={setTbg} />
                <ColorField label="Text color" value={tfg} onChange={setTfg} />
                <SelectField label="Shape" value={shape} onChange={setShape} options={[{ value: 'rounded', label: 'Rounded square' }, { value: 'circle', label: 'Circle' }, { value: 'square', label: 'Square' }]} />
              </>
            ) : (
              <>
                <SelectField label="Fit" value={fit} onChange={setFit} options={[{ value: 'cover', label: 'Fill (crop the edges)' }, { value: 'contain', label: 'Fit inside (keep all)' }]} />
                <div className="flex items-end gap-3 pb-2">
                  <CheckField label="Solid background" checked={useBg} onChange={setUseBg} />
                </div>
                {useBg && <ColorField label="Background color" value={bg} onChange={setBg} />}
                <RangeField label="Rounded corners" value={radius} min={0} max={100} unit="%" onChange={setRadius} />
              </>
            )}
          </Grid>
          {kind === 'ico' && (
            <div>
              <div className="jk-label mb-1.5">Sizes inside the .ico</div>
              <div className="flex flex-wrap gap-3">
                {[16, 24, 32, 48, 64, 128, 256].map((s) => (
                  <CheckField key={s} label={`${s}px`} checked={sizes.includes(s)} onChange={() => toggle(s)} />
                ))}
              </div>
            </div>
          )}
          <div className="max-w-xs">
            <PreviewCanvas source={out} />
          </div>
          <div className="flex items-center gap-3">
            <DownloadButton onClick={build} label={label} />
            <Busy on={busy} label="Building files…" />
          </div>
        </>
      )}
    </div>
  );
}

export { NumberField };
