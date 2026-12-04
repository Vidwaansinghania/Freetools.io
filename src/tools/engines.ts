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
};
