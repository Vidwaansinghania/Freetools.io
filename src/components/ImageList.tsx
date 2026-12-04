import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react';
import { FileDropZone } from './FileDropZone';
import { baseName, isImageFile, loadBitmap } from '../lib/imageio';

export interface ListImage {
  id: string;
  name: string;
  bitmap: ImageBitmap;
  url: string;
}

/** Multi-image picker with reorder and remove. Used by stitch, sprite, contact sheet and GIF tools. */
export function useImageList() {
  const [items, setItems] = useState<ListImage[]>([]);
  const [error, setError] = useState('');

  const add = async (files: File[]) => {
    setError('');
    const added: ListImage[] = [];
    for (const f of files.filter(isImageFile)) {
      try {
        const bitmap = await loadBitmap(f);
        added.push({ id: `${f.name}-${Math.random().toString(36).slice(2)}`, name: baseName(f.name), bitmap, url: URL.createObjectURL(f) });
      } catch {
        setError(`Could not read ${f.name}`);
      }
    }
    setItems((prev) => [...prev, ...added]);
  };

  const move = (i: number, d: -1 | 1) =>
    setItems((prev) => {
      const j = i + d;
      if (j < 0 || j >= prev.length) return prev;
      const c = [...prev];
      [c[i], c[j]] = [c[j], c[i]];
      return c;
    });

  const remove = (id: string) =>
    setItems((prev) => {
      const x = prev.find((p) => p.id === id);
      if (x) URL.revokeObjectURL(x.url);
      return prev.filter((p) => p.id !== id);
    });

  const clear = () => {
    items.forEach((i) => URL.revokeObjectURL(i.url));
    setItems([]);
  };

  useEffect(() => () => items.forEach((i) => URL.revokeObjectURL(i.url)), []); // eslint-disable-line react-hooks/exhaustive-deps

  const zone = <FileDropZone accept="image/*" multiple onFiles={add} hint="Drop several images. Add more at any time." />;

  const list =
    items.length > 0 ? (
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="jk-label">{items.length} image(s)</span>
          <button type="button" className="jk-btn text-xs" onClick={clear}>
            <Trash2 className="size-3.5" />
            <span>Clear</span>
          </button>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {items.map((it, i) => (
            <div key={it.id} className="jk-card-flat flex items-center gap-3 px-3 py-2">
              <span className="jk-badge">{i + 1}</span>
              <img src={it.url} alt={it.name} className="size-10 shrink-0 object-cover" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-bold">{it.name}</div>
                <div className="font-mono text-[11px] text-[var(--ink-3)]">
                  {it.bitmap.width} × {it.bitmap.height}
                </div>
              </div>
              <button type="button" className="jk-btn p-1.5" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up">
                <ArrowUp className="size-3.5" />
              </button>
              <button type="button" className="jk-btn p-1.5" onClick={() => move(i, 1)} disabled={i === items.length - 1} aria-label="Move down">
                <ArrowDown className="size-3.5" />
              </button>
              <button type="button" className="jk-btn p-1.5" onClick={() => remove(it.id)} aria-label="Remove">
                <Trash2 className="size-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    ) : null;

  return { items, error, zone, list };
}
