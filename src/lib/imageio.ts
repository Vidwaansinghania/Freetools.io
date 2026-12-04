import JSZip from 'jszip';

export type OutMime = 'image/png' | 'image/jpeg' | 'image/webp';

export const OUT_FORMATS: { mime: OutMime; label: string; ext: string }[] = [
  { mime: 'image/png', label: 'PNG', ext: 'png' },
  { mime: 'image/jpeg', label: 'JPEG', ext: 'jpg' },
  { mime: 'image/webp', label: 'WebP', ext: 'webp' },
];

export function extFor(mime: string): string {
  return mime === 'image/jpeg' ? 'jpg' : mime === 'image/webp' ? 'webp' : 'png';
}

export function baseName(name: string): string {
  return name.replace(/\.[^.]+$/, '') || 'image';
}

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

export function ctxOf(c: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D is not available in this browser');
  return ctx;
}

/** Decode any browser-supported image file (PNG, JPEG, WebP, AVIF, BMP, GIF first frame, SVG). */
export async function loadBitmap(file: Blob): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.decoding = 'async';
      img.src = url;
      await img.decode();
      return await createImageBitmap(img);
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

export function bitmapToCanvas(bmp: ImageBitmap | HTMLCanvasElement, maxSide = 0): HTMLCanvasElement {
  let w = bmp.width;
  let h = bmp.height;
  if (maxSide > 0 && Math.max(w, h) > maxSide) {
    const k = maxSide / Math.max(w, h);
    w = Math.round(w * k);
    h = Math.round(h * k);
  }
  const c = makeCanvas(w, h);
  ctxOf(c).drawImage(bmp, 0, 0, c.width, c.height);
  return c;
}

export function canvasToBlob(c: HTMLCanvasElement, mime: OutMime = 'image/png', quality = 0.92): Promise<Blob> {
  return new Promise((resolve, reject) => {
    c.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('The browser could not encode this image'))),
      mime,
      mime === 'image/png' ? undefined : quality,
    );
  });
}

/** JPEG has no alpha: paint white behind transparent pixels first. */
export function flattenForJpeg(src: HTMLCanvasElement, bg = '#ffffff'): HTMLCanvasElement {
  const c = makeCanvas(src.width, src.height);
  const ctx = ctxOf(c);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(src, 0, 0);
  return c;
}

export async function encodeCanvas(c: HTMLCanvasElement, mime: OutMime, quality = 0.92): Promise<Blob> {
  return canvasToBlob(mime === 'image/jpeg' ? flattenForJpeg(c) : c, mime, quality);
}

export async function zipFiles(entries: { name: string; blob: Blob }[]): Promise<Blob> {
  const zip = new JSZip();
  const used = new Set<string>();
  for (const e of entries) {
    let name = e.name;
    let n = 1;
    while (used.has(name)) {
      const dot = e.name.lastIndexOf('.');
      name = dot > 0 ? `${e.name.slice(0, dot)}-${++n}${e.name.slice(dot)}` : `${e.name}-${++n}`;
    }
    used.add(name);
    zip.file(name, e.blob);
  }
  return zip.generateAsync({ type: 'blob' });
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  let h = hex.replace('#', '').trim();
  if (h.length === 3) h = h.split('').map((x) => x + x).join('');
  const n = parseInt(h.slice(0, 6), 16);
  if (Number.isNaN(n)) return { r: 0, g: 0, b: 0 };
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

export function rgbToHex(r: number, g: number, b: number): string {
  return '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
}

export function isImageFile(f: File): boolean {
  return f.type.startsWith('image/') || /\.(avif|bmp|gif|png|jpe?g|webp|svg|ico|tiff?)$/i.test(f.name);
}

export function dataUrlToBlob(url: string): Blob {
  const [head, body] = url.split(',');
  const mime = /data:([^;]+)/.exec(head)?.[1] ?? 'application/octet-stream';
  const bin = atob(body);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return new Blob([out], { type: mime });
}
