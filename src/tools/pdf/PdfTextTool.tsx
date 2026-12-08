import { useEffect, useMemo, useState } from 'react';
import { CopyButton } from '../../components/CopyButton';
import { errorText, usePdfDoc, useSinglePdf } from '../../components/pdf';
import { Busy, DownloadButton, ErrorBox, InfoBox } from '../../components/ui';
import { downloadText } from '../../lib/format';
import { allText } from '../../lib/pdfjs';

type Mode = 'text' | 'words' | 'html';

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function toHtml(title: string, pages: string[]): string {
  const body = pages
    .map((p, i) => `<section id="page-${i + 1}">\n${p.split(/\n{2,}/).map((para) => `<p>${escapeHtml(para).replace(/\n/g, '<br>')}</p>`).join('\n')}\n</section>`)
    .join('\n<hr>\n');
  return `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<title>${escapeHtml(title)}</title>\n<style>body{max-width:46rem;margin:2rem auto;padding:0 1rem;font-family:system-ui,sans-serif;line-height:1.5}</style>\n</head>\n<body>\n${body}\n</body>\n</html>\n`;
}

const countWords = (s: string) => (s.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) ?? []).length;

export default function PdfTextTool({ mode }: { mode: Mode }) {
  const { pdf, zone } = useSinglePdf();
  const { doc, error: docError } = usePdfDoc(pdf?.bytes);
  const [pages, setPages] = useState<string[] | null>(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setPages(null);
    setError('');
    if (!doc) return;
    let alive = true;
    allText(doc, (n) => alive && setBusy(`Reading page ${n} of ${doc.numPages}…`))
      .then((t) => alive && setPages(t))
      .catch((e) => alive && setError(errorText(e)))
      .finally(() => alive && setBusy(''));
    return () => {
      alive = false;
    };
  }, [doc]);

  const joined = useMemo(() => (pages ? pages.map((p, i) => `--- Page ${i + 1} ---\n${p}`).join('\n\n') : ''), [pages]);
  const html = useMemo(() => (pages && pdf ? toHtml(pdf.name, pages) : ''), [pages, pdf]);
  const empty = pages !== null && pages.every((p) => !p.trim());
  const words = pages?.map(countWords) ?? [];
  const totalWords = words.reduce((a, b) => a + b, 0);
  const chars = pages?.reduce((a, p) => a + p.length, 0) ?? 0;

  return (
    <div className="space-y-5">
      {zone}
      <Busy on={Boolean(busy)} label={busy} />
      <ErrorBox message={error || docError} />
      {empty && <InfoBox>No selectable text was found. The pages are probably scans or pictures, which would need OCR. This tool does not do OCR.</InfoBox>}
      {pages && !empty && mode === 'words' && (
        <>
          <div className="grid gap-3 sm:grid-cols-4">
            {[
              ['Words', totalWords],
              ['Characters', chars],
              ['Pages', pages.length],
              ['Minutes to read', Math.max(1, Math.round(totalWords / 230))],
            ].map(([label, value]) => (
              <div key={label} className="jk-card-flat p-3 text-center">
                <div className="font-mono text-2xl font-bold">{Number(value).toLocaleString()}</div>
                <div className="jk-label">{label}</div>
              </div>
            ))}
          </div>
          <div className="max-h-72 overflow-auto border border-[var(--line-soft)]">
            <table className="w-full text-xs">
              <tbody>
                {words.map((w, i) => (
                  <tr key={i} className="border-b border-[var(--line-soft)] last:border-0">
                    <td className="px-2 py-1 font-bold">Page {i + 1}</td>
                    <td className="px-2 py-1 font-mono">{w} words</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {pages && !empty && mode !== 'words' && (
        <>
          <textarea readOnly className="jk-textarea h-80 w-full" value={mode === 'html' ? html : joined} />
          <div className="flex flex-wrap gap-3">
            <CopyButton text={mode === 'html' ? html : joined} label="Copy" />
            <DownloadButton
              onClick={() => (mode === 'html' ? downloadText(html, `${pdf?.name}.html`, 'text/html;charset=utf-8') : downloadText(joined, `${pdf?.name}.txt`))}
              label={mode === 'html' ? 'Download .html' : 'Download .txt'}
            />
          </div>
          {mode === 'html' && <InfoBox>The HTML keeps the text and paragraph breaks. Images, columns, fonts and exact positions are not carried over.</InfoBox>}
        </>
      )}
    </div>
  );
}
