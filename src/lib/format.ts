export function formatBytes(bytes: number, decimals = 2): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), sizes.length - 1);
  const val = bytes / Math.pow(k, i);
  return `${val.toFixed(i === 0 ? 0 : decimals)} ${sizes[i]}`;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadText(content: string, filename: string, mime = 'text/plain;charset=utf-8'): void {
  downloadBlob(new Blob([content], { type: mime }), filename);
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

/**
 * Parse 1-based page ranges such as "1-3, 5, 8-10" into sorted, deduplicated 0-based indices.
 */
export function parsePageRanges(expr: string, totalPages: number): number[] {
  if (totalPages <= 0) return [];
  const trimmed = expr.trim();
  if (!trimmed) return [];
  const result = new Set<number>();
  const tokens = trimmed.split(/[,，\s]+/).filter(Boolean);
  for (const token of tokens) {
    const rangeMatch = /^(\d+)\s*-\s*(\d+)$/.exec(token);
    if (rangeMatch) {
      let start = Number(rangeMatch[1]);
      let end = Number(rangeMatch[2]);
      if (!Number.isInteger(start) || !Number.isInteger(end)) {
        throw new Error(`Invalid range: ${token}`);
      }
      if (start > end) [start, end] = [end, start];
      if (start < 1 || end > totalPages) {
        throw new Error(`Page range out of bounds (1-${totalPages}): ${token}`);
      }
      for (let p = start; p <= end; p++) result.add(p - 1);
      continue;
    }
    const singleMatch = /^(\d+)$/.exec(token);
    if (singleMatch) {
      const p = Number(singleMatch[1]);
      if (p < 1 || p > totalPages) {
        throw new Error(`Page number out of bounds (1-${totalPages}): ${p}`);
      }
      result.add(p - 1);
      continue;
    }
    throw new Error(`Invalid page token: ${token}`);
  }
  return Array.from(result).sort((a, b) => a - b);
}
