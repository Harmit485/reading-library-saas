import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * Scroll container with a custom, modern thumb. The native scrollbar is hidden
 * (macOS renders overlay scrollbars that ignore ::-webkit-scrollbar styling), and
 * we draw our own slim, rounded, draggable pill that warms to indigo on hover —
 * consistent across every OS/browser.
 */
export default function ScrollArea({
  children,
  className = '',
  viewportClassName = '',
}: {
  children: ReactNode;
  className?: string;
  viewportClassName?: string;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  const drag = useRef<{ startY: number; startTop: number } | null>(null);
  const [thumb, setThumb] = useState({ height: 0, top: 0, visible: false });

  const measure = useCallback(() => {
    const el = viewport.current;
    if (!el) return;
    const { scrollTop, scrollHeight, clientHeight } = el;
    if (scrollHeight <= clientHeight + 1) {
      setThumb((t) => (t.visible ? { ...t, visible: false } : t));
      return;
    }
    const height = Math.max(36, (clientHeight / scrollHeight) * clientHeight);
    const top = (scrollTop / (scrollHeight - clientHeight)) * (clientHeight - height);
    setThumb({ height, top, visible: true });
  }, []);

  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => ro.disconnect();
  }, [measure]);

  const onThumbDown = (e: React.MouseEvent) => {
    e.preventDefault();
    const el = viewport.current;
    if (!el) return;
    drag.current = { startY: e.clientY, startTop: el.scrollTop };
    const onMove = (ev: MouseEvent) => {
      if (!drag.current) return;
      const track = el.clientHeight - thumb.height;
      const scrollable = el.scrollHeight - el.clientHeight;
      el.scrollTop = drag.current.startTop + ((ev.clientY - drag.current.startY) / track) * scrollable;
    };
    const onUp = () => {
      drag.current = null;
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    };
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  };

  return (
    <div className={`group/scroll relative ${className}`}>
      <div ref={viewport} onScroll={measure} className={`no-scrollbar overflow-y-auto ${viewportClassName}`}>
        {children}
      </div>
      {/* A thin, understated thumb — no heavy track. Firms up on hover of the
          area and warms to indigo while dragging. */}
      {thumb.visible && (
        <div
          onMouseDown={onThumbDown}
          className="absolute right-1 w-1.5 cursor-grab rounded-full bg-slate-400/45 transition-[background-color,width] duration-150 hover:w-2 hover:bg-indigo-500 active:cursor-grabbing active:bg-indigo-500 group-hover/scroll:bg-slate-400/70 dark:bg-white/20 dark:hover:bg-indigo-400 dark:active:bg-indigo-400 dark:group-hover/scroll:bg-white/30"
          style={{ height: thumb.height, top: thumb.top }}
        />
      )}
    </div>
  );
}
