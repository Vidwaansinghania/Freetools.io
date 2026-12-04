import { useState } from 'react';
import { Download } from 'lucide-react';
import { FileDropZone } from '../../components/FileDropZone';
import { CopyButton } from '../../components/CopyButton';
import { formatBytes } from '../../lib/format';
import { useI18n } from '../../i18n';

export default function ImageBase64Tool() {
  const { t } = useI18n();
  const [dataUrl, setDataUrl] = useState('');
  const [metaInfo, setMetaInfo] = useState('');

  const handleFiles = (files: File[]) => {
    const file = files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      setDataUrl(res);
      setMetaInfo(`${file.name} · ${file.type || 'image'} · ${formatBytes(file.size)}`);
    };
    reader.readAsDataURL(file);
  };

  const normalizedPreview =
    dataUrl.trim().startsWith('data:image/')
      ? dataUrl.trim()
      : dataUrl.trim().length > 32
        ? `data:image/png;base64,${dataUrl.trim()}`
        : '';

  const downloadImage = () => {
    if (!normalizedPreview) return;
    const a = document.createElement('a');
    a.href = normalizedPreview;
    a.download = 'decoded-image.png';
    a.click();
  };

  return (
    <div className="space-y-5">
      <FileDropZone
        accept="image/*"
        onFiles={handleFiles}
        hint="Drop an image to encode, or paste Base64 below to decode & preview"
      />

      {metaInfo && <div className="jk-badge">{metaInfo}</div>}

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="jk-label">Base64 / Data URL</label>
          <div className="flex flex-wrap gap-2">
            <CopyButton text={dataUrl} label="Copy Data URL" />
            <CopyButton
              text={dataUrl ? `<img src="${dataUrl}" alt="" />` : ''}
              label="Copy HTML"
            />
            <CopyButton
              text={dataUrl ? `background-image: url("${dataUrl}");` : ''}
              label="Copy CSS"
            />
            <button type="button" onClick={() => { setDataUrl(''); setMetaInfo(''); }} className="jk-btn text-xs">
              {t.common.clear}
            </button>
          </div>
        </div>
        <textarea
          rows={6}
          value={dataUrl}
          onChange={(e) => setDataUrl(e.target.value)}
          placeholder="data:image/png;base64,iVBORw0KGgo..."
          className="jk-textarea"
        />
      </div>

      {normalizedPreview && (
        <div className="jk-card-flat flex flex-col items-center gap-3 bg-[var(--paper-2)] p-4">
          <img
            src={normalizedPreview}
            alt="preview"
            className="max-h-72 max-w-full rounded border border-[var(--ink)] object-contain"
          />
          <button type="button" onClick={downloadImage} className="jk-btn jk-btn-primary">
            <Download className="size-4" />
            <span>{t.common.download}</span>
          </button>
        </div>
      )}
    </div>
  );
}
