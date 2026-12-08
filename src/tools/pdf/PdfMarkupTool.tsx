import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Undo2 } from 'lucide-react';
import { errorText, savePdf, usePdfDoc, useSinglePdf } from '../../components/pdf';
import { Busy, ColorField, DownloadButton, ErrorBox, Grid, InfoBox, NumberField, RangeField, SelectField, TextField } from '../../components/ui';
import { canvasToBlob, ctxOf, loadBitmap, makeCanvas, bitmapToCanvas } from '../../lib/imageio';
import { renderPage } from '../../lib/pdfjs';
import { applyMarks, rebuildWithImages, type Mark } from '../../lib/pdfops';

type Mode = 'editor' | 'annotate' | 'sign' | 'redact';
type Tool = 'text' | 'highlight' | 'box' | 'whiteout' | 'draw' | 'signature' | 'redact';

const TOOLS_BY_MODE: Record<Mode, { value: Tool; label: string }[]> = {
  editor: [
    { value: 'text', label: 'Add text' },
    { value: 'whiteout', label: 'White box (cover)' },
    { value: 'box', label: 'Outline box' },
    { value: 'highlight', label: 'Highlight' },
    { value: 'draw', label: 'Draw' },
    { value: 'signature', label: 'Signature or picture' },
  ],
  annotate: [
    { value: 'highlight', label: 'Highlight' },
    { value: 'draw', label: 'Draw' },
    { value: 'text', label: 'Note text' },
    { value: 'box', label: 'Outline box' },
  ],
  sign: [
    { value: 'signature', label: 'Place signature' },
    { value: 'text', label: 'Add text (name, date)' },
  ],
  redact: [{ value: 'redact', label: 'Black out' }],
};

const HELP: Record<Mode, string> = {
  editor: 'Pick a tool, then click or drag on the page. A white box only covers content; use Redact PDF to remove it.',
  annotate: 'Drag to highlight or draw, click to add a note.',
  sign: 'Draw or load your signature, then click on the page to place it. This adds a picture of a signature, not a certificate-based digital signature.',
  redact: 'Drag over anything that must disappear. Every page with a black box is rebuilt as a picture, so the hidden text is really removed and that page stops being searchable. Links, form fields, comments, bookmarks and attachments are also left out of the new file.',
};

function SignaturePad({ onChange }: { onChange: (png: HTMLCanvasElement | null) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const last = useRef<[number, number] | null>(null);
  const [typed, setTyped] = useState('');

  const clear = () => {
    const c = ref.current;
    c?.getContext('2d')?.clearRect(0, 0, c.width, c.height);
    onChange(null);
  };
  const commit = () => {
    const c = ref.current;
    if (!c) return;
    // Crop to the inked area so placement is exact.
    const d = ctxOf(c).getImageData(0, 0, c.width, c.height).data;
    let x0 = c.width;
    let y0 = c.height;
    let x1 = 0;
    let y1 = 0;
    for (let y = 0; y < c.height; y++) {
      for (let x = 0; x < c.width; x++) {
        if (d[(y * c.width + x) * 4 + 3] > 10) {
          x0 = Math.min(x0, x);
          y0 = Math.min(y0, y);
          x1 = Math.max(x1, x);
          y1 = Math.max(y1, y);
        }
      }
    }
    if (x1 <= x0 || y1 <= y0) return onChange(null);
    const out = makeCanvas(x1 - x0 + 9, y1 - y0 + 9);
    ctxOf(out).drawImage(c, x0 - 4, y0 - 4, out.width, out.height, 0, 0, out.width, out.height);
    onChange(out);
  };
  const pos = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * e.currentTarget.width, ((e.clientY - r.top) / r.height) * e.currentTarget.height];
  };

  return (
    <div className="space-y-2">
      <div className="jk-label">Draw your signature</div>
      <canvas
        ref={ref}
        width={600}
        height={180}
        className="w-full max-w-xl cursor-crosshair touch-none border border-[var(--line-mid)] bg-white"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          last.current = pos(e);
        }}
        onPointerMove={(e) => {
          if (!last.current) return;
          const ctx = e.currentTarget.getContext('2d', { willReadFrequently: true })!;
          const p = pos(e);
          ctx.strokeStyle = '#10204a';
          ctx.lineWidth = 3;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(...last.current);
          ctx.lineTo(...p);
          ctx.stroke();
          last.current = p;
        }}
        onPointerUp={() => {
          last.current = null;
          commit();
        }}
      />
      <div className="flex flex-wrap items-end gap-3">
        <input
          className="jk-input !w-56"
          placeholder="…or type your name"
          value={typed}
          onChange={(e) => {
            setTyped(e.target.value);
            const c = ref.current;
            if (!c) return;
            const ctx = c.getContext('2d')!;
            ctx.clearRect(0, 0, c.width, c.height);
            ctx.fillStyle = '#10204a';
            ctx.font = 'italic 72px "Segoe Script", "Brush Script MT", cursive';
            ctx.textBaseline = 'middle';
            ctx.fillText(e.target.value, 20, c.height / 2, c.width - 40);
            commit();
          }}
        />
        <label className="jk-btn cursor-pointer">
          <span>Load a picture</span>
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f) onChange(bitmapToCanvas(await loadBitmap(f), 800));
              e.target.value = '';
            }}
          />
        </label>
        <button type="button" className="jk-btn" onClick={() => { setTyped(''); clear(); }}>
          <span>Clear signature</span>
        </button>
      </div>
    </div>
  );
}

export default function PdfMarkupTool({ mode }: { mode: Mode }) {
  const { pdf, zone } = useSinglePdf();
  const { doc, error: docError } = usePdfDoc(pdf?.bytes);
  const tools = TOOLS_BY_MODE[mode];
  const [tool, setTool] = useState<Tool>(tools[0].value);
  const [page, setPage] = useState(0);
  const [marks, setMarks] = useState<Mark[]>([]);
  const [draft, setDraft] = useState<Mark | null>(null);
  const [color, setColor] = useState(mode === 'annotate' ? '#ff8000' : '#000000');
  const [size, setSize] = useState(14);
  const [width, setWidth] = useState(2);
  const [text, setText] = useState(mode === 'sign' ? new Date().toISOString().slice(0, 10) : 'Your text');
  const [signature, setSignature] = useState<HTMLCanvasElement | null>(null);
  const [sigWidth, setSigWidth] = useState(28);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [view, setView] = useState<{ canvas: HTMLCanvasElement; ptWidth: number } | null>(null);
  const ref = useRef<HTMLCanvasElement>(null);
  const images = useRef(new Map<Uint8Array, HTMLCanvasElement>());

  useEffect(() => {
    setMarks([]);
    setPage(0);
  }, [pdf]);

  useEffect(() => {
    setView(null);
    if (!doc) return;
    let alive = true;
    void (async () => {
      try {
        const canvas = await renderPage(doc, Math.min(page + 1, doc.numPages), 1.6);
        const vp = (await doc.getPage(Math.min(page + 1, doc.numPages))).getViewport({ scale: 1 });
        if (alive) setView({ canvas, ptWidth: vp.width });
      } catch (e) {
        if (alive) setError(errorText(e));
      }
    })();
    return () => {
      alive = false;
    };
  }, [doc, page]);

  useEffect(() => {
    const c = ref.current;
    if (!c || !view) return;
    c.width = view.canvas.width;
    c.height = view.canvas.height;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(view.canvas, 0, 0);
    const k = c.width / view.ptWidth;
    for (const m of draft ? [...marks, draft] : marks) {
      if (m.page !== page) continue;
      ctx.save();
      if (m.type === 'rect') {
        ctx.globalAlpha = m.opacity;
        if (m.fill) {
          ctx.fillStyle = m.color;
          ctx.fillRect(m.x * c.width, m.y * c.height, m.w * c.width, m.h * c.height);
        } else {
          ctx.strokeStyle = m.color;
          ctx.lineWidth = 2 * k;
          ctx.strokeRect(m.x * c.width, m.y * c.height, m.w * c.width, m.h * c.height);
        }
      } else if (m.type === 'text') {
        ctx.fillStyle = m.color;
        ctx.font = `${m.size * k}px Helvetica, Arial, sans-serif`;
        ctx.textBaseline = 'alphabetic';
        m.text.split('\n').forEach((line, i) => ctx.fillText(line, m.x * c.width, m.y * c.height + m.size * k * (i * 1.2 + 0.85)));
      } else if (m.type === 'ink') {
        ctx.globalAlpha = m.opacity;
        ctx.strokeStyle = m.color;
        ctx.lineWidth = m.width * k;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        m.points.forEach(([x, y], i) => (i ? ctx.lineTo(x * c.width, y * c.height) : ctx.moveTo(x * c.width, y * c.height)));
        ctx.stroke();
      } else {
        const img = images.current.get(m.png);
        if (img) ctx.drawImage(img, m.x * c.width, m.y * c.height, m.w * c.width, m.h * c.height);
      }
      ctx.restore();
    }
  }, [view, marks, draft, page]);

  const pos = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect();
    return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))];
  };
  const origin = useRef<[number, number] | null>(null);

  const down = async (e: React.PointerEvent<HTMLCanvasElement>) => {
    const [x, y] = pos(e);
    setError('');
    if (tool === 'text') {
      if (text.trim()) setMarks((m) => [...m, { type: 'text', page, x, y, text, size, color }]);
      return;
    }
    if (tool === 'signature') {
      if (!signature || !view) {
        setError('Draw, type or load a signature first.');
        return;
      }
      const w = sigWidth / 100;
      const h = (w * view.canvas.width * (signature.height / signature.width)) / view.canvas.height;
      const png = new Uint8Array(await (await canvasToBlob(signature, 'image/png')).arrayBuffer());
      images.current.set(png, signature);
      setMarks((m) => [...m, { type: 'image', page, x: Math.min(1 - w, Math.max(0, x - w / 2)), y: Math.min(1 - h, Math.max(0, y - h / 2)), w, h, png }]);
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    origin.current = [x, y];
    if (tool === 'draw') setDraft({ type: 'ink', page, points: [[x, y]], color, width, opacity: 1 });
  };

  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!origin.current) return;
    const [x, y] = pos(e);
    if (tool === 'draw') {
      setDraft((d) => (d && d.type === 'ink' ? { ...d, points: [...d.points, [x, y]] } : d));
      return;
    }
    const [x0, y0] = origin.current;
    const rect = { x: Math.min(x0, x), y: Math.min(y0, y), w: Math.abs(x - x0), h: Math.abs(y - y0) };
    const style =
      tool === 'highlight'
        ? { color: '#ffe100', opacity: 0.4, fill: true }
        : tool === 'whiteout'
          ? { color: '#ffffff', opacity: 1, fill: true }
          : tool === 'redact'
            ? { color: '#000000', opacity: 1, fill: true }
            : { color, opacity: 1, fill: false };
    setDraft({ type: 'rect', page, ...rect, ...style });
  };

  const up = () => {
    if (origin.current && draft) {
      const keep = draft.type === 'ink' ? draft.points.length > 1 : draft.type === 'rect' && draft.w > 0.005 && draft.h > 0.003;
      if (keep) setMarks((m) => [...m, draft]);
    }
    origin.current = null;
    setDraft(null);
  };

  const save = async () => {
    if (!pdf || !doc) return;
    setError('');
    setBusy('Building PDF…');
    try {
      if (marks.length === 0) throw new Error('Nothing has been added yet.');
      if (mode === 'redact') {
        const out = new Map<number, { jpeg: Uint8Array; width: number; height: number }>();
        for (const p of [...new Set(marks.map((m) => m.page))]) {
          setBusy(`Redacting page ${p + 1}…`);
          const canvas = await renderPage(doc, p + 1, 200 / 72);
          const ctx = canvas.getContext('2d')!;
          ctx.fillStyle = '#000000';
          for (const m of marks) {
            if (m.page === p && m.type === 'rect') ctx.fillRect(Math.floor(m.x * canvas.width), Math.floor(m.y * canvas.height), Math.ceil(m.w * canvas.width), Math.ceil(m.h * canvas.height));
          }
          const vp = (await doc.getPage(p + 1)).getViewport({ scale: 1 });
          out.set(p, { jpeg: new Uint8Array(await (await canvasToBlob(canvas, 'image/jpeg', 0.92)).arrayBuffer()), width: vp.width, height: vp.height });
        }
        savePdf(await rebuildWithImages(pdf.bytes, out), `${pdf.name}-redacted`);
      } else {
        savePdf(await applyMarks(pdf.bytes, marks), `${pdf.name}-${mode === 'sign' ? 'signed' : 'edited'}`);
      }
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="space-y-5">
      <InfoBox>{HELP[mode]}</InfoBox>
      {zone}
      <ErrorBox message={docError} />
      {doc && (
        <>
          {(mode === 'sign' || (mode === 'editor' && tool === 'signature')) && <SignaturePad onChange={setSignature} />}
          <Grid cols={4}>
            {tools.length > 1 && <SelectField label="Tool" value={tool} onChange={setTool} options={tools} />}
            {tool === 'text' && (
              <>
                <TextField label="Text to place" value={text} onChange={setText} />
                <NumberField label="Font size" value={size} min={4} max={120} onChange={setSize} />
              </>
            )}
            {(tool === 'text' || tool === 'draw' || tool === 'box') && <ColorField label="Color" value={color} onChange={setColor} />}
            {tool === 'draw' && <RangeField label="Line width" value={width} min={1} max={20} onChange={setWidth} />}
            {tool === 'signature' && <RangeField label="Signature width" value={sigWidth} min={5} max={70} unit="%" onChange={setSigWidth} />}
          </Grid>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="jk-btn" onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0} aria-label="Previous page"><ChevronLeft className="size-4" /></button>
            <span className="font-mono text-xs font-bold">Page {page + 1} of {doc.numPages}</span>
            <button type="button" className="jk-btn" onClick={() => setPage((p) => Math.min(doc.numPages - 1, p + 1))} disabled={page >= doc.numPages - 1} aria-label="Next page"><ChevronRight className="size-4" /></button>
            <button type="button" className="jk-btn" onClick={() => setMarks((m) => m.slice(0, -1))} disabled={marks.length === 0}>
              <Undo2 className="size-4" />
              <span>Undo</span>
            </button>
            <span className="font-mono text-xs text-[var(--ink-3)]">{marks.length} item(s)</span>
          </div>
          <div className="border border-[var(--line-soft)] bg-[var(--paper-2)] p-2">
            <canvas ref={ref} className="mx-auto block max-w-full cursor-crosshair touch-none" style={{ width: 760 }} onPointerDown={down} onPointerMove={move} onPointerUp={up} />
          </div>
          <ErrorBox message={error} />
          <div className="flex items-center gap-3">
            <DownloadButton onClick={save} disabled={marks.length === 0} label={mode === 'redact' ? 'Redact and download' : 'Download PDF'} />
            <Busy on={Boolean(busy)} label={busy} />
          </div>
        </>
      )}
    </div>
  );
}
