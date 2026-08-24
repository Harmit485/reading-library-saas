export type Preset = 'today' | 'week' | 'month' | 'year' | 'all' | 'custom';

export interface PeriodState {
  preset: Preset;
  month: string; // YYYY-MM, used when preset is 'month'
  year: number; // used when preset is 'year'
  from: string; // YYYY-MM-DD, used when preset is 'custom'
  to: string; // YYYY-MM-DD, used when preset is 'custom'
}

/** Local (not UTC) ISO date, so "today" matches the librarian's calendar. */
export function isoLocal(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function defaultPeriod(): PeriodState {
  const now = new Date();
  return { preset: 'month', month: isoLocal(now).slice(0, 7), year: now.getFullYear(), from: '', to: '' };
}

/**
 * Resolve a {@link PeriodState} to an inclusive range + a human label.
 * `from`/`to` are undefined for the default "this month" so the request carries
 * no params and hits the server's cached default view. `allFrom` (the tenant's
 * creation date) anchors the "All" preset instead of an arbitrary sentinel date.
 */
export function computeRange(p: PeriodState, allFrom?: string | null): { from?: string; to?: string; label: string } {
  const today = new Date();
  const t = isoLocal(today);
  switch (p.preset) {
    case 'today':
      return { from: t, to: t, label: 'Today' };
    case 'week': {
      const d = new Date(today);
      d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // back to Monday
      return { from: isoLocal(d), to: t, label: 'This week' };
    }
    case 'month': {
      if (p.month === t.slice(0, 7)) {
        return { label: 'This month' };
      }
      const [y, mo] = p.month.split('-').map(Number);
      const first = `${p.month}-01`;
      const end = isoLocal(new Date(y, mo, 0)); // last day of month `mo`
      const label = new Date(y, mo - 1, 1).toLocaleString('en-US', { month: 'long', year: 'numeric' });
      // Clamp a partially-elapsed current month to today, but leave fully-future
      // months intact — clamping those would send from > to (a 400).
      return { from: first, to: end > t && first <= t ? t : end, label };
    }
    case 'year': {
      const end = `${p.year}-12-31`;
      return { from: `${p.year}-01-01`, to: end > t ? t : end, label: String(p.year) };
    }
    case 'all':
      return { from: allFrom || '2000-01-01', to: t, label: 'All time' };
    case 'custom':
      return {
        from: p.from || undefined,
        to: p.to || undefined,
        label: p.from && p.to ? `${p.from} → ${p.to}` : 'Custom range',
      };
  }
}

const PRESETS: { key: Preset; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
  { key: 'year', label: 'Year' },
  { key: 'all', label: 'All' },
  { key: 'custom', label: 'Custom' },
];

/**
 * One row of presets; at most one contextual picker shows below it — only the
 * control relevant to the active preset, instead of every picker at once.
 */
export default function PeriodSelector({
  value,
  onChange,
}: {
  value: PeriodState;
  onChange: (v: PeriodState) => void;
}) {
  const nowYear = new Date().getFullYear();
  const years = Array.from({ length: 6 }, (_, i) => nowYear - i);
  const segBtn = (active: boolean) =>
    `rounded-lg px-3 py-1.5 text-sm font-medium transition ${
      active
        ? 'bg-white/90 text-slate-900 shadow-sm dark:bg-white/15 dark:text-white'
        : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100'
    }`;

  return (
    <div className="glass-panel flex flex-wrap items-center gap-2 p-2">
      <div className="flex items-center gap-0.5 rounded-xl bg-white/40 p-0.5 dark:bg-white/5">
        {PRESETS.map((p) => (
          <button key={p.key} type="button" onClick={() => onChange({ ...value, preset: p.key })} className={segBtn(value.preset === p.key)}>
            {p.label}
          </button>
        ))}
      </div>

      {value.preset === 'month' && (
        <input
          type="month"
          value={value.month}
          onChange={(e) => onChange({ ...value, month: e.target.value })}
          className="glass-input w-auto py-1.5 text-sm"
          title="Pick a month"
        />
      )}

      {value.preset === 'year' && (
        <select
          value={value.year}
          onChange={(e) => onChange({ ...value, year: Number(e.target.value) })}
          className="glass-input w-auto py-1.5 text-sm"
          title="Pick a year"
        >
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      )}

      {value.preset === 'custom' && (
        <div className="flex items-center gap-1.5">
          <input
            type="date"
            value={value.from}
            max={value.to || undefined}
            onChange={(e) => onChange({ ...value, from: e.target.value })}
            className="glass-input w-auto py-1.5 text-sm"
          />
          <span className="text-slate-400 dark:text-slate-500">→</span>
          <input
            type="date"
            value={value.to}
            min={value.from || undefined}
            onChange={(e) => onChange({ ...value, to: e.target.value })}
            className="glass-input w-auto py-1.5 text-sm"
          />
        </div>
      )}
    </div>
  );
}
