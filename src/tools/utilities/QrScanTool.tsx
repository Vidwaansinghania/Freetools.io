import { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { FileDropZone } from '../../components/FileDropZone';
import { CopyButton } from '../../components/CopyButton';
import { ErrorBox, InfoBox } from '../../components/ui';

function decodeCanvas(c: HTMLCanvasElement): string | null {
  const g = c.getContext('2d', { willReadFrequently: true })!;
  const data = g.getImageData(0, 0, c.width, c.height);
  return jsQR(data.data, data.width, data.height, { inversionAttempts: 'attemptBoth' })?.data ?? null;
}

function classify(text: string): string {
  if (/^https?:\/\//i.test(text)) return 'Web link';
  if (/^WIFI:/i.test(text)) return 'Wi-Fi network';
  if (/^BEGIN:VCARD/i.test(text)) return 'Contact card (vCard)';
  if (/^mailto:/i.test(text)) return 'Email address';
  if (/^tel:/i.test(text)) return 'Phone number';
  if (/^SMSTO?:/i.test(text)) return 'Text message';
  if (/^geo:/i.test(text)) return 'Location';
  if (/^BEGIN:VEVENT|^BEGIN:VCALENDAR/i.test(text)) return 'Calendar event';
  return 'Plain text';
}

export default function QrScanTool() {
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState('');
  const [camera, setCamera] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);

  const scanBitmap = (bmp: ImageBitmap | HTMLImageElement, w: number, h: number) => {
    const c = document.createElement('canvas');
    const maxSide = 1600;
    const k = Math.min(1, maxSide / Math.max(w, h));
    c.width = Math.round(w * k);
    c.height = Math.round(h * k);
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
    return decodeCanvas(c);
  };

  const onFiles = async (files: File[]) => {
    setError('');
    setResult(null);
    const file = files[0];
    if (!file) return;
    try {
      const bmp = await createImageBitmap(file);
      setPreview(URL.createObjectURL(file));
      const text = scanBitmap(bmp, bmp.width, bmp.height);
      if (text) setResult(text);
      else setError('No QR code found in that image. Try a sharper picture, or crop closer to the code.');
    } catch {
      setError('That file could not be read as an image.');
    }
  };

  const stopCamera = () => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    setCamera(false);
  };

  const startCamera = async () => {
    setError('');
    setResult(null);
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      stream.current = s;
      setCamera(true);
      requestAnimationFrame(() => {
        if (video.current) {
          video.current.srcObject = s;
          void video.current.play();
        }
      });
    } catch {
      setError('The camera is not available. Check that the browser has permission, or upload a picture instead.');
    }
  };

  useEffect(() => {
    if (!camera) return;
    let raf = 0;
    const c = document.createElement('canvas');
    const loop = () => {
      const v = video.current;
      if (v && v.readyState >= 2 && v.videoWidth) {
        c.width = v.videoWidth;
        c.height = v.videoHeight;
        c.getContext('2d')!.drawImage(v, 0, 0);
        const text = decodeCanvas(c);
        if (text) {
          setResult(text);
          stopCamera();
          return;
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camera]);

  useEffect(() => () => stream.current?.getTracks().forEach((t) => t.stop()), []);

  useEffect(() => {
    const onPaste = async (e: ClipboardEvent) => {
      const f = Array.from(e.clipboardData?.files ?? []).find((x) => x.type.startsWith('image/'));
      if (f) void onFiles([f]);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, []);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-4">
        <FileDropZone accept="image/*" onFiles={onFiles} hint="Drop, choose or paste a picture that contains a QR code" />
        <div className="flex flex-wrap gap-2">
          {camera ? <button type="button" className="jk-btn" onClick={stopCamera}>Stop camera</button> : <button type="button" className="jk-btn" onClick={startCamera}>Scan with camera</button>}
        </div>
        {camera && <video ref={video} muted playsInline className="max-h-72 w-full border border-[var(--line-soft)] bg-black object-contain" />}
        {preview && !camera && <img src={preview} alt="Uploaded picture" className="max-h-72 border border-[var(--line-soft)] object-contain" />}
        <InfoBox>The picture and the camera feed stay in your browser. Nothing is uploaded.</InfoBox>
      </div>
      <div className="space-y-3">
        <ErrorBox message={error} />
        {result !== null && (
          <div className="space-y-2">
            <div className="jk-label">{classify(result)}</div>
            <textarea readOnly rows={8} value={result} className="jk-textarea font-mono text-sm" aria-label="Decoded text" />
            <div className="flex flex-wrap gap-2">
              <CopyButton text={result} />
              {/^https?:\/\//i.test(result) && <a className="jk-btn" href={result} target="_blank" rel="noopener noreferrer nofollow">Open link</a>}
            </div>
            {/^https?:\/\//i.test(result) && <p className="text-xs text-[var(--ink-3)]">Check where a link goes before you open it. QR codes can point anywhere.</p>}
          </div>
        )}
        {result === null && !error && <p className="text-sm text-[var(--ink-3)]">The decoded text will appear here.</p>}
      </div>
    </div>
  );
}
