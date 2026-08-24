import type { ReactNode } from 'react';
import Icon, { type IconName } from './Icon';

/** Consistent empty-state block: muted icon, title, optional hint + action. */
export default function EmptyState({
  icon = 'book',
  title,
  hint,
  action,
  className = '',
}: {
  icon?: IconName;
  title: string;
  hint?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300/60 px-6 py-10 text-center dark:border-white/10 ${className}`}
    >
      <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-white/50 text-slate-400 dark:bg-white/[0.06] dark:text-slate-500">
        <Icon name={icon} size={22} />
      </span>
      <p className="text-sm font-medium text-slate-600 dark:text-slate-300">{title}</p>
      {hint && <p className="mt-1 max-w-xs text-xs text-slate-400 dark:text-slate-500">{hint}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
