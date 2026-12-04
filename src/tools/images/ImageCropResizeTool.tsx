import { useEffect, useRef, useState } from 'react';
import { Download, FlipHorizontal, FlipVertical, RotateCw } from 'lucide-react';
import { FileDropZone } from '../../components/FileDropZone';
import { downloadBlob } from '../../lib/format';
import { useI18n } from '../../i18n';

type AspectPreset = 'original' | '1:1' | '16:9' | '4:3' | '9:16';

export default function ImageCropResizeTool() {
  const { t } = useI18n();
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [fileName, setFileName] = useState('image');
  const [aspect, setAspect] = useState<AspectPreset>('original');
  const [width, setWidth] = useState(800);
  const [height, setHeight] = useState(600);
  const [rotation, setRotation] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const loadImage = (files: File[]) => {
    const file = files[0];
    if (!file) return;
    setFileName(file.name.replace(/\.[^.]+$/, ''));
    const url = URL.createObjectURL(file);
    const el = new Image();
    el.onload = () => {
      setImg(el);
      setWidth(el.naturalWidth);
      setHeight(el.naturalHeight);
      setRotation(0);
      setFlipH(false);
      setFlipV(false);
      setAspect('original');
      URL.revokeObjectURL(url);
    };
    el.src = url;
  };

  useEffect(() => {
    if (!img) return;
    const ratios: Record<Exclude<AspectPreset, 'original'>, number> = {
      '1:1': 1,
      '16:9': 16 / 9,
      '4:3': 4 / 3,
      '9:16': 9 / 16,
    };
    if (aspect === 'original') {
      setWidth(img.naturalWidth);
      setHeight(img.naturalHeight);
    } else {
      const r = ratios[aspect];
      const base = Math.min(img.naturalWidth, Math.round(img.naturalHeight * r));
      setWidth(Math.max(1, base));
      setHeight(Math.max(1, Math.round(base / r)));
    }
  }, [aspect, img]);

  useEffect(() => {
    if (!img || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const targetW = Math.max(1, Math.min(8000, width));
    const targetH = Math.max(1, Math.min(8000, height));
    const swapped = rotation % 180 !== 0;
    canvas.width = swapped ? targetH : targetW;
    canvas.height = swapped ? targetW : targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Center-crop source rect to match target aspect ratio
    const srcRatio = img.naturalWidth / img.naturalHeight;
    const dstRatio = targetW / targetH;
    let sx = 0;
    let sy = 0;
    let sw = img.naturalWidth;
    let sh = img.naturalHeight;
    if (srcRatio > dstRatio) {
      sw = img.naturalHeight * dstRatio;
      sx = (img.naturalWidth - sw) / 2;
    } else {
      sh = img.naturalWidth / dstRatio;
      sy = (img.naturalHeight - sh) / 2;
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
    ctx.drawImage(img, sx, sy, sw, sh, -targetW / 2, -targetH / 2, targetW, targetH);
    ctx.restore();
  }, [img, width, height, rotation, flipH, flipV]);

  const handleExport = () => {
    canvasRef.current?.toBlob((blob) => {
      if (blob) downloadBlob(blob, `${fileName}-edited.png`);
    }, 'image/png');
  };

  return (
    <div className="space-y-5">
      <FileDropZone accept="image/*" onFiles={loadImage} />

      {img && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="jk-label mb-1 block">Aspect Ratio</label>
              <select value={aspect} onChange={(e) => setAspect(e.target.value as AspectPreset)} className="jk-select">
                <option value="original">Original</option>
                <option value="1:1">1:1 (Square)</option>
                <option value="16:9">16:9 (Widescreen)</option>
                <option value="4:3">4:3</option>
                <option value="9:16">9:16 (Portrait)</option>
              </select>
            </div>
            <div>
              <label className="jk-label mb-1 block">Width (px)</label>
              <input
                type="number"
                min={1}
                max={8000}
                value={width}
                onChange={(e) => setWidth(Math.max(1, Number(e.target.value) || 1))}
                className="jk-input"
              />
            </div>
            <div>
              <label className="jk-label mb-1 block">Height (px)</label>
              <input
                type="number"
                min={1}
                max={8000}
                value={height}
                onChange={(e) => setHeight(Math.max(1, Number(e.target.value) || 1))}
                className="jk-input"
              />
            </div>
            <div className="flex items-end gap-2">
              <button
                type="button"
                onClick={() => setRotation((r) => (r + 90) % 360)}
                className="jk-btn flex-1"
                title="Rotate 90°"
              >
                <RotateCw className="size-4" />
                <span>{rotation}°</span>
              </button>
              <button
                type="button"
                onClick={() => setFlipH((v) => !v)}
                className={`jk-btn ${flipH ? 'jk-btn-primary' : ''}`}
                title="Flip Horizontal"
              >
                <FlipHorizontal className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => setFlipV((v) => !v)}
                className={`jk-btn ${flipV ? 'jk-btn-primary' : ''}`}
                title="Flip Vertical"
              >
                <FlipVertical className="size-4" />
              </button>
            </div>
          </div>

          <div className="jk-card-flat flex flex-col items-center gap-4 bg-[var(--paper-2)] p-4">
            <canvas
              ref={canvasRef}
              className="max-h-[420px] max-w-full rounded border border-[var(--ink)] bg-white object-contain"
            />
            <button type="button" onClick={handleExport} className="jk-btn jk-btn-primary">
              <Download className="size-4" />
              <span>{t.common.download} PNG</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}
