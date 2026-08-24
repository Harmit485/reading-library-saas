import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useMediaQuery } from '../lib/useMediaQuery';
import { useUI } from '../store/ui';
import Icon from './Icon';
import Sidebar from './Sidebar';

/**
 * App chrome: a persistent left sidebar (collapsible to icons on desktop, forced
 * icons-only on tablet, an off-canvas drawer on mobile) plus the routed content.
 */
export default function Layout() {
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const userCollapsed = useUI((s) => s.sidebarCollapsed);
  const toggleSidebar = useUI((s) => s.toggleSidebar);
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  // Close the mobile drawer whenever the route changes.
  useEffect(() => setMobileOpen(false), [location.pathname]);

  // On tablet the rail is always icons-only; on desktop it follows the user's toggle.
  const railCollapsed = isDesktop ? userCollapsed : true;

  return (
    <div className="min-h-screen">
      {/* Desktop / tablet rail */}
      <aside
        className={`fixed inset-y-0 left-0 z-20 hidden border-r border-white/40 bg-white/45 backdrop-blur-xl transition-[width] duration-200 md:block dark:border-white/10 dark:bg-slate-900/40 ${
          railCollapsed ? 'w-[68px]' : 'w-64'
        }`}
      >
        <Sidebar
          collapsed={railCollapsed}
          headerAction={
            isDesktop ? (
              <button
                onClick={toggleSidebar}
                aria-label={railCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/60 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-slate-200"
              >
                <Icon name={railCollapsed ? 'chevronRight' : 'chevronLeft'} size={18} />
              </button>
            ) : undefined
          }
        />
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-white/40 bg-white/55 px-4 py-3 backdrop-blur-xl md:hidden dark:border-white/10 dark:bg-slate-900/50">
        <button
          onClick={() => setMobileOpen(true)}
          aria-label="Open menu"
          className="rounded-lg p-1.5 text-slate-500 transition hover:bg-white/60 dark:text-slate-300 dark:hover:bg-white/10"
        >
          <Icon name="menu" size={20} />
        </button>
        <span className="flex items-center gap-2 text-sm font-semibold tracking-tight text-slate-800 dark:text-slate-100">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-b from-indigo-500 to-indigo-600 text-white">
            <Icon name="book" size={15} />
          </span>
          Reading Library
        </span>
      </header>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div
            className="absolute inset-0 bg-slate-900/40 animate-fade-in backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 w-72 max-w-[85%] animate-scale-in border-r border-white/40 bg-white/85 backdrop-blur-2xl dark:border-white/10 dark:bg-slate-900/90">
            <Sidebar
              collapsed={false}
              onNavigate={() => setMobileOpen(false)}
              headerAction={
                <button
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close menu"
                  className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/60 hover:text-slate-700 dark:hover:bg-white/10"
                >
                  <Icon name="close" size={18} />
                </button>
              }
            />
          </div>
        </div>
      )}

      {/* Content — keyed by route so every page glides in. */}
      <main className={`min-w-0 transition-[padding] duration-200 ${railCollapsed ? 'md:pl-[68px]' : 'md:pl-64'}`}>
        <div key={location.pathname} className="animate-page mx-auto max-w-6xl px-5 py-6 sm:px-8 sm:py-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
