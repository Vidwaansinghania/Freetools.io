import { useRef, useState, type DragEvent } from 'react';
import { Upload } from 'lucide-react';
import { useI18n } from '../i18n';

interface FileDropZoneProps {
  accept?: string;
  multiple?: boolean;
  onFiles: (files: File[]) => void;
  hint?: string;
}

export function FileDropZone({ accept, multiple = false, onFiles, hint }: FileDropZoneProps) {
  const { t } = useI18n();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const list = Array.from(e.dataTransfer.files);
    if (list.length > 0) {
      onFiles(multiple ? list : [list[0]]);
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      data-dragging={dragging}
      onClick={() => inputRef.current?.click()}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          inputRef.current?.click();
        }
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      className="jk-dropzone flex cursor-pointer flex-col items-center justify-center gap-2 px-6 py-10 text-center"
    >
      <div className="flex size-12 items-center justify-center rounded-lg border border-[var(--ink)] bg-[var(--surface)] shadow-[var(--sh-sm)]">
        <Upload className="size-5" />
      </div>
      <p className="text-[15px] font-bold">{t.common.dropFilesHere}</p>
      <p className="text-xs text-[var(--ink-3)]">{hint ?? t.common.orClickToSelect}</p>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        className="hidden"
        onChange={(e) => {
          const list = Array.from(e.target.files ?? []);
          if (list.length > 0) onFiles(multiple ? list : [list[0]]);
          e.target.value = '';
        }}
      />
    </div>
  );
}
