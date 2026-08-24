import { useEffect, useRef, useState } from 'react';

/**
 * Photo input for KYC: capture from the webcam OR upload from disk (a staff
 * member may already have the photo on their phone). Emits a Blob to the parent,
 * which uploads it.
 */
export default function PhotoCapture({
  onCapture,
  busy,
}: {
  onCapture: (file: Blob) => void;
  busy?: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraOn, setCameraOn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stop = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraOn(false);
  };

  useEffect(() => stop, []);

  const start = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraOn(true);
    } catch {
      setError('Camera unavailable — upload a photo from disk instead.');
    }
  };

  const snap = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 320;
    canvas.height = video.videoHeight || 240;
    canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (blob) onCapture(blob);
      stop();
    }, 'image/jpeg', 0.9);
  };

  return (
    <div className="space-y-3">
      {cameraOn ? (
        <div className="space-y-2">
          <video ref={videoRef} className="w-full rounded-xl border border-white/50" muted playsInline />
          <div className="flex gap-2">
            <button onClick={snap} disabled={busy} className="btn-primary">
              Capture
            </button>
            <button onClick={stop} className="glass-btn">
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={start} disabled={busy} className="glass-btn">
            📷 Use webcam
          </button>
          <label className="glass-btn cursor-pointer">
            ⬆︎ Upload from disk
            <input
              type="file"
              accept="image/*"
              className="hidden"
              disabled={busy}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onCapture(f);
                e.target.value = '';
              }}
            />
          </label>
        </div>
      )}
      {error && <p className="text-xs text-amber-600">{error}</p>}
    </div>
  );
}
