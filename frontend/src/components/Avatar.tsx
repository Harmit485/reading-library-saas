import { useEffect, useState } from 'react';
import { api } from '../lib/api';

/**
 * Round member avatar. Shows the member's photo when one is on file and falls
 * back to initials on a deterministic accent otherwise.
 *
 * The photo sits behind an authenticated endpoint, so a plain `<img src>` can't
 * fetch it — we pull the bytes with the bearer token and hand the <img> an object
 * URL. Results are cached per URL for the lifetime of the tab, so paging back and
 * forth through the member list doesn't refetch the same faces.
 */

// Warm, on-brand accent set (evergreen · ochre · amber · clay · muted green · stone).
const ACCENTS = [
  'bg-indigo-600/90',
  'bg-ochre',
  'bg-amber-600/90',
  'bg-rose-500/85',
  'bg-emerald-600/90',
  'bg-slate-500',
];

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const cache = new Map<string, string>(); // photo url -> object URL
const failed = new Set<string>();

export default function Avatar({
  name,
  size = 36,
  className = '',
  photoUrl,
}: {
  name: string;
  size?: number;
  className?: string;
  /** Authenticated photo endpoint, e.g. `/api/members/{id}/photo`. Omit for initials. */
  photoUrl?: string | null;
}) {
  const [src, setSrc] = useState<string | null>(() => (photoUrl ? cache.get(photoUrl) ?? null : null));

  useEffect(() => {
    if (!photoUrl || failed.has(photoUrl)) return;
    const hit = cache.get(photoUrl);
    if (hit) {
      setSrc(hit);
      return;
    }
    let cancelled = false;
    api
      .get(photoUrl, { responseType: 'blob' })
      .then((res) => {
        const objectUrl = URL.createObjectURL(res.data as Blob);
        cache.set(photoUrl, objectUrl);
        if (!cancelled) setSrc(objectUrl);
      })
      .catch(() => failed.add(photoUrl));
    return () => {
      cancelled = true;
    };
  }, [photoUrl]);

  const shape = `flex shrink-0 items-center justify-center overflow-hidden rounded-full shadow-sm ring-2 ring-white/50 dark:ring-white/10 ${className}`;

  if (src) {
    return (
      <img src={src} alt={name} className={`${shape} object-cover`} style={{ width: size, height: size }} />
    );
  }

  const accent = ACCENTS[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % ACCENTS.length];
  return (
    <span
      className={`${shape} font-semibold text-white ${accent}`}
      style={{ width: size, height: size, fontSize: size * 0.38 }}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}
