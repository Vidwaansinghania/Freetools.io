import { useState } from 'react';
import { errorText, pagesFrom, savePdf, useSinglePdf } from '../../components/pdf';
import { Busy, CheckField, ColorField, DownloadButton, ErrorBox, Grid, InfoBox, NumberField, RangeField, SelectField, TextField } from '../../components/ui';
import { stampText, watermark, type Position, type StampItem } from '../../lib/pdfops';

type Kind = 'page-numbers' | 'header-footer' | 'date' | 'bates' | 'watermark';

const POSITIONS: { value: Position; label: string }[] = [
  { value: 'bottom-center', label: 'Bottom center' },
  { value: 'bottom-right', label: 'Bottom right' },
  { value: 'bottom-left', label: 'Bottom left' },
  { value: 'top-center', label: 'Top center' },
  { value: 'top-right', label: 'Top right' },
  { value: 'top-left', label: 'Top left' },
];

export default function PdfStampTool({ kind }: { kind: Kind }) {
  const { pdf, zone } = useSinglePdf();
  const [position, setPosition] = useState<Position>(kind === 'date' ? 'top-right' : kind === 'bates' ? 'bottom-right' : 'bottom-center');
  const [format, setFormat] = useState('Page {page} of {total}');
  const [header, setHeader] = useState('{file}');
  const [footer, setFooter] = useState('Page {page} of {total}');
  const [prefix, setPrefix] = useState('DOC-');
  const [suffix, setSuffix] = useState('');
  const [start, setStart] = useState(1);
  const [digits, setDigits] = useState(6);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [dateLabel, setDateLabel] = useState('');
  const [size, setSize] = useState(kind === 'watermark' ? 60 : 10);
  const [color, setColor] = useState(kind === 'watermark' ? '#808080' : '#000000');
  const [margin, setMargin] = useState(24);
  const [range, setRange] = useState('');
  const [text, setText] = useState('CONFIDENTIAL');
  const [opacity, setOpacity] = useState(30);
  const [angle, setAngle] = useState(45);
  const [tile, setTile] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const run = async () => {
    if (!pdf) return;
    setBusy(true);
    setError('');
    try {
      const pages = pagesFrom(range, pdf.pages);
      let out: Uint8Array;
      if (kind === 'watermark') {
        out = await watermark(pdf.bytes, { text, size, color, opacity: opacity / 100, angle, tile, pages });
      } else {
        const items: StampItem[] =
          kind === 'page-numbers'
            ? [{ text: format, position }]
            : kind === 'date'
              ? [{ text: `${dateLabel}{date}`, position }]
              : kind === 'bates'
                ? [{ text: `${prefix}{n}${suffix}`, position }]
                : [
                    { text: header, position: 'top-center' as Position },
                    { text: footer, position: 'bottom-center' as Position },
                  ];
        out = await stampText(pdf.bytes, {
          items,
          size,
          color,
          margin,
          pages,
          startNumber: kind === 'bates' || kind === 'page-numbers' ? start : 1,
          digits: kind === 'bates' ? digits : 1,
          date,
          fileName: pdf.name,
        });
      }
      savePdf(out, `${pdf.name}-${kind}`);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {zone}
      {pdf && (
        <>
          <Grid cols={3}>
            {kind === 'page-numbers' && (
              <>
                <SelectField
                  label="Format"
                  value={format}
                  onChange={setFormat}
                  options={[
                    { value: 'Page {page} of {total}', label: 'Page 1 of 10' },
                    { value: '{page} / {total}', label: '1 / 10' },
                    { value: '{page}', label: '1' },
                    { value: '- {page} -', label: '- 1 -' },
                  ]}
                />
                <NumberField label="First page number" value={start} min={0} max={100000} onChange={setStart} />
              </>
            )}
            {kind === 'header-footer' && (
              <>
                <TextField label="Header" value={header} onChange={setHeader} />
                <TextField label="Footer" value={footer} onChange={setFooter} />
              </>
            )}
            {kind === 'date' && (
              <>
                <div>
                  <label className="jk-label mb-1.5 block">Date</label>
                  <input type="date" className="jk-input" value={date} onChange={(e) => setDate(e.target.value)} />
                </div>
                <TextField label="Text before the date (optional)" value={dateLabel} onChange={setDateLabel} placeholder="Signed: " />
              </>
            )}
            {kind === 'bates' && (
              <>
                <TextField label="Prefix" value={prefix} onChange={setPrefix} />
                <TextField label="Suffix" value={suffix} onChange={setSuffix} />
                <NumberField label="Start at" value={start} min={0} max={99999999} onChange={setStart} />
                <NumberField label="Digits" value={digits} min={1} max={12} onChange={setDigits} />
              </>
            )}
            {kind === 'watermark' && (
              <>
                <TextField label="Watermark text" value={text} onChange={setText} />
                <RangeField label="Opacity" value={opacity} min={5} max={100} unit="%" onChange={setOpacity} />
                <RangeField label="Angle" value={angle} min={-90} max={90} unit="°" onChange={setAngle} />
                <div className="flex items-end pb-2">
                  <CheckField label="Repeat across the page" checked={tile} onChange={setTile} />
                </div>
              </>
            )}
            {kind !== 'header-footer' && kind !== 'watermark' && <SelectField label="Position" value={position} onChange={setPosition} options={POSITIONS} />}
            <NumberField label="Font size" value={size} min={4} max={200} onChange={setSize} />
            <ColorField label="Color" value={color} onChange={setColor} />
            {kind !== 'watermark' && <NumberField label="Margin from edge" value={margin} min={0} max={200} onChange={setMargin} />}
            <TextField label="Pages (blank = all)" value={range} onChange={setRange} placeholder="1-3, 5" />
          </Grid>
          {kind === 'header-footer' && <InfoBox>You can use {'{page}'}, {'{total}'}, {'{date}'} and {'{file}'} in the header and footer.</InfoBox>}
          <ErrorBox message={error} />
          <div className="flex items-center gap-3">
            <DownloadButton onClick={run} label="Apply and download" />
            <Busy on={busy} />
          </div>
        </>
      )}
    </div>
  );
}
