import {
  ArrowRightLeft, BarChart3, Braces, Columns3, Database, Eraser, FileJson, FileJson2, Filter, GitCompare, ListChecks, Merge, Rows3, Search, Shuffle, Sigma, Split, Table2, Trees, Wand2, Percent, SquareFunction, FileCode2,
} from 'lucide-react';
import type { ToolMeta } from '../../types/tool';
import { maker } from './helpers';

const { t, c, e } = maker('data');

export const DATA_META: ToolMeta[] = [
  t('csv-preview', Table2, 'CSV Preview', 'See a CSV as a clean table', ['csv', 'table', 'view']),
  t('csv-cleaner', Eraser, 'CSV Cleaner', 'Trim cells, drop blank rows and columns, and tidy headers', ['csv', 'clean', 'trim', 'blank']),
  t('csv-dedupe', Rows3, 'CSV Duplicate Remover', 'Remove duplicate rows, by whole row or by chosen columns', ['csv', 'duplicates', 'unique', 'dedupe']),
  t('csv-studio', Wand2, 'CSV Studio', 'Transpose, reorder, drop columns, number rows, and convert to JSON, Markdown or HTML', ['csv', 'transform', 'transpose', 'markdown table']),
  t('json-studio', FileJson2, 'JSON Studio', 'Format, minify, sort, clean, summarize and convert JSON', ['json', 'format', 'minify', 'sort keys']),
  t('mock-data', Database, 'Mock Data Generator', 'Fake rows as JSON, CSV or SQL from a simple column list', ['mock', 'fake', 'test data', 'faker', 'sample']),
  t('csv-analyzer', BarChart3, 'CSV Analyzer', 'Column types, missing values, min, max and mean at a glance', ['csv', 'profile', 'summary', 'statistics']),
  e('csvchart', 'csv-charts', BarChart3, 'CSV Charts', 'Bar, line, area and pie charts from a CSV, as PNG', ['csv', 'chart', 'graph', 'plot']),
  t('csv-missing', Search, 'Missing Value Analyzer', 'Find empty cells and the rows that have them', ['csv', 'missing', 'null', 'blank']),
  t('csv-split-column', Split, 'Column Splitter', 'Split one CSV column into several', ['csv', 'split', 'column', 'name']),
  t('csv-merge-columns', Merge, 'Column Merger', 'Join CSV columns into one', ['csv', 'merge', 'combine', 'concatenate']),
  t('csv-sort-filter', Filter, 'Sort & Filter Data', 'Filter rows by a rule and sort a CSV by a column', ['csv', 'sort', 'filter', 'rows']),
  e('jsonview', 'json-viewer', Trees, 'JSON Viewer', 'Browse JSON as a collapsible tree with search', ['json', 'tree', 'explorer', 'viewer']),
  t('json-schema', Braces, 'JSON Schema Generator', 'Infer a JSON Schema from sample JSON', ['json', 'schema', 'draft-07', 'validate']),
  t('json-diff', GitCompare, 'JSON Diff', 'Compare two JSON documents by path', ['json', 'diff', 'compare']),
  t('tsv-to-csv', ArrowRightLeft, 'TSV to CSV', 'Turn tab-separated data into CSV', ['tsv', 'csv', 'tab']),
  t('csv-to-tsv', ArrowRightLeft, 'CSV to TSV', 'Turn CSV into tab-separated data', ['tsv', 'csv', 'tab']),
  t('csv-delimiter', ArrowRightLeft, 'CSV Delimiter Converter', 'Switch between comma, semicolon, tab and pipe', ['csv', 'delimiter', 'semicolon', 'separator']),
  t('csv-validator', ListChecks, 'CSV Validator', 'Spot uneven rows, duplicate headers and unclosed quotes', ['csv', 'validate', 'check', 'errors']),
  t('csv-formatter', Columns3, 'CSV Formatter', 'Normalize quoting, delimiter and line endings, or align columns', ['csv', 'format', 'quote', 'align']),
  c('statistics-calculator', Sigma, 'Statistics Calculator', 'Mean, median, mode, spread, quartiles and outliers', ['statistics', 'mean', 'median', 'quartile', 'iqr']),
  c('std-deviation', SquareFunction, 'Standard Deviation Calculator', 'Sample or population standard deviation and variance', ['standard deviation', 'variance', 'sd']),
  c('percentile-calculator', Percent, 'Percentile Calculator', 'Percentiles of a list, and the rank of a value', ['percentile', 'quantile', 'rank']),
  t('json-flatten', FileJson, 'JSON Flatten', 'Collapse nested JSON into dotted keys', ['json', 'flatten', 'dot notation']),
  t('json-unflatten', FileJson, 'JSON Unflatten', 'Rebuild nested JSON from dotted keys', ['json', 'unflatten', 'nest']),
  t('jsonpath-tester', Search, 'JSONPath Tester', 'Run JSONPath queries, including filters, against your JSON', ['jsonpath', 'query', 'json', 'filter']),
  t('json-to-ts', FileCode2, 'JSON to TypeScript', 'Generate TypeScript interfaces from JSON', ['json', 'typescript', 'interface', 'types']),
  t('csv-to-sql', Database, 'CSV to SQL INSERT', 'Turn CSV rows into INSERT statements', ['csv', 'sql', 'insert', 'import']),
  t('json-to-sql', Database, 'JSON to SQL INSERT', 'Turn a JSON array into INSERT statements', ['json', 'sql', 'insert']),
  t('mock-csv', Shuffle, 'Mock CSV Generator', 'Fake CSV rows from a simple column list', ['mock', 'csv', 'fake', 'sample data']),
];
