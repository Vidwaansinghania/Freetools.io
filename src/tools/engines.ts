import { lazy, type ComponentType, type LazyExoticComponent } from 'react';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Engine = LazyExoticComponent<ComponentType<any>>;

/** Shared tool engines. A tool's `engine` key in tools/meta/* picks one of these. */
export const ENGINES: Record<string, Engine> = {
  // Images
  effect: lazy(() => import('./images/ImageEffectTool')),
  photo: lazy(() => import('./images/PhotoEditorTool')),
  frame: lazy(() => import('./images/FrameTool')),
  overlay: lazy(() => import('./images/TextOverlayTool')),
  stitch: lazy(() => import('./images/StitchTool')),
  split: lazy(() => import('./images/SplitTool')),
  batch: lazy(() => import('./images/BatchImageTool')),
  convert: lazy(() => import('./images/ImageConvertTool')),
  gif: lazy(() => import('./images/GifTool')),
  icon: lazy(() => import('./images/IconTool')),
  alpha: lazy(() => import('./images/AlphaTool')),
  redact: lazy(() => import('./images/RedactTool')),
  info: lazy(() => import('./images/ImageInfoTool')),
  palette: lazy(() => import('./images/PaletteTool')),
  compare: lazy(() => import('./images/ImageCompareTool')),
  viewer: lazy(() => import('./images/ImageViewerTool')),
  ascii: lazy(() => import('./images/AsciiTool')),
  placeholder: lazy(() => import('./images/PlaceholderTool')),
  generator: lazy(() => import('./images/GeneratorTool')),
  webcam: lazy(() => import('./images/WebcamTool')),

  // Spec-driven text, calculator and reference tools
  transform: lazy(() => import('./shared/TransformTool')),
  calc: lazy(() => import('./shared/CalcTool')),
  ref: lazy(() => import('./shared/RefTool')),
  clock: lazy(() => import('./utilities/ClockTool')),
  audio: lazy(() => import('./utilities/AudioTool')),
  vcard: lazy(() => import('./utilities/VcardQrTool')),
  qrscan: lazy(() => import('./utilities/QrScanTool')),
  barcode: lazy(() => import('./utilities/BarcodeTool')),
  jsonview: lazy(() => import('./data/JsonViewTool')),
  csvchart: lazy(() => import('./data/CsvChartTool')),
  hexview: lazy(() => import('./developer/HexViewerTool')),
  keys: lazy(() => import('./developer/KeyInspectorTool')),
  playground: lazy(() => import('./developer/CssPlaygroundTool')),
  codeimg: lazy(() => import('./developer/CodeImageTool')),
  svgview: lazy(() => import('./design/SvgViewerTool')),
  social: lazy(() => import('./social/SocialTool')),
  doc: lazy(() => import('./business/DocumentTool')),
  filelist: lazy(() => import('./files/FileListTool')),
  filecompare: lazy(() => import('./files/FileCompareTool')),
  filecrypt: lazy(() => import('./files/FileCryptTool')),
  resume: lazy(() => import('./career/ResumeTool')),
  letter: lazy(() => import('./career/CoverLetterTool')),

  // PDF
  pdfRender: lazy(() => import('./pdf/PdfRenderTool')),
  pdfViewer: lazy(() => import('./pdf/PdfViewerTool')),
  pdfStudio: lazy(() => import('./pdf/PdfStudioTool')),
  pdfOrganizer: lazy(() => import('./pdf/PdfOrganizerTool')),
  pdfStamp: lazy(() => import('./pdf/PdfStampTool')),
  pdfLayout: lazy(() => import('./pdf/PdfLayoutTool')),
  pdfInspect: lazy(() => import('./pdf/PdfInspectTool')),
  pdfText: lazy(() => import('./pdf/PdfTextTool')),
  pdfSecurity: lazy(() => import('./pdf/PdfSecurityTool')),
  pdfShrink: lazy(() => import('./pdf/PdfShrinkTool')),
  pdfMarkup: lazy(() => import('./pdf/PdfMarkupTool')),
  pdfCompare: lazy(() => import('./pdf/PdfCompareTool')),
  pdfCreate: lazy(() => import('./pdf/PdfCreateTool')),
};
