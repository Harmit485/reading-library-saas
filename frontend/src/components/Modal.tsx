import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icon';

/**
 * Reusable modal shell. Closes on Escape and backdrop click; renders a paper
 * card with a title bar, close button, and optional footer. Content scrolls if tall.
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

  // Portal to <body> so the fixed overlay covers the whole viewport. Without this
  // an ancestor with a transform/filter/animation (e.g. the page's animate-page
  // wrapper) becomes the containing block and traps `position: fixed`, clipping
  // the backdrop and modal to a sub-region of the page. See [[frontend-fixed-popover-portal]].
  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[hsl(40_20%_5%/0.5)] p-4 backdrop-blur-md animate-fade-in sm:items-center"
      onMouseDown={onClose}
    >
      <div
        className={`my-auto w-full ${maxW} animate-scale-in rounded-2xl border border-border bg-card p-6 shadow-paper-lg`}
        onMouseDown={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="text-lg font-semibold text-foreground">{title}</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="-mr-1 -mt-1 rounded-lg p-1.5 text-muted-foreground transition hover:bg-accent hover:text-foreground"
          >
            <Icon name="close" size={18} />
          </button>
        </div>
        {children}
        {footer && <div className="mt-6 flex justify-end gap-2">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
