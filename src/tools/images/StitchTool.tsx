import { useState } from 'react';
import { useImageList } from '../../components/ImageList';
import {
  CheckField,
  ColorField,
  DownloadButton,
  ErrorBox,
  Grid,
  NumberField,
  OutputControls,
  PreviewCanvas,
  SelectField,
  saveCanvas,
  useRendered,
} from '../../components/ui';
import { ctxOf, makeCanvas, type OutMime } from '../../lib/imageio';

type Mode = 'vertical' | 'horizontal' | 'combine' | 'contact';

export default function StitchTool({ mode }: { mode: Mode }) {
  const { items, error, zone, list } = useImageList();
  const [dir, setDir] = useState<'vertical' | 'horizontal'>(mode === 'horizontal' ? 'horizontal' : 'vertical');
  const [gap, setGap] = useState(mode === 'contact' ? 16 : 0);
  const [bg, setBg] = useState('#ffffff');
  const [normalize, setNormalize] = useState(true);
  const [cols, setCols] = useState(4);
  const [thumb, setThumb] = useState(300);
  const [captions, setCaptions] = useState(true);
  const [title, setTitle] = useState('');
  const [mime, setMime] = useState<OutMime>('image/png');
  const [quality, setQuality] = useState(92);

  const build = () => {
    if (items.length === 0) return null;
    if (mode === 'contact') {
      const rows = Math.ceil(items.length / cols);
      const capH = captions ? 28 : 0;
      const titleH = title ? 56 : 0;
      const cw = thumb;
      const ch = thumb + capH;
      const W = cols * cw + (cols + 1) * gap;
      const H = titleH + rows * ch + (rows + 1) * gap;
      const c = makeCanvas(W, H);
      const ctx = ctxOf(c);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
      if (title) {
        ctx.fillStyle = '#000000';
        ctx.font = 'bold 28px sans-serif';
        ctx.textBaseline = 'middle';
        ctx.fillText(title, gap, titleH / 2 + 4);
      }
      items.forEach((it, i) => {
        const x = gap + (i % cols) * (cw + gap);
        const y = titleH + gap + Math.floor(i / cols) * (ch + gap);
        const k = Math.min(cw / it.bitmap.width, thumb / it.bitmap.height);
        const w = it.bitmap.width * k;
        const h = it.bitmap.height * k;
        ctx.drawImage(it.bitmap, x + (cw - w) / 2, y + (thumb - h) / 2, w, h);
        if (captions) {
          ctx.fillStyle = '#333333';
          ctx.font = '13px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          let label = it.name;
          while (ctx.measureText(label).width > cw && label.length > 3) label = label.slice(0, -2);
          ctx.fillText(label === it.name ? label : `${label}…`, x + cw / 2, y + thumb + capH / 2);
          ctx.textAlign = 'left';
        }
      });
      return c;
    }

    const vertical = dir === 'vertical';
    const sized = items.map((it) => {
      let w = it.bitmap.width;
      let h = it.bitmap.height;
      return { it, w, h };
    });
    if (normalize) {
      const ref = vertical ? Math.max(...sized.map((s) => s.w)) : Math.max(...sized.map((s) => s.h));
      sized.forEach((s) => {
        const k = vertical ? ref / s.w : ref / s.h;
        s.w = Math.round(s.w * k);
        s.h = Math.round(s.h * k);
      });
    }
    const W = vertical ? Math.max(...sized.map((s) => s.w)) : sized.reduce((a, s) => a + s.w, 0) + gap * (sized.length - 1);
    const H = vertical ? sized.reduce((a, s) => a + s.h, 0) + gap * (sized.length - 1) : Math.max(...sized.map((s) => s.h));
    const c = makeCanvas(W, H);
    const ctx = ctxOf(c);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    let pos = 0;
    for (const s of sized) {
      if (vertical) {
        ctx.drawImage(s.it.bitmap, (W - s.w) / 2, pos, s.w, s.h);
        pos += s.h + gap;
      } else {
        ctx.drawImage(s.it.bitmap, pos, (H - s.h) / 2, s.w, s.h);
        pos += s.w + gap;
      }
    }
    return c;
  };

  const { out, err } = useRendered(build, [items, mode, dir, gap, bg, normalize, cols, thumb, captions, title]);

  return (
    <div className="space-y-5">
      {zone}
      <ErrorBox message={error || err} />
      {list}
      {items.length > 0 && (
        <>
          <Grid cols={3}>
            {mode === 'combine' && (
              <SelectField label="Layout" value={dir} onChange={setDir} options={[{ value: 'horizontal', label: 'Side by side' }, { value: 'vertical', label: 'Stacked' }]} />
            )}
            <NumberField label="Gap (px)" value={gap} min={0} max={200} onChange={setGap} />
            <ColorField label="Background" value={bg} onChange={setBg} />
            {mode !== 'contact' && <CheckField label="Match sizes (scale to the largest)" checked={normalize} onChange={setNormalize} />}
            {mode === 'contact' && (
              <>
                <NumberField label="Columns" value={cols} min={1} max={12} onChange={setCols} />
                <NumberField label="Thumbnail size (px)" value={thumb} min={60} max={800} onChange={setThumb} />
                <CheckField label="Show file names" checked={captions} onChange={setCaptions} />
                <div>
                  <label className="jk-label mb-1.5 block">Title (optional)</label>
                  <input className="jk-input" value={title} onChange={(e) => setTitle(e.target.value)} />
                </div>
              </>
            )}
            <OutputControls mime={mime} setMime={setMime} quality={quality} setQuality={setQuality} />
          </Grid>
          <PreviewCanvas source={out} checker={false} />
          <DownloadButton onClick={() => out && saveCanvas(out, mode === 'contact' ? 'contact-sheet' : 'stitched', mime, quality)} disabled={!out} label="Download image" />
        </>
      )}
    </div>
  );
}
