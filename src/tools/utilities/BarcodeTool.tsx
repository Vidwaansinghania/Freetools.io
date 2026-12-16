import { useEffect, useMemo, useRef, useState } from 'react';
import { CopyButton } from '../../components/CopyButton';
import { ErrorBox, InfoBox } from '../../components/ui';
import { barcodeSvg, encodeBarcode, type BarcodeKind } from '../../lib/barcode';
import { downloadBlob, downloadText } from '../../lib/format';

const SAMPLE: Record<BarcodeKind, string> = { code128: 'FREETOOLS-2026', ean13: '590123412345', ean8: '9638507', upca: '03600029145' };
const LABEL: Record<BarcodeKind, string> = { code128: 'Code 128', ean13: 'EAN-13', ean8: 'EAN-8', upca: 'UPC-A' };

export default function BarcodeTool({ kind: fixed }: { kind?: BarcodeKind }) {
  const [kind, setKind] = useState<BarcodeKind>(fixed ?? 'code128');
  const [text, setText] = useState(SAMPLE[fixed ?? 'code128']);
  const [module, setModule] = useState(3);
  const [height, setHeight] = useState(100);
  const [fg, setFg] = useState('#000000');
  const [bg, setBg] = useState('#ffffff');
  const [showText, setShowText] = useState(true);
  const img = useRef<HTMLImageElement>(null);

  const result = useMemo(() => {
    try {
      const enc = encodeBarcode(kind, text);
      return { enc, svg: barcodeSvg(enc, { module, height, fg, bg, showText }), error: '' };
    } catch (e) {
      return { enc: null, svg: '', error: e instanceof Error ? e.message : 'Cannot encode that.' };
    }
  }, [kind, text, module, height, fg, bg, showText]);

  useEffect(() => {
    if (img.current) img.current.src = result.svg ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(result.svg)}` : '';
  }, [result.svg]);

  const downloadPng = () => {
    const el = img.current;
    if (!el || !result.svg) return;
    const c = document.createElement('canvas');
    const scale = 2;
    c.width = el.naturalWidth * scale;
    c.height = el.naturalHeight * scale;
    const g = c.getContext('2d')!;
    g.drawImage(el, 0, 0, c.width, c.height);
    c.toBlob((b) => b && downloadBlob(b, `barcode-${kind}.png`), 'image/png');
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-4">
        {!fixed && (
          <label className="block">
            <span className="jk-label mb-1.5 block">Type</span>
            <select className="jk-select" value={kind} onChange={(e) => { const k = e.target.value as BarcodeKind; setKind(k); setText(SAMPLE[k]); }}>
              {(Object.keys(LABEL) as BarcodeKind[]).map((k) => <option key={k} value={k}>{LABEL[k]}</option>)}
            </select>
          </label>
        )}
        <label className="block">
          <span className="jk-label mb-1.5 block">
            {kind === 'code128' ? 'Text or digits' : kind === 'ean13' ? 'First 12 digits (the check digit is added for you)' : kind === 'ean8' ? 'First 7 digits' : 'First 11 digits'}
          </span>
          <input className="jk-input font-mono" value={text} onChange={(e) => setText(e.target.value)} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block"><span className="jk-label mb-1.5 block">Bar width: {module}px</span><input type="range" min={1} max={6} value={module} onChange={(e) => setModule(Number(e.target.value))} className="w-full accent-[var(--papaya)]" /></label>
          <label className="block"><span className="jk-label mb-1.5 block">Height: {height}px</span><input type="range" min={40} max={240} value={height} onChange={(e) => setHeight(Number(e.target.value))} className="w-full accent-[var(--papaya)]" /></label>
          <label className="block"><span className="jk-label mb-1.5 block">Bars</span><input type="color" value={fg} onChange={(e) => setFg(e.target.value)} className="h-9 w-full cursor-pointer border border-[var(--line-mid)] bg-[var(--field)] p-0.5" /></label>
          <label className="block"><span className="jk-label mb-1.5 block">Background</span><input type="color" value={bg} onChange={(e) => setBg(e.target.value)} className="h-9 w-full cursor-pointer border border-[var(--line-mid)] bg-[var(--field)] p-0.5" /></label>
        </div>
        <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold"><input type="checkbox" checked={showText} onChange={(e) => setShowText(e.target.checked)} className="size-4 accent-[var(--papaya)]" /> Show the number under the bars</label>
        <ErrorBox message={result.error} />
        {result.enc?.note && <InfoBox>{result.enc.note}</InfoBox>}
        <p className="text-xs text-[var(--ink-3)]">For anything that will be scanned in a shop, check the printed code with a scanner first. Retail codes need a registered number from GS1.</p>
      </div>
      <div className="space-y-3">
        <div className="flex min-h-48 items-center justify-center overflow-auto border border-[var(--line-soft)] bg-white p-4">
          {result.svg ? <img ref={img} alt={`${LABEL[kind]} barcode for ${result.enc?.text}`} className="max-w-full" /> : <span className="text-sm text-[var(--ink-3)]">Nothing to show yet.</span>}
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="jk-btn jk-btn-primary" disabled={!result.svg} onClick={downloadPng}>Download PNG</button>
          <button type="button" className="jk-btn" disabled={!result.svg} onClick={() => downloadText(result.svg, `barcode-${kind}.svg`, 'image/svg+xml')}>Download SVG</button>
          <CopyButton text={result.enc?.text ?? ''} label="Copy number" />
        </div>
      </div>
    </div>
  );
}
