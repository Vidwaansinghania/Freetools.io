import { useMemo, useState } from 'react';
import { CopyButton } from '../../components/CopyButton';
import { CheckField, DownloadButton, ErrorBox, Grid, NumberField, SelectField, useSingleImage } from '../../components/ui';
import { ctxOf, makeCanvas } from '../../lib/imageio';
import { downloadText } from '../../lib/format';

const SETS: Record<string, string> = {
  standard: '@%#*+=-:. ',
  detailed: "$@B%8&WM#*oahkbdpqwmZO0QLCJUYXzcvunxrjft/\\|()1{}[]?-_+~<>i!lI;:,\"^`'. ",
  blocks: '█▓▒░ ',
  simple: '#. ',
};

export default function AsciiTool() {
  const { img, error, zone } = useSingleImage();
  const [cols, setCols] = useState(100);
  const [set, setSet] = useState('standard');
  const [invert, setInvert] = useState(false);

  const text = useMemo(() => {
    if (!img) return '';
    const w = cols;
    const h = Math.max(1, Math.round((img.bitmap.height / img.bitmap.width) * w * 0.5));
    const c = makeCanvas(w, h);
    const ctx = ctxOf(c);
    ctx.drawImage(img.bitmap, 0, 0, w, h);
    const d = ctx.getImageData(0, 0, w, h).data;
    const chars = SETS[set];
    let out = '';
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const a = d[i + 3] / 255;
        let l = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
        l = l * a + (1 - a);
        if (invert) l = 1 - l;
        out += chars[Math.min(chars.length - 1, Math.floor(l * chars.length))];
      }
      out += '\n';
    }
    return out;
  }, [img, cols, set, invert]);

  return (
    <div className="space-y-5">
      {zone}
      <ErrorBox message={error} />
      {img && (
        <>
          <Grid cols={3}>
            <NumberField label="Characters per line" value={cols} min={20} max={300} onChange={setCols} />
            <SelectField label="Character set" value={set} onChange={setSet} options={[{ value: 'standard', label: 'Standard' }, { value: 'detailed', label: 'Detailed' }, { value: 'blocks', label: 'Blocks' }, { value: 'simple', label: 'Simple' }]} />
            <div className="flex items-end pb-2">
              <CheckField label="Invert (for dark text on light pages)" checked={invert} onChange={setInvert} />
            </div>
          </Grid>
          <pre className="max-h-[60vh] overflow-auto border border-[var(--line-soft)] bg-[var(--paper-2)] p-3 font-mono text-[6px] leading-[6px]">{text}</pre>
          <div className="flex gap-3">
            <CopyButton text={text} label="Copy text" />
            <DownloadButton onClick={() => downloadText(text, 'ascii-art.txt')} label="Download .txt" />
          </div>
        </>
      )}
    </div>
  );
}
