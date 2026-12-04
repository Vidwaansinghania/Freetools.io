import { useEffect, useRef, useState } from 'react';
import { Camera, CameraOff } from 'lucide-react';
import { CheckField, DownloadButton, ErrorBox, SelectField } from '../../components/ui';
import { canvasToBlob, ctxOf, makeCanvas } from '../../lib/imageio';
import { downloadBlob } from '../../lib/format';

interface Shot {
  url: string;
  blob: Blob;
  n: number;
}

export default function WebcamTool() {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [on, setOn] = useState(false);
  const [error, setError] = useState('');
  const [mirror, setMirror] = useState(true);
  const [delay, setDelay] = useState('0');
  const [count, setCount] = useState(0);
  const [shots, setShots] = useState<Shot[]>([]);

  const stop = () => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    setOn(false);
  };

  useEffect(() => stop, []);

  const start = async () => {
    setError('');
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
      stream.current = s;
      if (video.current) {
        video.current.srcObject = s;
        await video.current.play();
      }
      setOn(true);
    } catch (e) {
      setError(e instanceof Error ? `${e.name}: ${e.message}. Allow camera access in your browser to use this tool. The video never leaves your device.` : 'Could not open the camera');
    }
  };

  const snap = async () => {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    const c = makeCanvas(v.videoWidth, v.videoHeight);
    const ctx = ctxOf(c);
    if (mirror) {
      ctx.translate(c.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(v, 0, 0);
    const blob = await canvasToBlob(c, 'image/png');
    setShots((p) => [{ url: URL.createObjectURL(blob), blob, n: p.length + 1 }, ...p]);
  };

  const capture = () => {
    const secs = Number(delay);
    if (!secs) {
      void snap();
      return;
    }
    let left = secs;
    setCount(left);
    const id = setInterval(() => {
      left -= 1;
      setCount(left);
      if (left <= 0) {
        clearInterval(id);
        void snap();
      }
    }, 1000);
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <SelectField label="Timer" value={delay} onChange={setDelay} options={[{ value: '0', label: 'Take now' }, { value: '3', label: '3 seconds' }, { value: '5', label: '5 seconds' }, { value: '10', label: '10 seconds' }]} />
        <div className="flex items-end pb-2">
          <CheckField label="Mirror the preview and photo" checked={mirror} onChange={setMirror} />
        </div>
      </div>
      <ErrorBox message={error} />
      <div className="relative overflow-hidden border border-[var(--line-soft)] bg-black">
        <video ref={video} muted playsInline className="mx-auto block max-h-[60vh] w-full object-contain" style={{ transform: mirror ? 'scaleX(-1)' : undefined, display: on ? 'block' : 'none' }} />
        {!on && <div className="flex h-64 items-center justify-center text-sm font-bold text-white/70">Camera is off</div>}
        {count > 0 && <div className="absolute inset-0 flex items-center justify-center text-8xl font-bold text-white drop-shadow-lg">{count}</div>}
      </div>
      <div className="flex flex-wrap gap-3">
        {!on ? (
          <button type="button" className="jk-btn jk-btn-primary" onClick={start}>
            <Camera className="size-4" />
            <span>Turn on camera</span>
          </button>
        ) : (
          <>
            <button type="button" className="jk-btn jk-btn-primary" onClick={capture}>
              <Camera className="size-4" />
              <span>Take photo</span>
            </button>
            <button type="button" className="jk-btn" onClick={stop}>
              <CameraOff className="size-4" />
              <span>Turn off</span>
            </button>
          </>
        )}
      </div>
      {shots.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {shots.map((s) => (
            <div key={s.url} className="jk-card-flat space-y-2 p-2">
              <img src={s.url} alt={`Photo ${s.n}`} className="aspect-video w-full object-cover" />
              <DownloadButton onClick={() => downloadBlob(s.blob, `webcam-photo-${s.n}.png`)} label="Save" primary={false} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
