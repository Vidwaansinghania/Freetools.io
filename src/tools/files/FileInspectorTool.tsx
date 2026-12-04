import { useState } from 'react';
import { FileDropZone } from '../../components/FileDropZone';
import { CopyButton } from '../../components/CopyButton';
import { digestBytes } from '../../lib/crypto';
import { formatBytes } from '../../lib/format';
import { detectFileSignature, formatHexDump } from '../../lib/magic-bytes';

interface InspectedFile {
  name: string;
  size: number;
  declaredMime: string;
  lastModified: number;
  detected: { label: string; mime: string } | null;
  sha256: string;
  hexDump: string;
}

export default function FileInspectorTool() {
  
  const [info, setInfo] = useState<InspectedFile | null>(null);

  const inspect = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    const buf = new Uint8Array(await f.arrayBuffer());
    const sha256 = await digestBytes('SHA-256', buf);
    const detected = detectFileSignature(buf);
    const hexDump = formatHexDump(buf, 512);
    setInfo({
      name: f.name,
      size: f.size,
      declaredMime: f.type || '(unknown)',
      lastModified: f.lastModified,
      detected,
      sha256,
      hexDump,
    });
  };

  return (
    <div className="space-y-5">
      <FileDropZone
        onFiles={inspect}
        hint="Drop any file to inspect magic signature, SHA-256, and first 512 bytes hex dump"
      />

      {info && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div className="jk-card-flat bg-[var(--paper-2)] p-3">
              <div className="jk-label">File Name</div>
              <div className="mt-1 truncate text-sm font-bold">{info.name}</div>
            </div>
            <div className="jk-card-flat bg-[var(--paper-2)] p-3">
              <div className="jk-label">Size</div>
              <div className="mt-1 font-mono text-sm font-bold">
                {formatBytes(info.size)} ({info.size.toLocaleString()} B)
              </div>
            </div>
            <div className="jk-card-flat bg-[var(--paper-2)] p-3">
              <div className="jk-label">Detected Signature</div>
              <div className="mt-1 text-sm font-bold">
                {info.detected ? info.detected.label : 'Plain text / Unknown binary'}
              </div>
            </div>
            <div className="jk-card-flat bg-[var(--paper-2)] p-3">
              <div className="jk-label">Declared MIME</div>
              <div className="mt-1 font-mono text-xs font-bold">{info.declaredMime}</div>
            </div>
            <div className="jk-card-flat bg-[var(--paper-2)] p-3 sm:col-span-2">
              <div className="flex items-center justify-between">
                <span className="jk-label">SHA-256</span>
                <CopyButton text={info.sha256} className="px-2 py-0.5 text-[11px]" />
              </div>
              <div className="mt-1 truncate font-mono text-xs font-bold">{info.sha256}</div>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="jk-label">Header Hex Dump (First 512 Bytes)</span>
              <CopyButton text={info.hexDump} className="px-2.5 py-1 text-xs" />
            </div>
            <pre className="jk-card-flat overflow-x-auto bg-[var(--field)] p-3.5 font-mono text-xs leading-relaxed">
              {info.hexDump}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
