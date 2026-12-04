import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, FlipHorizontal, Maximize, RotateCw, ZoomIn, ZoomOut } from 'lucide-react';
import { FileDropZone } from '../../components/FileDropZone';
import { isImageFile } from '../../lib/imageio';

interface Item {
  name: string;
  url: string;
}

export default function ImageViewerTool() {
  const [items, setItems] = useState<Item[]>([]);
  const [idx, setIdx] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [rot, setRot] = useState(0);
  const [flip, setFlip] = useState(false);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);

  const load = (files: File[]) => {
    const list = files.filter(isImageFile);
    items.forEach((i) => URL.revokeObjectURL(i.url));
    setItems(list.map((f) => ({ name: f.name, url: URL.createObjectURL(f) })));
    setIdx(0);
    reset();
  };

  const reset = () => {
    setZoom(1);
    setRot(0);
    setFlip(false);
    setPan({ x: 0, y: 0 });
  };

  const go = (d: number) => {
    setIdx((i) => (items.length ? (i + d + items.length) % items.length : 0));
    reset();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!items.length || (e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === '+' || e.key === '=') setZoom((z) => Math.min(16, z * 1.25));
      else if (e.key === '-') setZoom((z) => Math.max(0.1, z / 1.25));
      else if (e.key === '0') reset();
      else if (e.key.toLowerCase() === 'r') setRot((r) => (r + 90) % 360);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const cur = items[idx];

  return (
    <div className="space-y-4">
      <FileDropZone accept="image/*" multiple onFiles={load} hint="Drop one or many images. Arrow keys switch, + and - zoom, R rotates, 0 resets." />
      {cur && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="jk-btn" onClick={() => go(-1)} aria-label="Previous"><ChevronLeft className="size-4" /></button>
            <button type="button" className="jk-btn" onClick={() => go(1)} aria-label="Next"><ChevronRight className="size-4" /></button>
            <button type="button" className="jk-btn" onClick={() => setZoom((z) => Math.min(16, z * 1.25))} aria-label="Zoom in"><ZoomIn className="size-4" /></button>
            <button type="button" className="jk-btn" onClick={() => setZoom((z) => Math.max(0.1, z / 1.25))} aria-label="Zoom out"><ZoomOut className="size-4" /></button>
            <button type="button" className="jk-btn" onClick={() => setRot((r) => (r + 90) % 360)} aria-label="Rotate"><RotateCw className="size-4" /></button>
            <button type="button" className="jk-btn" onClick={() => setFlip((f) => !f)} aria-label="Flip"><FlipHorizontal className="size-4" /></button>
            <button type="button" className="jk-btn" onClick={reset}><span>Reset</span></button>
            <button type="button" className="jk-btn" onClick={() => box.current?.requestFullscreen?.()} aria-label="Full screen"><Maximize className="size-4" /></button>
            <span className="ml-auto font-mono text-xs text-[var(--ink-3)]">
              {idx + 1} / {items.length} · {Math.round(zoom * 100)}% · {cur.name}
            </span>
          </div>
          <div
            ref={box}
            className="relative flex h-[65vh] cursor-grab items-center justify-center overflow-hidden border border-[var(--line-soft)] bg-[var(--paper-2)] active:cursor-grabbing"
            onWheel={(e) => setZoom((z) => Math.max(0.1, Math.min(16, z * (e.deltaY < 0 ? 1.1 : 1 / 1.1))))}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y };
            }}
            onPointerMove={(e) => {
              if (drag.current) setPan({ x: drag.current.px + e.clientX - drag.current.x, y: drag.current.py + e.clientY - drag.current.y });
            }}
            onPointerUp={() => (drag.current = null)}
            onDoubleClick={reset}
          >
            <img
              src={cur.url}
              alt={cur.name}
              draggable={false}
              className="max-h-full max-w-full select-none"
              style={{ transform: `translate(${pan.x}px, ${pan.y}px) rotate(${rot}deg) scale(${flip ? -zoom : zoom}, ${zoom})` }}
            />
          </div>
        </>
      )}
    </div>
  );
}
