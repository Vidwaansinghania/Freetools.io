import { useMemo, useState } from 'react';
import { useImageList } from '../../components/ImageList';
import {
  Busy,
  DownloadButton,
  ErrorBox,
  Grid,
  NumberField,
  OutputControls,
  PreviewCanvas,
  SelectField,
  saveCanvas,
  useRendered,
  useSingleImage,
} from '../../components/ui';
import { bitmapToCanvas, ctxOf, encodeCanvas, extFor, makeCanvas, zipFiles, type OutMime } from '../../lib/imageio';
import { downloadBlob } from '../../lib/format';
import { CopyButton } from '../../components/CopyButton';

type Mode = 'split' | 'sprite';

function Splitter() {
  const { img, error, zone } = useSingleImage();
  const [rows, setRows] = useState(2);
  const [cols, setCols] = useState(3);
  const [mime, setMime] = useState<OutMime>('image/png');
  const [quality, setQuality] = useState(92);
  const [busy, setBusy] = useState(false);

  const preview = useMemo(() => (img ? bitmapToCanvas(img.bitmap, 1000) : null), [img]);
  const { out } = useRendered(() => {
    if (!preview) return null;
    const c = makeCanvas(preview.width, preview.height);
    const ctx = ctxOf(c);
    ctx.drawImage(preview, 0, 0);
    ctx.strokeStyle = '#ff8000';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    for (let i = 1; i < cols; i++) {
      ctx.beginPath();
      ctx.moveTo((c.width / cols) * i, 0);
      ctx.lineTo((c.width / cols) * i, c.height);
      ctx.stroke();
    }
    for (let j = 1; j < rows; j++) {
      ctx.beginPath();
      ctx.moveTo(0, (c.height / rows) * j);
      ctx.lineTo(c.width, (c.height / rows) * j);
      ctx.stroke();
    }
    return c;
  }, [preview, rows, cols]);

  const run = async () => {
    if (!img) return;
    setBusy(true);
    try {
      const full = bitmapToCanvas(img.bitmap);
      const entries: { name: string; blob: Blob }[] = [];
      const tw = Math.floor(full.width / cols);
      const th = Math.floor(full.height / rows);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const tile = makeCanvas(tw, th);
          ctxOf(tile).drawImage(full, c * tw, r * th, tw, th, 0, 0, tw, th);
          entries.push({ name: `${img.name}-r${r + 1}c${c + 1}.${extFor(mime)}`, blob: await encodeCanvas(tile, mime, quality / 100) });
        }
      }
      downloadBlob(await zipFiles(entries), `${img.name}-tiles.zip`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {zone}
      <ErrorBox message={error} />
      {img && (
        <>
          <Grid cols={3}>
            <NumberField label="Columns" value={cols} min={1} max={30} onChange={setCols} />
            <NumberField label="Rows" value={rows} min={1} max={30} onChange={setRows} />
            <OutputControls mime={mime} setMime={setMime} quality={quality} setQuality={setQuality} />
          </Grid>
          <PreviewCanvas source={out} />
          <div className="flex items-center gap-3">
            <DownloadButton onClick={run} label={`Download ${rows * cols} tiles as ZIP`} />
            <Busy on={busy} label="Cutting…" />
          </div>
        </>
      )}
    </div>
  );
}

function Sprite() {
  const { items, error, zone, list } = useImageList();
  const [cols, setCols] = useState(4);
  const [pad, setPad] = useState(0);
  const [cell, setCell] = useState<'largest' | 'custom'>('largest');
  const [cw, setCw] = useState(64);
  const [ch, setCh] = useState(64);
  const [mime, setMime] = useState<OutMime>('image/png');
  const [quality, setQuality] = useState(92);

  const { out, err } = useRendered(() => {
    if (items.length === 0) return null;
    const w = cell === 'largest' ? Math.max(...items.map((i) => i.bitmap.width)) : cw;
    const h = cell === 'largest' ? Math.max(...items.map((i) => i.bitmap.height)) : ch;
    const rows = Math.ceil(items.length / cols);
    const c = makeCanvas(cols * (w + pad) + pad, rows * (h + pad) + pad);
    const ctx = ctxOf(c);
    items.forEach((it, i) => {
      const x = pad + (i % cols) * (w + pad);
      const y = pad + Math.floor(i / cols) * (h + pad);
      const k = Math.min(w / it.bitmap.width, h / it.bitmap.height, 1);
      const dw = it.bitmap.width * k;
      const dh = it.bitmap.height * k;
      ctx.drawImage(it.bitmap, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    });
    return c;
  }, [items, cols, pad, cell, cw, ch]);

  const css = useMemo(() => {
    if (items.length === 0) return '';
    const w = cell === 'largest' ? Math.max(...items.map((i) => i.bitmap.width)) : cw;
    const h = cell === 'largest' ? Math.max(...items.map((i) => i.bitmap.height)) : ch;
    return items
      .map((it, i) => {
        const x = pad + (i % cols) * (w + pad);
        const y = pad + Math.floor(i / cols) * (h + pad);
        const cls = it.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `sprite-${i + 1}`;
        return `.${cls} { width: ${w}px; height: ${h}px; background: url(sprites.png) -${x}px -${y}px; }`;
      })
      .join('\n');
  }, [items, cols, pad, cell, cw, ch]);

  return (
    <div className="space-y-5">
      {zone}
      <ErrorBox message={error || err} />
      {list}
      {items.length > 0 && (
        <>
          <Grid cols={3}>
            <NumberField label="Columns" value={cols} min={1} max={30} onChange={setCols} />
            <NumberField label="Padding (px)" value={pad} min={0} max={100} onChange={setPad} />
            <SelectField label="Cell size" value={cell} onChange={setCell} options={[{ value: 'largest', label: 'Largest image' }, { value: 'custom', label: 'Custom' }]} />
            {cell === 'custom' && (
              <>
                <NumberField label="Cell width" value={cw} min={1} max={2000} onChange={setCw} />
                <NumberField label="Cell height" value={ch} min={1} max={2000} onChange={setCh} />
              </>
            )}
            <OutputControls mime={mime} setMime={setMime} quality={quality} setQuality={setQuality} />
          </Grid>
          <PreviewCanvas source={out} />
          <div className="flex flex-wrap gap-3">
            <DownloadButton onClick={() => out && saveCanvas(out, 'sprites', mime, quality)} disabled={!out} label="Download sprite sheet" />
            <CopyButton text={css} label="Copy CSS" />
          </div>
          <textarea readOnly className="jk-textarea h-40 w-full" value={css} />
        </>
      )}
    </div>
  );
}

export default function SplitTool({ mode }: { mode: Mode }) {
  return mode === 'split' ? <Splitter /> : <Sprite />;
}
