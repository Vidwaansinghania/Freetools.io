import { useMemo, useState } from 'react';
import { EFFECTS, applyEffect, defaultValues, type Param, type Values } from '../../lib/imagefx';
import { bitmapToCanvas, OUT_FORMATS, type OutMime } from '../../lib/imageio';
import {
  ColorField,
  DownloadButton,
  ErrorBox,
  Grid,
  OutputControls,
  PreviewCanvas,
  RangeField,
  SelectField,
  saveCanvas,
  useRendered,
  useSingleImage,
} from '../../components/ui';

interface Props {
  /** Effect ids this tool offers. One id means no picker. */
  effects: string[];
  /** Show the original beside the result */
  compare?: boolean;
}

function ParamInput({ p, value, onChange }: { p: Param; value: number | string; onChange: (v: number | string) => void }) {
  if (p.kind === 'range')
    return <RangeField label={p.label} value={Number(value)} min={p.min} max={p.max} step={p.step} unit={p.unit} onChange={onChange} />;
  if (p.kind === 'color') return <ColorField label={p.label} value={String(value)} onChange={onChange} />;
  return <SelectField label={p.label} value={String(value)} options={p.options} onChange={onChange} />;
}

export default function ImageEffectTool({ effects, compare = true }: Props) {
  const { img, error, busy, zone } = useSingleImage();
  const [effectId, setEffectId] = useState(effects[0]);
  const [values, setValues] = useState<Record<string, Values>>(() =>
    Object.fromEntries(effects.map((id) => [id, defaultValues(EFFECTS[id])])),
  );
  const [mime, setMime] = useState<OutMime>('image/png');
  const [quality, setQuality] = useState(92);

  const def = EFFECTS[effectId];
  const v = values[effectId];
  const preview = useMemo(() => (img ? bitmapToCanvas(img.bitmap, 900) : null), [img]);
  const original = useMemo(() => (img ? bitmapToCanvas(img.bitmap) : null), [img]);

  const { out, err } = useRendered(
    () => (preview ? applyEffect(preview, def, v, preview.width / (img?.bitmap.width ?? 1)) : null),
    [preview, effectId, values],
  );

  const setValue = (key: string, val: number | string) =>
    setValues((prev) => ({ ...prev, [effectId]: { ...prev[effectId], [key]: val } }));

  const download = async () => {
    if (!original || !img) return;
    const full = applyEffect(original, def, v, 1);
    await saveCanvas(full, `${img.name}-${effectId}`, mime, quality);
  };

  return (
    <div className="space-y-5">
      {zone}
      <ErrorBox message={error || err} />
      {busy && <div className="font-mono text-xs font-bold">Reading image…</div>}

      {img && (
        <>
          <Grid cols={3}>
            {effects.length > 1 && (
              <SelectField label="Effect" value={effectId} onChange={setEffectId} options={effects.map((id) => ({ value: id, label: EFFECTS[id].label }))} />
            )}
            {def.params.map((p) => (
              <ParamInput key={p.key} p={p} value={v[p.key]} onChange={(val) => setValue(p.key, val)} />
            ))}
            <OutputControls mime={mime} setMime={setMime} quality={quality} setQuality={setQuality} formats={OUT_FORMATS} />
          </Grid>

          <div className={compare ? 'grid gap-4 md:grid-cols-2' : ''}>
            {compare && (
              <div>
                <div className="jk-label mb-1.5">Original</div>
                <PreviewCanvas source={preview} />
              </div>
            )}
            <div>
              <div className="jk-label mb-1.5">Result</div>
              <PreviewCanvas source={out} />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <DownloadButton onClick={download} label="Download full-size image" />
            <span className="font-mono text-xs text-[var(--ink-3)]">
              {img.bitmap.width} × {img.bitmap.height}px
            </span>
          </div>
        </>
      )}
    </div>
  );
}
