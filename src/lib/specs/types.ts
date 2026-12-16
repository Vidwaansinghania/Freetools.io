import type { CSSProperties } from 'react';

export type FieldSpec =
  | { key: string; label: string; type: 'number'; def: number; min?: number; max?: number; step?: number }
  | { key: string; label: string; type: 'text'; def: string; placeholder?: string }
  | { key: string; label: string; type: 'select'; def: string; options: [string, string][] }
  | { key: string; label: string; type: 'check'; def: boolean }
  | { key: string; label: string; type: 'area'; def: string; rows?: number }
  | { key: string; label: string; type: 'date' | 'time' | 'datetime-local' | 'color'; def: string };

export type Values = Record<string, string | number | boolean>;

export interface TransformResult {
  text?: string;
  table?: string[][];
  error?: string;
  note?: string;
}

export interface TransformSpec {
  inputLabel?: string;
  sample?: string;
  rows?: number;
  /** No input box; the tool only has options and an output */
  noInput?: boolean;
  /** Show a Generate button that re-runs the spec for fresh random output */
  generate?: boolean;
  fields?: FieldSpec[];
  outputLabel?: string;
  ext?: string;
  mime?: string;
  run: (input: string, v: Values) => TransformResult | string | Promise<TransformResult | string>;
}

export interface CalcRow {
  label: string;
  value: string;
  big?: boolean;
}

export interface CalcResult {
  rows?: CalcRow[];
  code?: string;
  codeLabel?: string;
  preview?: CSSProperties;
  previewText?: string;
  /** CSS background for the preview stage, so glass and soft shadows can be judged on the right backdrop */
  previewBg?: string;
  swatches?: string[];
  table?: string[][];
  error?: string;
  note?: string;
}

export interface CalcSpec {
  fields: FieldSpec[];
  run: (v: Values) => CalcResult | Promise<CalcResult>;
  generate?: boolean;
}

export interface RefSpec {
  columns: string[];
  rows: string[][];
  /** Columns that get a copy button */
  copyCol?: number;
  note?: string;
}

export const num = (v: Values, k: string): number => {
  const x = v[k];
  return typeof x === 'number' ? x : Number(x);
};
export const str = (v: Values, k: string): string => String(v[k] ?? '');
export const bool = (v: Values, k: string): boolean => Boolean(v[k]);

/** Format a number with grouping and a fixed maximum of decimals */
export function fmt(n: number, d = 2): string {
  if (!Number.isFinite(n)) return '-';
  return n.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: d });
}

export function money(n: number, d = 2): string {
  if (!Number.isFinite(n)) return '-';
  return n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
}

export const fail = (error: string): { error: string } => ({ error });
