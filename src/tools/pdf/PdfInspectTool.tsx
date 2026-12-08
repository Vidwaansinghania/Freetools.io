import { useEffect, useState } from 'react';
import { errorText, savePdf, useSinglePdf } from '../../components/pdf';
import { Busy, DownloadButton, ErrorBox, InfoBox, TextField } from '../../components/ui';
import { downloadBlob, formatBytes } from '../../lib/format';
import { canvasToBlob, ctxOf, makeCanvas, zipFiles } from '../../lib/imageio';
import {
  listAttachments,
  listFonts,
  listImages,
  pageSizes,
  readInfo,
  removeMetadata,
  sizeReport,
  structureReport,
  writeInfo,
  type Attachment,
  type PdfInfo,
} from '../../lib/pdfops';

type Kind = 'metadata' | 'strip' | 'structure' | 'version' | 'fonts' | 'attachments' | 'colors' | 'size' | 'count' | 'dimensions' | 'images';

interface Table {
  head: string[];
  rows: (string | number)[][];
}

interface ImageOut {
  name: string;
  blob: Blob;
  url: string;
  w: number;
  h: number;
}

function TableView({ table }: { table: Table }) {
  if (table.rows.length === 0) return <InfoBox>Nothing of this kind was found in the PDF.</InfoBox>;
  return (
    <div className="max-h-[60vh] overflow-auto border border-[var(--line-soft)]">
      <table className="w-full text-xs">
        <thead>
          <tr className="bg-[var(--surface-2)] text-left">
            {table.head.map((h) => (
              <th key={h} className="px-2 py-1.5 font-bold">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((r, i) => (
            <tr key={i} className="border-b border-[var(--line-soft)] last:border-0">
              {r.map((c, k) => (
                <td key={k} className="px-2 py-1 font-mono break-all">{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const mm = (pt: number) => Math.round((pt / 72) * 25.4);

export default function PdfInspectTool({ kind }: { kind: Kind }) {
  const { pdf, zone } = useSinglePdf();
  const [table, setTable] = useState<Table | null>(null);
  const [headline, setHeadline] = useState('');
  const [info, setInfo] = useState<PdfInfo | null>(null);
  const [edit, setEdit] = useState({ title: '', author: '', subject: '', keywords: '' });
  const [files, setFiles] = useState<Attachment[]>([]);
  const [images, setImages] = useState<ImageOut[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setTable(null);
    setHeadline('');
    setInfo(null);
    setFiles([]);
    setImages((prev) => {
      prev.forEach((i) => URL.revokeObjectURL(i.url));
      return [];
    });
    setError('');
    if (!pdf) return;
    let alive = true;
    setBusy(true);
    void (async () => {
      try {
        if (kind === 'metadata' || kind === 'strip' || kind === 'version') {
          const i = await readInfo(pdf.bytes);
          if (!alive) return;
          setInfo(i);
          setEdit({ title: i.title, author: i.author, subject: i.subject, keywords: i.keywords });
          if (kind === 'version') setHeadline(`PDF version ${i.version}`);
        } else if (kind === 'structure') {
          const s = await structureReport(pdf.bytes);
          if (!alive) return;
          setHeadline(`${s.objects} objects. Catalog entries: ${s.catalog.join(', ')}. ${s.encrypted ? 'Encrypted.' : 'Not encrypted.'}`);
          setTable({ head: ['Object type', 'Count'], rows: s.types.map((t) => [t.type, t.count]) });
        } else if (kind === 'fonts') {
          const f = await listFonts(pdf.bytes);
          if (!alive) return;
          setHeadline(`${f.length} font(s), ${f.filter((x) => x.embedded).length} embedded`);
          setTable({ head: ['Font', 'Type', 'Embedded'], rows: f.map((x) => [x.name, x.type, x.embedded ? 'yes' : 'no']) });
        } else if (kind === 'attachments') {
          const a = await listAttachments(pdf.bytes);
          if (!alive) return;
          setFiles(a);
          setHeadline(`${a.length} attachment(s)`);
        } else if (kind === 'colors') {
          const imgs = await listImages(pdf.bytes);
          if (!alive) return;
          const counts = new Map<string, number>();
          imgs.forEach((i) => counts.set(i.colorSpace, (counts.get(i.colorSpace) ?? 0) + 1));
          setHeadline(`${imgs.length} image(s). This report covers the color spaces of embedded images.`);
          setTable({ head: ['Color space', 'Images'], rows: [...counts.entries()] });
        } else if (kind === 'size') {
          const r = await sizeReport(pdf.bytes);
          if (!alive) return;
          setHeadline(`Total ${formatBytes(r.total)}`);
          setTable({ head: ['Part', 'Size', 'Share', 'Streams'], rows: r.parts.map((p) => [p.label, formatBytes(p.bytes), `${Math.round((p.bytes / r.total) * 100)}%`, p.count]) });
        } else if (kind === 'count' || kind === 'dimensions') {
          const s = await pageSizes(pdf.bytes);
          if (!alive) return;
          setHeadline(`${s.length} page(s): ${s.filter((p) => p.orientation === 'portrait').length} portrait, ${s.filter((p) => p.orientation === 'landscape').length} landscape`);
          if (kind === 'dimensions')
            setTable({ head: ['Page', 'Size (mm)', 'Size (points)', 'Paper', 'Orientation', 'Rotation'], rows: s.map((p) => [p.page, `${mm(p.width)} × ${mm(p.height)}`, `${Math.round(p.width)} × ${Math.round(p.height)}`, p.paper, p.orientation, `${p.rotation}°`]) });
        } else if (kind === 'images') {
          const list = await listImages(pdf.bytes);
          const outs: ImageOut[] = [];
          for (const img of list) {
            let blob: Blob | null = null;
            let ext = 'png';
            if (img.jpeg) {
              blob = new Blob([img.jpeg as BlobPart], { type: 'image/jpeg' });
              ext = 'jpg';
            } else if (img.rgba) {
              const c = makeCanvas(img.width, img.height);
              ctxOf(c).putImageData(new ImageData(img.rgba, img.width, img.height), 0, 0);
              blob = await canvasToBlob(c, 'image/png');
            }
            if (blob) outs.push({ name: `${pdf.name}-image-${img.index}.${ext}`, blob, url: URL.createObjectURL(blob), w: img.width, h: img.height });
          }
          if (!alive) return;
          setImages(outs);
          const skipped = list.length - outs.length;
          setHeadline(`${outs.length} image(s) extracted${skipped ? `. ${skipped} use a format this tool cannot export` : ''}`);
        }
      } catch (e) {
        if (alive) setError(errorText(e));
      } finally {
        if (alive) setBusy(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [pdf, kind]);

  const doStrip = async () => {
    if (!pdf) return;
    try {
      savePdf(await removeMetadata(pdf.bytes), `${pdf.name}-clean`);
    } catch (e) {
      setError(errorText(e));
    }
  };

  const doEdit = async () => {
    if (!pdf) return;
    try {
      savePdf(await writeInfo(pdf.bytes, edit), `${pdf.name}-updated`);
    } catch (e) {
      setError(errorText(e));
    }
  };

  const rows: [string, string][] = info
    ? [
        ['Title', info.title],
        ['Author', info.author],
        ['Subject', info.subject],
        ['Keywords', info.keywords],
        ['Creator app', info.creator],
        ['PDF producer', info.producer],
        ['Created', info.created],
        ['Modified', info.modified],
        ['XMP packet', info.hasXmp ? 'present' : 'none'],
        ['Pages', String(info.pages)],
        ['PDF version', info.version],
      ]
    : [];

  return (
    <div className="space-y-5">
      {zone}
      <Busy on={busy} label="Reading…" />
      <ErrorBox message={error} />
      {headline && <div className="jk-card-flat p-3 text-sm font-bold">{headline}</div>}
      {info && kind !== 'version' && <TableView table={{ head: ['Field', 'Value'], rows: rows.map(([k, v]) => [k, v || '—']) }} />}
      {info && kind === 'metadata' && (
        <div className="space-y-3">
          <div className="jk-label">Edit and save a copy</div>
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField label="Title" value={edit.title} onChange={(v) => setEdit({ ...edit, title: v })} />
            <TextField label="Author" value={edit.author} onChange={(v) => setEdit({ ...edit, author: v })} />
            <TextField label="Subject" value={edit.subject} onChange={(v) => setEdit({ ...edit, subject: v })} />
            <TextField label="Keywords" value={edit.keywords} onChange={(v) => setEdit({ ...edit, keywords: v })} />
          </div>
          <DownloadButton onClick={doEdit} label="Save with new metadata" />
        </div>
      )}
      {info && kind === 'strip' && (
        <div className="space-y-3">
          <InfoBox>Removes the document information, XMP packets and editor data. Text written on the pages, and data inside embedded images or attachments, stays.</InfoBox>
          <DownloadButton onClick={doStrip} label="Download without metadata" />
        </div>
      )}
      {table && <TableView table={table} />}
      {files.length > 0 && (
        <div className="space-y-2">
          {files.map((f, i) => (
            <div key={`${f.name}-${i}`} className="jk-card-flat flex items-center gap-3 px-3 py-2">
              <span className="min-w-0 flex-1 truncate text-sm font-bold">{f.name}</span>
              <span className="font-mono text-[11px] text-[var(--ink-3)]">{formatBytes(f.data.length)}</span>
              <DownloadButton onClick={() => downloadBlob(new Blob([f.data as BlobPart]), f.name.replace(/[\\/:*?"<>|]+/g, '_'))} label="Save" primary={false} />
            </div>
          ))}
        </div>
      )}
      {images.length > 0 && (
        <div className="space-y-3">
          <DownloadButton onClick={async () => downloadBlob(await zipFiles(images.map((i) => ({ name: i.name, blob: i.blob }))), `${pdf?.name}-images.zip`)} label="Download all as ZIP" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {images.map((i) => (
              <div key={i.name} className="jk-card-flat space-y-2 p-2">
                <img src={i.url} alt={i.name} className="aspect-square w-full object-contain" />
                <div className="font-mono text-[11px] text-[var(--ink-3)]">{i.w} × {i.h}</div>
                <DownloadButton blob={i.blob} filename={i.name} primary={false} label="Save" />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
