import { useEffect, type ReactNode } from 'react';
import Icon from './Icon';

/**
 * Reusable frosted modal shell. Closes on Escape and backdrop click; renders a
 * title bar with a close button and an optional footer. Content scrolls if tall.
 */
export default function Modal({
  title,
  onClose,
  children,
  footer,
  size = 'md',
}: {
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const maxW = size === 'sm' ? 'max-w-sm' : size === 'lg' ? 'max-w-2xl' : 'max-w-md';

  return (
    <div
      className="fixed inset-0 z-30 flex items-start justify-center overflow-y-auto bg-slate-900/60 p-4 backdrop-blur-md animate-fade-in sm:items-center dark:bg-black/70"
      onMouseDown={onClose}
    >
      <div
        className={`my-auto w-full ${maxW} animate-scale-in rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl ring-1 ring-black/5 dark:border-white/10 dark:bg-slate-800 dark:ring-black/50`}
        onMouseDown={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">{title}</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="-mr-1 -mt-1 rounded-lg p-1.5 text-slate-400 transition hover:bg-white/60 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-slate-200"
          >
            <Icon name="close" size={18} />
          </button>
        </div>
        {children}
        {footer && <div className="mt-6 flex justify-end gap-2">{footer}</div>}
      </div>
    </div>
  );
}
