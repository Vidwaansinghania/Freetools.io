declare module '*?worker&inline' {
  const InlineWorker: { new (): Worker };
  export default InlineWorker;
}

declare module 'gifenc' {
  export type Palette = number[][];
  export function GIFEncoder(): {
    writeFrame(index: Uint8Array, width: number, height: number, opts?: { palette?: Palette; delay?: number; repeat?: number; transparent?: boolean; transparentIndex?: number; first?: boolean; dispose?: number }): void;
    finish(): void;
    bytes(): Uint8Array;
    bytesView(): Uint8Array;
  };
  export function quantize(rgba: Uint8Array | Uint8ClampedArray, maxColors: number, opts?: { format?: string; oneBitAlpha?: boolean | number }): Palette;
  export function applyPalette(rgba: Uint8Array | Uint8ClampedArray, palette: Palette, format?: string): Uint8Array;
}

declare module 'exifr/dist/lite.esm.js' {
  export function parse(input: Blob | ArrayBuffer | string, options?: Record<string, unknown> | boolean): Promise<Record<string, unknown> | undefined>;
  const exifr: { parse: typeof parse };
  export default exifr;
}
