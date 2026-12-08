import { useRef, useState } from 'react';
import { Printer } from 'lucide-react';
import mammoth from 'mammoth';
import { FileDropZone } from '../../components/FileDropZone';
import { errorText, savePdf } from '../../components/pdf';
import { Busy, DownloadButton, ErrorBox, InfoBox, NumberField, SelectField } from '../../components/ui';
import { markdownToHtml } from '../../lib/text-diff';
import { PAPER, blocksToPdf, markdownToBlocks, textToBlocks } from '../../lib/pdfops';

type Kind = 'text' | 'markdown' | 'html' | 'word';

const SAMPLES: Record<Exclude<Kind, 'word'>, string> = {
  text: 'Type or paste your text here.\n\nEach line stays on its own line, and long lines wrap.',
  markdown: '# Title\n\nA paragraph with **bold** text.\n\n- First point\n- Second point\n',
  html: '<h1>Title</h1>\n<p>A paragraph with <strong>bold</strong> text.</p>\n<table border="1" cellpadding="6"><tr><th>Item</th><th>Qty</th></tr><tr><td>Pens</td><td>3</td></tr></table>',
};

const pageStyle = '<style>body{font-family:system-ui,Arial,sans-serif;line-height:1.5;margin:24px;color:#000;background:#fff}img{max-width:100%}table{border-collapse:collapse}td,th{border:1px solid #999;padding:4px 8px;vertical-align:top}@page{margin:18mm}@media print{body{margin:0}}</style>';

export default function PdfCreateTool({ kind }: { kind: Kind }) {
  const [source, setSource] = useState(kind === 'word' ? '' : SAMPLES[kind]);
  const [paper, setPaper] = useState('A4');
  const [size, setSize] = useState(11);
  const [name, setName] = useState('document');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [warnings, setWarnings] = useState(0);
  const frame = useRef<HTMLIFrameElement>(null);
  const printable = kind === 'html' || kind === 'word';

  const load = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setError('');
    setBusy(true);
    try {
      setName(f.name.replace(/\.[^.]+$/, ''));
      if (kind === 'word') {
        const result = await mammoth.convertToHtml({ arrayBuffer: await f.arrayBuffer() });
        setSource(result.value);
        setWarnings(result.messages.length);
        if (!result.value.trim()) setError('No text was found in that document.');
      } else setSource(await f.text());
    } catch (e) {
      setError(kind === 'word' ? `That does not look like a .docx file. Old .doc files are not supported. (${errorText(e)})` : errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const makePdf = async () => {
    setError('');
    try {
      const blocks = kind === 'markdown' ? markdownToBlocks(source, size) : textToBlocks(source, size);
      savePdf(await blocksToPdf(blocks, PAPER[paper]), name);
    } catch (e) {
      setError(errorText(e));
    }
  };

  const print = () => {
    const w = frame.current?.contentWindow;
    if (!w) return;
    w.focus();
    w.print();
  };

  const doc = printable ? `<!doctype html><html><head><meta charset="utf-8"><title>${name.replace(/[<&>]/g, '')}</title>${pageStyle}</head><body>${source}</body></html>` : '';

  return (
    <div className="space-y-5">
      {printable && (
        <InfoBox>
          This one uses your browser's print window: press the button, then choose <b>Save as PDF</b> as the printer. Scripts do not run, and pictures loaded from other websites are blocked.
          {kind === 'word' && ' Word layout is simplified: text, headings, lists, tables and pictures come across, but fonts, columns and page breaks may differ.'}
        </InfoBox>
      )}
      <FileDropZone
        accept={kind === 'word' ? '.docx' : kind === 'markdown' ? '.md,.markdown,.txt' : kind === 'html' ? '.html,.htm' : '.txt,.csv,.log'}
        onFiles={load}
        hint={kind === 'word' ? 'Drop a .docx file' : 'Drop a file, or type below'}
      />
      <Busy on={busy} label="Reading…" />
      {kind !== 'word' && <textarea className="jk-textarea h-56 w-full" value={source} onChange={(e) => setSource(e.target.value)} aria-label="Source text" />}
      <ErrorBox message={error} />
      {!printable && (
        <div className="grid gap-4 sm:grid-cols-3">
          <SelectField label="Paper size" value={paper} onChange={setPaper} options={Object.keys(PAPER).map((k) => ({ value: k, label: k }))} />
          <NumberField label="Text size" value={size} min={6} max={36} onChange={setSize} />
        </div>
      )}
      {!printable && (
        <>
          <DownloadButton onClick={makePdf} disabled={!source.trim()} label="Download PDF" />
          <InfoBox>The built-in PDF fonts cover English and Western European characters. Emoji and other scripts are reported instead of drawn.</InfoBox>
        </>
      )}
      {kind === 'markdown' && (
        <div className="jk-card-flat max-h-72 overflow-auto p-4 text-sm" dangerouslySetInnerHTML={{ __html: markdownToHtml(source) }} />
      )}
      {printable && source && (
        <>
          {warnings > 0 && <p className="text-xs text-[var(--ink-3)]">{warnings} Word feature(s) had no exact equivalent and were simplified.</p>}
          <button type="button" className="jk-btn jk-btn-primary" onClick={print}>
            <Printer className="size-4" />
            <span>Print or save as PDF</span>
          </button>
          <iframe ref={frame} title="Document preview" sandbox="allow-same-origin allow-modals" srcDoc={doc} className="h-[60vh] w-full border border-[var(--line-mid)] bg-white" />
        </>
      )}
    </div>
  );
}
