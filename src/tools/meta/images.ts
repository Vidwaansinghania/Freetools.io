import {
  Aperture,
  Brush,
  Camera,
  Circle,
  Combine,
  Contrast,
  Crop,
  Droplets,
  Eraser,
  Eye,
  EyeOff,
  FileImage,
  Film,
  Frame,
  GitCompare,
  Globe,
  Grid3x3,
  Images,
  Info,
  Laptop,
  Layers,
  LayoutGrid,
  Monitor,
  Palette,
  Pipette,
  RotateCw,
  Ruler,
  Scissors,
  Smartphone,
  Sparkles,
  Square,
  Stamp,
  Sun,
  Type,
  Wand2,
  type LucideIcon,
} from 'lucide-react';
import type { ToolMeta } from '../../types/tool';

type Props = Record<string, unknown> | undefined;

function m(id: string, icon: LucideIcon, title: string, summary: string, engine: string, props?: Props, keywords: string[] = []): ToolMeta {
  return { id, category: 'images', icon, title, summary, engine, props, keywords };
}

const FX = 'effect';
const ALL_EFFECTS = ['duotone', 'halftone', 'sketch', 'emboss', 'edges', 'posterize', 'threshold', 'pixelate', 'colorize', 'vignette', 'grain', 'solarize'];

export const IMAGE_META: ToolMeta[] = [
  // Effects and filters (pixel engine)
  m('image-filters', Wand2, 'Image Filters', 'Film looks: Noir, Warm, Cool, Matte, Vintage and more', FX, { effects: ['preset'] }, ['filter', 'instagram', 'noir', 'vintage']),
  m('image-effects', Sparkles, 'Image Effects', 'Duotone, halftone, sketch, emboss, edges, posterize and more', FX, { effects: ALL_EFFECTS }, ['effect']),
  m('grayscale-image', Contrast, 'Grayscale Image', 'Convert a photo to black and white', FX, { effects: ['grayscale'] }, ['black and white', 'monochrome']),
  m('sepia-filter', Sun, 'Sepia Filter', 'Warm vintage brown tones', FX, { effects: ['sepia'] }, ['vintage', 'brown']),
  m('invert-image', Contrast, 'Invert Colors', 'Make a negative of an image', FX, { effects: ['invert'] }, ['negative']),
  m('duotone-generator', Palette, 'Duotone Effect', 'Map shadows and highlights to two colors', FX, { effects: ['duotone'] }, ['two color']),
  m('posterize-image', Layers, 'Posterize Image', 'Reduce an image to a few color levels', FX, { effects: ['posterize'] }, ['poster']),
  m('threshold-image', Contrast, 'Black & White Threshold', 'Pure black and white with an adjustable cutoff', FX, { effects: ['threshold'] }, ['bitmap', 'binary']),
  m('emboss-image', Layers, 'Emboss Effect', 'Raised relief look', FX, { effects: ['emboss'] }, ['relief']),
  m('edge-detection', Aperture, 'Edge Detection', 'Sobel edges: outlines of an image', FX, { effects: ['edges'] }, ['sobel', 'outline']),
  m('photo-to-sketch', Brush, 'Photo to Pencil Sketch', 'Turn a photo into a pencil drawing', FX, { effects: ['sketch'] }, ['drawing', 'pencil']),
  m('halftone-generator', Grid3x3, 'Halftone Generator', 'Comic-style dot screens', FX, { effects: ['halftone'] }, ['dots', 'comic', 'print']),
  m('pixel-art-maker', Grid3x3, 'Pixelate Image', 'Blocky pixel-art look for the whole image', FX, { effects: ['pixelate'] }, ['pixel art', 'mosaic']),
  m('colorize-image', Palette, 'Colorize Image', 'Tint a whole image with one color', FX, { effects: ['colorize'] }, ['tint']),
  m('vignette-effect', Aperture, 'Vignette', 'Darken the edges to focus attention', FX, { effects: ['vignette'] }, ['dark edges']),
  m('film-grain', Film, 'Film Grain', 'Add analog grain and noise', FX, { effects: ['grain'] }, ['noise']),
  m('blur-image', Droplets, 'Blur Image', 'Blur a whole image, for backgrounds', FX, { effects: ['blur'] }, ['gaussian']),
  m('sharpen-image', Aperture, 'Sharpen Image', 'Crisper detail', FX, { effects: ['sharpen'] }, ['focus']),
  m('gamma-correction', Sun, 'Gamma Correction', 'Brighten or darken midtones', FX, { effects: ['gamma'] }, ['brightness', 'midtones']),
  m('hue-shift', Palette, 'Hue Shift', 'Rotate every color around the color wheel', FX, { effects: ['hue'] }, ['color wheel']),
  m('solarize-image', Sun, 'Solarize', 'Partially inverted, surreal tones', FX, { effects: ['solarize'] }, []),
  m('image-color-blindness', Eye, 'Color Blindness Check (Image)', 'Preview a screenshot or chart under four types of color blindness', FX, { effects: ['colorblind'] }, ['accessibility', 'a11y']),
  m('color-blindness-simulator', Eye, 'Color Blindness Simulator', 'See how an image looks with protanopia, deuteranopia or tritanopia', FX, { effects: ['colorblind'] }, ['accessibility', 'a11y']),

  // Editors
  m('photo-editor', Wand2, 'Photo Editor', 'Brightness, contrast, saturation, crop, rotate and flip in one place', 'photo', undefined, ['edit', 'adjust', 'crop']),
  m('screenshot-studio', Monitor, 'Screenshot Studio', 'Put a screenshot on a gradient with a window frame and shadow', 'frame', { kind: 'studio' }, ['screenshot', 'beautify', 'mockup']),

  // Frames and mockups
  m('image-border', Frame, 'Add Border & Frame', 'Borders, padding, shadows and a background around photos', 'frame', { kind: 'border' }, ['frame', 'padding']),
  m('rounded-corners', Square, 'Rounded Corners', 'Round the corners of any image for a transparent PNG', 'frame', { kind: 'rounded' }, ['round', 'radius']),
  m('circle-crop', Circle, 'Circle Crop', 'Crop to a circle, for avatars and profile photos', 'frame', { kind: 'circle' }, ['avatar', 'profile picture']),
  m('browser-mockup', Globe, 'Browser Mockup', 'Wrap a screenshot in a browser window', 'frame', { kind: 'browser' }, ['chrome', 'window']),
  m('macos-window-frame', Monitor, 'macOS Window Frame', 'Add a macOS title bar with traffic lights', 'frame', { kind: 'macos' }, ['mac', 'apple']),
  m('windows-window-frame', Monitor, 'Windows Window Frame', 'Add a Windows title bar to a screenshot', 'frame', { kind: 'windows' }, ['win', 'microsoft']),
  m('phone-mockup', Smartphone, 'Phone Mockup', 'Place a screenshot inside a phone frame', 'frame', { kind: 'phone' }, ['iphone', 'android', 'device']),
  m('laptop-mockup', Laptop, 'Laptop Mockup', 'Place a screenshot inside a laptop frame', 'frame', { kind: 'laptop' }, ['macbook', 'device']),

  // Text on images
  m('meme-generator', Type, 'Meme Generator', 'Top and bottom text in classic meme style', 'overlay', { mode: 'meme' }, ['impact']),
  m('add-caption', Type, 'Add Caption to Image', 'Add a caption bar above or below an image', 'overlay', { mode: 'caption' }, ['subtitle']),
  m('add-text-to-image', Type, 'Add Text to Image', 'Place text anywhere on a picture', 'overlay', { mode: 'text' }, ['label', 'write']),
  m('image-watermark', Stamp, 'Image Watermark', 'Stamp text across one or many images', 'overlay', { mode: 'watermark' }, ['copyright', 'protect']),

  // Combine and split
  m('screenshot-stitch-vertical', Combine, 'Stitch Screenshots (Vertical)', 'Combine screenshots into one long image', 'stitch', { mode: 'vertical' }, ['long screenshot', 'merge']),
  m('screenshot-stitch-horizontal', Combine, 'Stitch Images (Side by Side)', 'Join images in a row', 'stitch', { mode: 'horizontal' }, ['merge']),
  m('image-combine', Combine, 'Image Combiner', 'Join images side by side or stacked', 'stitch', { mode: 'combine' }, ['merge', 'collage']),
  m('contact-sheet', LayoutGrid, 'Contact Sheet', 'Lay out many images in a captioned grid', 'stitch', { mode: 'contact' }, ['grid', 'thumbnails']),
  m('image-split', Scissors, 'Image Splitter', 'Cut an image into a grid of tiles', 'split', { mode: 'split' }, ['tiles', 'instagram grid']),
  m('sprite-sheet-generator', Images, 'Sprite Sheet Generator', 'Pack many images into one sheet with CSS offsets', 'split', { mode: 'sprite' }, ['css sprite', 'atlas']),

  // Batch and conversion
  m('batch-resize', Ruler, 'Batch Resize', 'Resize dozens of images at once', 'batch', { sections: ['resize'], preset: { resizeMode: 'width' } }, ['bulk', 'many']),
  m('batch-rotate', RotateCw, 'Batch Rotate', 'Rotate or flip many images at once', 'batch', { sections: ['rotate'], preset: { rotate: 90 } }, ['bulk', 'flip']),
  m('batch-crop', Crop, 'Batch Crop to Ratio', 'Crop many images to 1:1, 4:5, 16:9 and more', 'batch', { sections: ['crop'], preset: { ratio: '1:1' } }, ['bulk', 'aspect']),
  m('image-transform', Crop, 'Rotate, Flip & Crop (Batch)', 'Rotate, flip, crop to a ratio and resize, one image or hundreds', 'batch', { sections: ['crop', 'resize', 'rotate'] }, ['bulk']),
  m('batch-images', Images, 'Batch Image Processor', 'Resize, crop, rotate and re-save many images in one pass', 'batch', { sections: ['crop', 'resize', 'rotate'] }, ['bulk', 'pipeline']),
  m('avif-to-jpg', FileImage, 'AVIF to JPG', 'Convert AVIF images to JPG', 'convert', { from: 'AVIF', accept: 'image/avif,.avif', to: 'image/jpeg' }, ['avif']),
  m('avif-to-png', FileImage, 'AVIF to PNG', 'Convert AVIF images to PNG', 'convert', { from: 'AVIF', accept: 'image/avif,.avif', to: 'image/png' }, ['avif']),
  m('bmp-to-png', FileImage, 'BMP to PNG', 'Convert BMP images to PNG', 'convert', { from: 'BMP', accept: 'image/bmp,.bmp', to: 'image/png' }, ['bmp', 'bitmap']),
  m('gif-to-png', FileImage, 'GIF to PNG', 'Convert GIF images to PNG', 'convert', { from: 'GIF', accept: 'image/gif,.gif', to: 'image/png' }, ['gif']),
  m('gif-maker', Film, 'GIF Maker', 'Turn a set of images into an animated GIF', 'gif', { mode: 'make' }, ['animation', 'animated']),
  m('gif-frames', Film, 'GIF Frame Extractor', 'Split an animated GIF into PNG frames', 'gif', { mode: 'frames' }, ['animation', 'split']),

  // Icons
  m('favicon-generator', Globe, 'Favicon Generator', 'Make favicon.ico and every PNG size from one image', 'icon', { kind: 'favicon' }, ['favicon', 'website icon']),
  m('text-favicon', Type, 'Letter / Emoji Favicon', 'Make a favicon from a letter or an emoji', 'icon', { kind: 'text' }, ['favicon', 'emoji']),
  m('image-to-ico', FileImage, 'Image to ICO', 'Convert an image to a multi-size .ico file', 'icon', { kind: 'ico' }, ['icon', 'windows']),
  m('app-icon-generator', Smartphone, 'App Icon Generator', 'iOS, Android and PWA icon sizes from one image', 'icon', { kind: 'app-icon' }, ['ios', 'android', 'pwa']),

  // Cutouts and privacy
  m('remove-background', Eraser, 'Remove Solid Background', 'Make a solid-color background transparent', 'alpha', { mode: 'solid' }, ['cutout', 'transparent', 'background remover']),
  m('remove-white-background', Eraser, 'Remove White Background', 'Turn white into transparent in one click', 'alpha', { mode: 'white' }, ['cutout', 'transparent', 'logo']),
  m('signature-extractor', Eraser, 'Signature Extractor', 'Lift a signature off paper into a transparent PNG', 'alpha', { mode: 'signature' }, ['sign', 'ink']),
  m('green-screen-remover', Eraser, 'Green Screen Remover', 'Key out a green or blue screen', 'alpha', { mode: 'green' }, ['chroma key']),
  m('image-redact', EyeOff, 'Blur & Redact', 'Hide faces, names and numbers before sharing', 'redact', { defaultStyle: 'blur' }, ['privacy', 'censor', 'hide']),
  m('image-pixelate', Grid3x3, 'Pixelate', 'Pixelate selected areas of an image', 'redact', { defaultStyle: 'pixelate' }, ['censor', 'mosaic']),
  m('remove-metadata', EyeOff, 'Remove Metadata', 'Strip EXIF and GPS data from photos', 'info', { mode: 'strip' }, ['exif', 'privacy', 'gps']),
  m('image-metadata', Info, 'Image Metadata', 'Inspect EXIF, camera, GPS and dimensions', 'info', { mode: 'metadata' }, ['exif', 'camera']),
  m('image-dimensions', Ruler, 'Image Dimensions', 'Width, height, aspect ratio and megapixels', 'info', { mode: 'dimensions' }, ['size', 'resolution']),

  // Analysis and viewing
  m('color-extractor', Pipette, 'Color Extractor', 'Pull the dominant colors out of an image', 'palette', { mode: 'extractor' }, ['dominant', 'eyedropper']),
  m('image-palette', Palette, 'Palette from Image', 'Turn a photo into a CSS-ready palette', 'palette', { mode: 'palette' }, ['css variables', 'tailwind']),
  m('image-compare', GitCompare, 'Image Compare', 'Compare two images with a slider or difference view', 'compare', undefined, ['diff', 'before after']),
  m('image-viewer', Eye, 'Image Viewer', 'Zoom, pan and flip through images with the keyboard', 'viewer', undefined, ['gallery', 'view']),

  // Generators
  m('image-to-ascii', Type, 'Image to ASCII Art', 'Turn a picture into text characters', 'ascii', undefined, ['text art']),
  m('placeholder-image', Square, 'Placeholder Image Generator', 'Make a placeholder of any size as PNG or SVG', 'placeholder', undefined, ['dummy', 'mockup']),
  m('background-generator', Palette, 'Background Generator', 'Gradient backgrounds in any size', 'generator', { kind: 'background' }, ['wallpaper', 'gradient']),
  m('mesh-gradient-generator', Palette, 'Mesh Gradient Generator', 'Soft multi-color mesh gradients', 'generator', { kind: 'mesh' }, ['aurora', 'blur']),
  m('pattern-generator', Grid3x3, 'Pattern Generator', 'Dots, grids, stripes, waves and more as PNG', 'generator', { kind: 'pattern' }, ['tile', 'texture']),
  m('noise-texture-generator', Layers, 'Noise Texture Generator', 'Seamless grain and noise textures', 'generator', { kind: 'noise' }, ['grain', 'texture']),
  m('css-pattern-generator', Grid3x3, 'CSS Pattern Generator', 'Pure-CSS background patterns you can paste', 'generator', { kind: 'css-pattern' }, ['background', 'css']),
  m('webcam-photo', Camera, 'Webcam Photo', 'Take a photo with your camera. It never leaves your device', 'webcam', undefined, ['camera', 'selfie']),
];
