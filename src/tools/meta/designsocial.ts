import {
  Blend, Box, CircleDot, Eye, Facebook, FileCode2, Hash, Image, Instagram, Layers, Linkedin, MessageSquare, Palette, Printer, Radius, Ruler, Scaling, Share2, Square, Text, TextCursor, Twitter, Type, Waves, Youtube,
  AlignLeft, ArrowDownUp, Baseline, Captions, Gauge, Grid2x2, ListOrdered, MousePointerClick, Shapes, Sparkles, UserCircle, ScanSearch, Frame, Split,
} from 'lucide-react';
import type { ToolMeta } from '../../types/tool';
import { maker } from './helpers';

const d = maker('design');
const s = maker('social');

export const DESIGN_META: ToolMeta[] = [
  d.e('svgview', 'svg-viewer', Eye, 'SVG Viewer', 'Preview SVG code or files on any background', ['svg', 'preview', 'vector', 'viewer']),
  d.c('palette-generator', Palette, 'Palette Generator', 'Harmonious color schemes from one base color', ['palette', 'color scheme', 'complementary', 'triadic', 'analogous']),
  d.c('border-radius', Radius, 'Border Radius', 'Round each corner and copy the CSS', ['border-radius', 'corners', 'rounded']),
  d.c('type-scale', Type, 'Type Scale', 'A modular font-size scale as CSS variables', ['type scale', 'modular scale', 'typography', 'ratio']),
  d.r('font-pairing', Baseline, 'Font Pairing', 'Heading and body pairs that use fonts already on your device', ['font pairing', 'typography', 'combinations']),
  d.c('font-preview', Text, 'Font Preview', 'See your text in the fonts installed on your device', ['font', 'preview', 'typography', 'specimen']),
  d.t('svg-optimizer', FileCode2, 'SVG Optimizer', 'Shrink SVG by removing metadata, comments and extra decimals', ['svg', 'optimize', 'minify', 'svgo']),
  d.t('svg-inspector', ScanSearch, 'SVG Inspector', 'Size, viewBox, colors, fonts and element counts of an SVG', ['svg', 'inspect', 'analyze', 'viewbox']),
  d.c('spacing-scale', Ruler, 'Spacing Calculator', 'A spacing scale in px and rem, ready as CSS variables', ['spacing', 'scale', 'padding', 'margin']),
  d.c('text-shadow', TextCursor, 'Text Shadow Generator', 'Layered text shadows and glow with live preview', ['text-shadow', 'glow', 'css']),
  d.c('glassmorphism', Blend, 'Glassmorphism Generator', 'Frosted-glass CSS with backdrop blur', ['glass', 'frosted', 'backdrop-filter', 'blur']),
  d.c('neumorphism', Layers, 'Neumorphism Generator', 'Soft raised and pressed surfaces', ['neumorphism', 'soft ui', 'shadow']),
  d.c('neo-brutalism', Box, 'Neo-Brutalism Generator', 'Hard shadows, thick borders and flat color', ['brutalism', 'neo-brutalist', 'hard shadow']),
  d.c('css-button', MousePointerClick, 'CSS Button Generator', 'Style a button and copy the CSS with hover states', ['button', 'css', 'cta']),
  d.c('css-blob', Shapes, 'CSS Blob Generator', 'Organic blob shapes as CSS or SVG', ['blob', 'shape', 'organic', 'svg']),
  d.c('css-noise', Waves, 'CSS Noise Generator', 'Grainy noise textures as an inline SVG background', ['noise', 'grain', 'texture', 'feturbulence']),
  d.c('responsive-font', Scaling, 'Responsive Font Calculator', 'A fluid type scale for every heading, as clamp() values', ['fluid', 'responsive', 'clamp', 'typography']),
  d.c('dpi-print-size', Printer, 'DPI & Print Size', 'Print size from pixels, and the pixels a print needs', ['dpi', 'print', 'ppi', 'resolution']),
];

export const SOCIAL_META: ToolMeta[] = [
  s.t('social-counter', MessageSquare, 'Social Text Counter', 'Check a post against the character limits of each platform', ['character count', 'limit', 'twitter', 'instagram', 'linkedin']),
  s.t('hashtag-organizer', Hash, 'Hashtag Organizer', 'De-duplicate, sort and trim a pile of hashtags', ['hashtag', 'organize', 'sort', 'instagram']),
  s.c('share-links', Share2, 'Share Link Generator', 'Share URLs for X, Facebook, LinkedIn, WhatsApp and more', ['share', 'link', 'intent', 'social buttons']),
  s.e('social', 'social-image-maker', Sparkles, 'Social Image Maker', 'Headline posts for any platform size, with gradient or photo backgrounds', ['social', 'post', 'quote', 'graphic']),
  s.t('caption-formatter', Captions, 'Caption Formatter', 'Keep line breaks and bullets in Instagram and LinkedIn captions', ['caption', 'instagram', 'line breaks', 'format']),
  s.e('social', 'social-image-resizer', Frame, 'Social Image Resizer', 'Fit a picture to any platform size', ['resize', 'crop', 'social', 'dimensions'], { mode: 'resize' }),
  s.e('social', 'instagram-post', Instagram, 'Instagram Post (1080×1080)', 'A square post graphic', ['instagram', 'square', 'post'], { w: 1080, h: 1080 }),
  s.e('social', 'instagram-story', Instagram, 'Instagram Story (1080×1920)', 'A full-screen story or reel cover', ['instagram', 'story', 'reel', 'vertical'], { w: 1080, h: 1920 }),
  s.e('social', 'x-post-image', Twitter, 'X / Twitter Post Image (1600×900)', 'A 16:9 image for posts on X', ['x', 'twitter', 'post', 'image'], { w: 1600, h: 900 }),
  s.e('social', 'x-header', Twitter, 'X / Twitter Header (1500×500)', 'A profile header for X', ['x', 'twitter', 'header', 'banner'], { w: 1500, h: 500, title: 'Your name or tagline' }),
  s.e('social', 'linkedin-post', Linkedin, 'LinkedIn Post (1200×627)', 'A link-sized image for LinkedIn posts', ['linkedin', 'post', 'image'], { w: 1200, h: 627 }),
  s.e('social', 'linkedin-banner', Linkedin, 'LinkedIn Banner (1584×396)', 'A profile banner for LinkedIn', ['linkedin', 'banner', 'cover', 'background'], { w: 1584, h: 396, title: 'What you do, in one line' }),
  s.e('social', 'youtube-thumbnail', Youtube, 'YouTube Thumbnail (1280×720)', 'A bold 16:9 thumbnail', ['youtube', 'thumbnail', 'video'], { w: 1280, h: 720, title: 'WATCH THIS' }),
  s.e('social', 'youtube-banner', Youtube, 'YouTube Banner (2560×1440)', 'A channel art banner', ['youtube', 'banner', 'channel art'], { w: 2560, h: 1440, title: 'Channel name' }),
  s.e('social', 'profile-picture-maker', UserCircle, 'Profile Picture Maker', 'Crop a photo into a circle, rounded square or square, with a border', ['avatar', 'profile', 'circle crop', 'headshot'], { mode: 'profile' }),
  s.t('line-breaks', ArrowDownUp, 'Line Break Formatter', 'Join, add, remove or wrap line breaks', ['line breaks', 'newline', 'paragraph', 'wrap']),
  s.t('hashtag-formatter', Hash, 'Hashtag Formatter', 'Turn phrases into clean #CamelCase hashtags', ['hashtag', 'format', 'camelcase']),
  s.t('thread-splitter', ListOrdered, 'Thread Splitter', 'Split long text into numbered posts under a character limit', ['thread', 'split', 'tweet', 'numbered']),
];

void [Facebook, Image, CircleDot, Square, AlignLeft, Gauge, Grid2x2, Split];
