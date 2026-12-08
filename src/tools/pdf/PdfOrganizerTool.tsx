import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Copy, RotateCw, Trash2, Undo2 } from 'lucide-react';
import { PageThumb, errorText, pagesFrom, savePdf, usePdfDoc, useSinglePdf } from '../../components/pdf';
import { Busy, DownloadButton, ErrorBox, InfoBox } from '../../components/ui';
import { assemblePages } from '../../lib/pdfops';

type Preset = 'organize' | 'reorder' | 'delete' | 'duplicate' | 'reverse' | 'odd-even' | 'remove-range';

interface Item {
  key: string;
  index: number;
  rotate: number;
  selected: boolean;
}

const HELP: Record<Preset, string> = {
  organize: 'Move, rotate, copy or delete pages, then save.',
  reorder: 'Drag pages, or use the arrows, to put them in a new order.',
  delete: 'Click pages to select them, then Delete selected.',
  duplicate: 'Click the copy button on any page to repeat it.',
  reverse: 'The pages are already reversed. Save to get the new file.',
  'odd-even': 'Keep only the odd or only the even pages.',
  'remove-range': 'Type the pages to remove, for example 2-4, 7.',
};

export default function PdfOrganizerTool({ preset = 'organize' }: { preset?: Preset }) {
  const { pdf, zone } = useSinglePdf();
  const { doc, error: docError } = usePdfDoc(pdf?.bytes);
  const [items, setItems] = useState<Item[]>([]);
  const [range, setRange] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [dragFrom, setDragFrom] = useState<number | null>(null);

  const initial = (n: number): Item[] => {
    const list = Array.from({ length: n }, (_, i) => ({ key: `p${i}`, index: i, rotate: 0, selected: false }));
    return preset === 'reverse' ? list.reverse() : list;
  };

  useEffect(() => {
    setItems(pdf ? initial(pdf.pages) : []);
    setError('');
  }, [pdf]); // eslint-disable-line react-hooks/exhaustive-deps

  const update = (i: number, patch: Partial<Item>) => setItems((p) => p.map((it, k) => (k === i ? { ...it, ...patch } : it)));
  const move = (from: number, to: number) =>
    setItems((p) => {
      if (to < 0 || to >= p.length || from === to) return p;
      const c = [...p];
      const [x] = c.splice(from, 1);
      c.splice(to, 0, x);
      return c;
    });
  const duplicate = (i: number) => setItems((p) => [...p.slice(0, i + 1), { ...p[i], key: `${p[i].key}-${Date.now()}-${p.length}`, selected: false }, ...p.slice(i + 1)]);

  const keepParity = (odd: boolean) => {
    if (!pdf) return;
    setItems(initial(pdf.pages).filter((it) => (it.index % 2 === 0) === odd));
  };

  const removeRange = () => {
    if (!pdf) return;
    setError('');
    try {
      if (!range.trim()) throw new Error('Type the pages to remove first.');
      const gone = new Set(pagesFrom(range, pdf.pages));
      setItems((p) => p.filter((it) => !gone.has(it.index)));
    } catch (e) {
      setError(errorText(e));
    }
  };

  const save = async () => {
    if (!pdf) return;
    setBusy(true);
    setError('');
    try {
      savePdf(await assemblePages(pdf.bytes, items.map((it) => ({ index: it.index, rotate: it.rotate }))), `${pdf.name}-${preset}`);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const selected = items.filter((i) => i.selected).length;

  return (
    <div className="space-y-5">
      {zone}
      <ErrorBox message={error || docError} />
      {doc && pdf && (
        <>
          <InfoBox>{HELP[preset]}</InfoBox>
          <div className="flex flex-wrap items-end gap-3">
            {preset === 'odd-even' && (
              <>
                <button type="button" className="jk-btn" onClick={() => keepParity(true)}><span>Keep odd pages</span></button>
                <button type="button" className="jk-btn" onClick={() => keepParity(false)}><span>Keep even pages</span></button>
              </>
            )}
            {preset === 'remove-range' && (
              <>
                <input className="jk-input !w-48" value={range} onChange={(e) => setRange(e.target.value)} placeholder="2-4, 7" aria-label="Pages to remove" />
                <button type="button" className="jk-btn" onClick={removeRange}><span>Remove these pages</span></button>
              </>
            )}
            <button type="button" className="jk-btn" onClick={() => setItems((p) => p.filter((i) => !i.selected))} disabled={selected === 0}>
              <Trash2 className="size-4" />
              <span>Delete selected ({selected})</span>
            </button>
            <button type="button" className="jk-btn" onClick={() => setItems((p) => [...p].reverse())}><span>Reverse order</span></button>
            <button type="button" className="jk-btn" onClick={() => setItems((p) => p.map((i) => ({ ...i, rotate: (i.rotate + 90) % 360 })))}><span>Rotate all</span></button>
            <button type="button" className="jk-btn" onClick={() => setItems(initial(pdf.pages))}>
              <Undo2 className="size-4" />
              <span>Start over</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {items.map((it, i) => (
              <div
                key={it.key}
                draggable
                onDragStart={() => setDragFrom(i)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragFrom !== null) move(dragFrom, i);
                  setDragFrom(null);
                }}
                className={`jk-card-flat space-y-1.5 border p-2 ${it.selected ? 'border-[var(--papaya)] !bg-[var(--surface-hover)]' : 'border-transparent'}`}
              >
                <button type="button" className="block w-full" onClick={() => update(i, { selected: !it.selected })} aria-pressed={it.selected} aria-label={`Select page ${it.index + 1}`}>
                  <PageThumb doc={doc} page={it.index + 1} rotate={it.rotate} />
                </button>
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono text-[11px] font-bold">{it.index + 1}</span>
                  <button type="button" className="jk-btn !p-1" onClick={() => move(i, i - 1)} disabled={i === 0} aria-label="Move earlier"><ArrowLeft className="size-3.5" /></button>
                  <button type="button" className="jk-btn !p-1" onClick={() => move(i, i + 1)} disabled={i === items.length - 1} aria-label="Move later"><ArrowRight className="size-3.5" /></button>
                  <button type="button" className="jk-btn !p-1" onClick={() => update(i, { rotate: (it.rotate + 90) % 360 })} aria-label="Rotate page"><RotateCw className="size-3.5" /></button>
                  <button type="button" className="jk-btn !p-1" onClick={() => duplicate(i)} aria-label="Copy page"><Copy className="size-3.5" /></button>
                  <button type="button" className="jk-btn !p-1" onClick={() => setItems((p) => p.filter((_, k) => k !== i))} aria-label="Delete page"><Trash2 className="size-3.5" /></button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <DownloadButton onClick={save} disabled={items.length === 0} label={`Save PDF (${items.length} pages)`} />
            <Busy on={busy} label="Building PDF…" />
          </div>
        </>
      )}
    </div>
  );
}
