import { useEffect, useState } from 'react';
import { api } from '../lib/api';

/**
 * Renders an image from an authenticated endpoint. A plain <img src> can't send
 * the bearer token, so we fetch the bytes via axios and use an object URL.
 * `refreshKey` forces a re-fetch (e.g. after a new photo is uploaded).
 */
export default function AuthImage({
  url,
  alt,
  className,
  refreshKey,
}: {
  url: string;
  alt: string;
  className?: string;
  refreshKey?: number;
}) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let objectUrl: string | null = null;
    let cancelled = false;
    setFailed(false);
    setSrc(null);
    api
      .get(url, { responseType: 'blob' })
      .then((res) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(res.data as Blob);
        setSrc(objectUrl);
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [url, refreshKey]);

  if (failed) {
    return (
      <div className={`flex items-center justify-center bg-white/40 text-xs text-slate-400 ${className}`}>
        no image
      </div>
    );
  }
  if (!src) {
    return <div className={`animate-pulse bg-white/40 ${className}`} />;
  }
  return <img src={src} alt={alt} className={className} />;
}
