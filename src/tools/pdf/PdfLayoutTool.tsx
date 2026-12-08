import { useState } from 'react';
import { errorText, savePdf, useSinglePdf } from '../../components/pdf';
import { Busy, CheckField, DownloadButton, ErrorBox, Grid, InfoBox, NumberField, SelectField } from '../../components/ui';
import { PAPER, addMargins, booklet, cropPages, interleave, nUp, resizePages } from '../../lib/pdfops';

type Kind = 'crop' | 'resize' | 'margins' | 'nup' | 'booklet' | 'interleave';

const PAPER_OPTIONS = Object.keys(PAPER).map((k) => ({ value: k, label: k }));
const MM = 72 / 25.4;

const HELP: Record<Kind, string> = {
  crop: 'Cropping hides the edges. The hidden content stays inside the file, so use Redact PDF to remove something for good.',
  resize: 'Each page is scaled to fit the new paper size and centered. Links and form fields are not carried over.',
  margins: 'The page grows by the margins you choose and the content stays the same size. Links and form fields are not carried over.',
  nup: 'Several pages are placed on each sheet, left to right and top to bottom.',
  booklet: 'Print the result double-sided (flip on the short edge), stack the sheets and fold them in half.',
  interleave: 'For scanners that only scan one side: add the stack of fronts, then the stack of backs.',
};

export default function PdfLayoutTool({ kind }: { kind: Kind }) {
  const front = useSinglePdf(kind === 'interleave' ? 'Drop the PDF with the front sides' : undefined);
  const back = useSinglePdf('Drop the PDF with the back sides');
  const [top, setTop] = useState(10);
  const [right, setRight] = useState(10);
  const [bottom, setBottom] = useState(10);
  const [left, setLeft] = useState(10);
  const [paper, setPaper] = useState('A4');
  const [per, setPer] = useState('4');
  const [reverseBack, setReverseBack] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const pdf = front.pdf;
  const margins = { top: top * MM, right: right * MM, bottom: bottom * MM, left: left * MM };
  const ready = kind === 'interleave' ? Boolean(pdf && back.pdf) : Boolean(pdf);

  const run = async () => {
    if (!pdf) return;
    setBusy(true);
    setError('');
    try {
      const size = PAPER[paper];
      const out =
        kind === 'crop'
          ? await cropPages(pdf.bytes, margins)
          : kind === 'margins'
            ? await addMargins(pdf.bytes, margins)
            : kind === 'resize'
              ? await resizePages(pdf.bytes, size)
              : kind === 'nup'
                ? await nUp(pdf.bytes, Number(per) as 2 | 4 | 6 | 9, size)
                : kind === 'booklet'
                  ? await booklet(pdf.bytes, size)
                  : await interleave(pdf.bytes, back.pdf!.bytes, reverseBack);
      savePdf(out, `${pdf.name}-${kind}`);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <InfoBox>{HELP[kind]}</InfoBox>
      {front.zone}
      {kind === 'interleave' && back.zone}
      {ready && (
        <>
          <Grid cols={4}>
            {(kind === 'crop' || kind === 'margins') && (
              <>
                <NumberField label="Top (mm)" value={top} min={0} max={500} onChange={setTop} />
                <NumberField label="Right (mm)" value={right} min={0} max={500} onChange={setRight} />
                <NumberField label="Bottom (mm)" value={bottom} min={0} max={500} onChange={setBottom} />
                <NumberField label="Left (mm)" value={left} min={0} max={500} onChange={setLeft} />
              </>
            )}
            {(kind === 'resize' || kind === 'nup' || kind === 'booklet') && <SelectField label={kind === 'resize' ? 'New paper size' : 'Sheet size'} value={paper} onChange={setPaper} options={PAPER_OPTIONS} />}
            {kind === 'nup' && <SelectField label="Pages per sheet" value={per} onChange={setPer} options={['2', '4', '6', '9'].map((v) => ({ value: v, label: v }))} />}
            {kind === 'interleave' && (
              <div className="flex items-end pb-2 sm:col-span-2">
                <CheckField label="The back sides were scanned last page first" checked={reverseBack} onChange={setReverseBack} />
              </div>
            )}
          </Grid>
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
