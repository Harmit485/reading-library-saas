/** Initials avatar with a deterministic accent derived from the name. */

const ACCENTS = [
  'bg-indigo-500/90',
  'bg-teal-500/90',
  'bg-rose-500/90',
  'bg-amber-500/90',
  'bg-sky-500/90',
  'bg-violet-500/90',
  'bg-emerald-500/90',
];

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function Avatar({
  name,
  size = 36,
  className = '',
}: {
  name: string;
  size?: number;
  className?: string;
}) {
  const accent = ACCENTS[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % ACCENTS.length];
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full font-semibold text-white shadow-sm ring-2 ring-white/50 dark:ring-white/10 ${accent} ${className}`}
      style={{ width: size, height: size, fontSize: size * 0.38 }}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}
