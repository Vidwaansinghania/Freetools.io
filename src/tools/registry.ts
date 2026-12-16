import { lazy } from 'react';
import {
  Image,
  Crop,
  FileImage,
  FileCode2,
  Files,
  Scissors,
  RotateCw,
  Images,
  Braces,
  KeyRound,
  Regex,
  Binary,
  Clock,
  CalendarClock,
  Table2,
  FileJson2,
  Hash,
  GitCompareArrows,
  AlignLeft,
  CaseSensitive,
  ListFilter,
  FileText,
  Palette,
  Paintbrush,
  Layers,
  ShieldCheck,
  Fingerprint,
  Lock,
  Archive,
  FileSearch,
  QrCode,
  Ruler,
  FolderArchive,
  Wrench,
  Code2,
  Database,
  Type,
  Sparkles,
  FileSpreadsheet,
  Share2,
  Building2,
  GraduationCap,
} from 'lucide-react';
import type { CategoryMeta, ToolDefinition } from '../types/tool';
import { ENGINES } from './engines';
import { IMAGE_META } from './meta/images';
import { PDF_META } from './meta/pdf';
import { EASY_META } from './meta/easy';

export const CATEGORIES: CategoryMeta[] = [
  { id: 'images', colorVar: 'var(--blue)', icon: Image },
  { id: 'pdf', colorVar: 'var(--coral)', icon: FileText },
  { id: 'developer', colorVar: 'var(--lavender)', icon: Code2 },
  { id: 'data', colorVar: 'var(--acid)', icon: Database },
  { id: 'text', colorVar: 'var(--yellow)', icon: Type },
  { id: 'design', colorVar: 'var(--pink)', icon: Sparkles },
  { id: 'security', colorVar: 'var(--cyan)', icon: ShieldCheck },
  { id: 'files', colorVar: 'var(--mint)', icon: FolderArchive },
  { id: 'utilities', colorVar: 'var(--orange)', icon: Wrench },
  { id: 'social', colorVar: 'var(--pink)', icon: Share2 },
  { id: 'business', colorVar: 'var(--orange)', icon: Building2 },
  { id: 'career', colorVar: 'var(--mint)', icon: GraduationCap },
];

const BASE_TOOLS: ToolDefinition[] = [
  // Images
  {
    id: 'image-converter',
    category: 'images',
    icon: Image,
    featured: true,
    keywords: ['png', 'jpg', 'jpeg', 'webp', 'compress', 'convert'],
    component: lazy(() => import('./images/ImageConverterTool')),
  },
  {
    id: 'image-crop-resize',
    category: 'images',
    icon: Crop,
    keywords: ['resize', 'crop', 'rotate', 'flip', 'aspect'],
    component: lazy(() => import('./images/ImageCropResizeTool')),
  },
  {
    id: 'image-base64',
    category: 'images',
    icon: FileImage,
    keywords: ['base64', 'data url', 'css', 'img'],
    component: lazy(() => import('./images/ImageBase64Tool')),
  },
  {
    id: 'svg-to-png',
    category: 'images',
    icon: FileCode2,
    keywords: ['svg', 'png', 'rasterize', 'vector'],
    component: lazy(() => import('./images/SvgToPngTool')),
  },

  // PDF
  {
    id: 'pdf-merge',
    category: 'pdf',
    icon: Files,
    featured: true,
    keywords: ['pdf', 'merge', 'combine', 'join'],
    component: lazy(() => import('./pdf/PdfMergeTool')),
  },
  {
    id: 'pdf-split',
    category: 'pdf',
    icon: Scissors,
    keywords: ['pdf', 'split', 'extract', 'pages'],
    component: lazy(() => import('./pdf/PdfSplitTool')),
  },
  {
    id: 'pdf-rotate',
    category: 'pdf',
    icon: RotateCw,
    keywords: ['pdf', 'rotate', 'orientation'],
    component: lazy(() => import('./pdf/PdfRotateTool')),
  },
  {
    id: 'images-to-pdf',
    category: 'pdf',
    icon: Images,
    keywords: ['pdf', 'jpg', 'png', 'images to pdf'],
    component: lazy(() => import('./pdf/ImagesToPdfTool')),
  },

  // Developer
  {
    id: 'json-formatter',
    category: 'developer',
    icon: Braces,
    featured: true,
    keywords: ['json', 'format', 'pretty', 'minify', 'validate'],
    component: lazy(() => import('./developer/JsonFormatterTool')),
  },
  {
    id: 'jwt-decoder',
    category: 'developer',
    icon: KeyRound,
    keywords: ['jwt', 'token', 'bearer', 'oauth', 'decode'],
    component: lazy(() => import('./developer/JwtDecoderTool')),
  },
  {
    id: 'regex-tester',
    category: 'developer',
    icon: Regex,
    featured: true,
    keywords: ['regex', 'regexp', 'pattern', 'match'],
    component: lazy(() => import('./developer/RegexTesterTool')),
  },
  {
    id: 'base64-codec',
    category: 'developer',
    icon: Binary,
    keywords: ['base64', 'url', 'urlencode', 'html', 'entity'],
    component: lazy(() => import('./developer/Base64CodecTool')),
  },
  {
    id: 'cron-parser',
    category: 'developer',
    icon: CalendarClock,
    keywords: ['cron', 'crontab', 'schedule'],
    component: lazy(() => import('./developer/CronParserTool')),
  },
  {
    id: 'timestamp-converter',
    category: 'developer',
    icon: Clock,
    keywords: ['unix', 'epoch', 'timestamp', 'date', 'iso'],
    component: lazy(() => import('./developer/TimestampConverterTool')),
  },

  // Data
  {
    id: 'csv-json-converter',
    category: 'data',
    icon: Table2,
    keywords: ['csv', 'json', 'tsv', 'excel', 'table'],
    component: lazy(() => import('./data/CsvJsonTool')),
  },
  {
    id: 'yaml-json-converter',
    category: 'data',
    icon: FileJson2,
    keywords: ['yaml', 'yml', 'json', 'config'],
    component: lazy(() => import('./data/YamlJsonTool')),
  },
  {
    id: 'number-base-converter',
    category: 'data',
    icon: Hash,
    keywords: ['hex', 'bin', 'oct', 'dec', 'binary', 'bigint'],
    component: lazy(() => import('./data/NumberBaseTool')),
  },
  {
    id: 'diff-checker',
    category: 'data',
    icon: GitCompareArrows,
    featured: true,
    keywords: ['diff', 'compare', 'patch', 'text'],
    component: lazy(() => import('./data/DiffCheckerTool')),
  },

  // Text
  {
    id: 'word-counter',
    category: 'text',
    icon: AlignLeft,
    keywords: ['word', 'count', 'char', 'cjk', 'reading time'],
    component: lazy(() => import('./text/WordCounterTool')),
  },
  {
    id: 'case-converter',
    category: 'text',
    icon: CaseSensitive,
    keywords: ['camel', 'snake', 'kebab', 'pascal', 'upper', 'lower'],
    component: lazy(() => import('./text/CaseConverterTool')),
  },
  {
    id: 'text-cleaner',
    category: 'text',
    icon: ListFilter,
    keywords: ['dedupe', 'unique', 'sort', 'trim', 'lines'],
    component: lazy(() => import('./text/TextCleanerTool')),
  },
  {
    id: 'markdown-preview',
    category: 'text',
    icon: FileSpreadsheet,
    keywords: ['markdown', 'md', 'html', 'preview'],
    component: lazy(() => import('./text/MarkdownPreviewTool')),
  },

  // Design
  {
    id: 'color-converter',
    category: 'design',
    icon: Palette,
    featured: true,
    keywords: ['color', 'hex', 'rgb', 'hsl', 'hsv', 'wcag', 'contrast'],
    component: lazy(() => import('./design/ColorConverterTool')),
  },
  {
    id: 'gradient-generator',
    category: 'design',
    icon: Paintbrush,
    keywords: ['gradient', 'css', 'linear', 'radial', 'conic'],
    component: lazy(() => import('./design/GradientGeneratorTool')),
  },
  {
    id: 'box-shadow-studio',
    category: 'design',
    icon: Layers,
    keywords: ['shadow', 'box-shadow', 'css', 'brutalist'],
    component: lazy(() => import('./design/BoxShadowTool')),
  },

  // Security
  {
    id: 'password-generator',
    category: 'security',
    icon: ShieldCheck,
    featured: true,
    keywords: ['password', 'passphrase', 'random', 'entropy'],
    component: lazy(() => import('./security/PasswordGeneratorTool')),
  },
  {
    id: 'hash-generator',
    category: 'security',
    icon: Fingerprint,
    keywords: ['md5', 'sha1', 'sha256', 'sha512', 'checksum', 'digest'],
    component: lazy(() => import('./security/HashGeneratorTool')),
  },
  {
    id: 'uuid-generator',
    category: 'security',
    icon: KeyRound,
    keywords: ['uuid', 'guid', 'ulid', 'nanoid', 'id'],
    component: lazy(() => import('./security/UuidGeneratorTool')),
  },
  {
    id: 'aes-encrypt',
    category: 'security',
    icon: Lock,
    keywords: ['aes', 'gcm', 'encrypt', 'decrypt', 'crypto', 'pbkdf2'],
    component: lazy(() => import('./security/AesEncryptTool')),
  },

  // Files
  {
    id: 'zip-studio',
    category: 'files',
    icon: Archive,
    keywords: ['zip', 'archive', 'unzip', 'compress', 'extract'],
    component: lazy(() => import('./files/ZipStudioTool')),
  },
  {
    id: 'file-inspector',
    category: 'files',
    icon: FileSearch,
    keywords: ['hex', 'magic', 'binary', 'mime', 'header', 'pe', 'elf'],
    component: lazy(() => import('./files/FileInspectorTool')),
  },

  // Utilities
  {
    id: 'qr-generator',
    category: 'utilities',
    icon: QrCode,
    featured: true,
    keywords: ['qr', 'qrcode', 'wifi', 'barcode', 'svg', 'png'],
    component: lazy(() => import('./utilities/QrGeneratorTool')),
  },
  {
    id: 'unit-converter',
    category: 'utilities',
    icon: Ruler,
    keywords: ['unit', 'bytes', 'kb', 'mb', 'gb', 'px', 'rem', 'temperature'],
    component: lazy(() => import('./utilities/UnitConverterTool')),
  },
];

export const EXTRA_META = [...IMAGE_META, ...PDF_META, ...EASY_META];

export const TOOLS: ToolDefinition[] = [
  ...BASE_TOOLS,
  ...EXTRA_META.map((meta) => ({
    id: meta.id,
    category: meta.category,
    icon: meta.icon,
    keywords: meta.keywords,
    component: ENGINES[meta.engine],
    props: meta.props,
  })),
];

export function getToolById(id: string): ToolDefinition | undefined {
  return TOOLS.find((tool) => tool.id === id);
}
