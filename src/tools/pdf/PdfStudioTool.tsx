import { InfoBox } from '../../components/ui';
import { PDF_META } from '../meta/pdf';

const BASE = [
  { id: 'pdf-merge', title: 'PDF Merger' },
  { id: 'pdf-split', title: 'PDF Split & Page Extractor' },
  { id: 'pdf-rotate', title: 'PDF Page Rotator' },
  { id: 'images-to-pdf', title: 'Images to PDF' },
];

const GROUPS: [string, string[]][] = [
  ['Pages', ['pdf-merge', 'pdf-split', 'pdf-rotate', 'pdf-organizer', 'pdf-reorder', 'pdf-delete-pages', 'pdf-duplicate', 'pdf-reverse', 'pdf-extract-odd-even', 'pdf-delete-blank', 'pdf-interleave']],
  ['Edit and sign', ['pdf-editor', 'pdf-annotate', 'pdf-sign', 'pdf-redact', 'pdf-watermark', 'pdf-page-numbers', 'pdf-header-footer', 'pdf-add-date', 'pdf-bates', 'pdf-flatten']],
  ['Layout', ['pdf-crop', 'pdf-resize', 'pdf-margins', 'pdf-n-up', 'pdf-booklet', 'pdf-compress']],
  ['Convert', ['images-to-pdf', 'text-to-pdf', 'markdown-to-pdf', 'docx-to-pdf', 'html-to-pdf', 'pdf-to-jpg', 'pdf-to-png', 'pdf-to-webp', 'pdf-to-text', 'pdf-to-html']],
  ['Security and privacy', ['pdf-protect', 'pdf-unlock', 'pdf-change-password', 'pdf-restrict', 'pdf-remove-metadata']],
  ['Read and inspect', ['pdf-viewer', 'pdf-presentation', 'pdf-screenshot', 'pdf-compare', 'pdf-word-counter', 'pdf-inspector', 'pdf-page-counter', 'pdf-page-dimensions', 'pdf-version', 'pdf-fonts', 'pdf-attachments', 'pdf-color-space', 'pdf-size-analyzer', 'pdf-structure']],
];

export default function PdfStudioTool() {
  const titles = new Map<string, string>([...BASE, ...PDF_META].map((t) => [t.id, t.title]));
  return (
    <div className="space-y-5">
      <InfoBox>Every PDF tool in one place. Pick a job below. Files are processed on this device.</InfoBox>
      {GROUPS.map(([group, ids]) => (
        <div key={group} className="space-y-2">
          <div className="jk-label">{group}</div>
          <div className="flex flex-wrap gap-2">
            {ids
              .filter((id) => titles.has(id))
              .map((id) => (
                <a key={id} href={`#/tool/${id}`} className="jk-btn">
                  <span>{titles.get(id)}</span>
                </a>
              ))}
          </div>
        </div>
      ))}
    </div>
  );
}
