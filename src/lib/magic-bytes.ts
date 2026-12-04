export interface MagicSignature {
  label: string;
  mime: string;
  offset?: number;
  bytes: number[];
}

const SIGNATURES: MagicSignature[] = [
  { label: 'PNG Image', mime: 'image/png', bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  { label: 'JPEG Image', mime: 'image/jpeg', bytes: [0xff, 0xd8, 0xff] },
  { label: 'GIF Image', mime: 'image/gif', bytes: [0x47, 0x49, 0x46, 0x38] },
  { label: 'WebP / RIFF', mime: 'image/webp', bytes: [0x52, 0x49, 0x46, 0x46] },
  { label: 'PDF Document', mime: 'application/pdf', bytes: [0x25, 0x50, 0x44, 0x46, 0x2d] },
  { label: 'ZIP / DOCX / APK / JAR', mime: 'application/zip', bytes: [0x50, 0x4b, 0x03, 0x04] },
  { label: 'GZIP Archive', mime: 'application/gzip', bytes: [0x1f, 0x8b] },
  { label: '7-Zip Archive', mime: 'application/x-7z-compressed', bytes: [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c] },
  { label: 'RAR Archive', mime: 'application/vnd.rar', bytes: [0x52, 0x61, 0x72, 0x21, 0x1a, 0x07] },
  { label: 'Windows PE Executable (EXE/DLL)', mime: 'application/vnd.microsoft.portable-executable', bytes: [0x4d, 0x5a] },
  { label: 'Linux ELF Binary', mime: 'application/x-elf', bytes: [0x7f, 0x45, 0x4c, 0x46] },
  { label: 'WebAssembly Module (WASM)', mime: 'application/wasm', bytes: [0x00, 0x61, 0x73, 0x6d] },
  { label: 'SQLite 3 Database', mime: 'application/vnd.sqlite3', bytes: [0x53, 0x51, 0x4c, 0x69, 0x74, 0x65, 0x20, 0x66] },
  { label: 'MP4 / ISO Media', mime: 'video/mp4', offset: 4, bytes: [0x66, 0x74, 0x79, 0x70] },
  { label: 'MP3 Audio (ID3)', mime: 'audio/mpeg', bytes: [0x49, 0x44, 0x33] },
];

export function detectFileSignature(bytes: Uint8Array): { label: string; mime: string } | null {
  for (const sig of SIGNATURES) {
    const off = sig.offset ?? 0;
    if (bytes.length < off + sig.bytes.length) continue;
    let ok = true;
    for (let i = 0; i < sig.bytes.length; i++) {
      if (bytes[off + i] !== sig.bytes[i]) {
        ok = false;
        break;
      }
    }
    if (ok) return { label: sig.label, mime: sig.mime };
  }
  return null;
}

export function formatHexDump(bytes: Uint8Array, maxBytes = 512): string {
  const len = Math.min(bytes.length, maxBytes);
  const lines: string[] = [];
  for (let offset = 0; offset < len; offset += 16) {
    const addr = offset.toString(16).padStart(8, '0');
    const hexParts: string[] = [];
    let ascii = '';
    for (let i = 0; i < 16; i++) {
      if (offset + i < len) {
        const b = bytes[offset + i];
        hexParts.push(b.toString(16).padStart(2, '0'));
        ascii += b >= 0x20 && b <= 0x7e ? String.fromCharCode(b) : '.';
      } else {
        hexParts.push('  ');
      }
      if (i === 7) hexParts.push('');
    }
    lines.push(`${addr}  ${hexParts.join(' ')}  |${ascii}|`);
  }
  return lines.join('\n');
}
