import { useEffect, useState } from 'react';
import { Outlet, useLocation, Link } from 'react-router-dom';
import { useMediaQuery } from '../lib/useMediaQuery';
import { useUI } from '../store/ui';
import { useTheme } from '../store/theme';
import Icon from './Icon';
import Sidebar from './Sidebar';

/** Route → header title. Ordered so more specific paths win (e.g. /members/new). */
const NAV_TITLES: [string, string][] = [
  ['/dashboard', 'Dashboard'],
  ['/rooms', 'Rooms & Seats'],
  ['/shifts', 'Shifts'],
  ['/plans', 'Plans'],
  ['/enquiries', 'Enquiries'],
  ['/members/new', 'Register Member'],
  ['/members', 'Members'],
  ['/allocate', 'Allocate Seat'],
  ['/dues', 'Dues'],
  ['/expenses', 'Expenses'],
  ['/gallery', 'Gallery'],
  ['/public-page', 'Public Page'],
  ['/notifications', 'Notifications'],
  ['/audit', 'Audit Log'],
  ['/profile', 'Settings'],
  ['/admin/tenants', 'Create Tenant'],
  ['/admin/compliance', 'Verify Libraries'],
];
function titleFor(path: string): string {
  const hit = NAV_TITLES.find(([p]) => path === p || path.startsWith(`${p}/`));
  return hit ? hit[1] : 'Reading Library';
}

/**
 * App chrome per the Reading Room handoff: a left sidebar (262px, collapsible to
 * 76px on desktop; an off-canvas drawer under 960px) and a persistent 64px header
 * (toggle · page title · search · notifications · theme toggle).
 */
export default function Layout() {
  const isDesktop = useMediaQuery('(min-width: 960px)');
  const userCollapsed = useUI((s) => s.sidebarCollapsed);
  const toggleSidebar = useUI((s) => s.toggleSidebar);
  const theme = useTheme((s) => s.theme);
  const toggleTheme = useTheme((s) => s.toggle);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const location = useLocation();

  // Close the mobile drawer whenever the route changes.
  useEffect(() => setDrawerOpen(false), [location.pathname]);

  const collapsed = isDesktop ? userCollapsed : false;
  const onToggle = () => (isDesktop ? toggleSidebar() : setDrawerOpen((o) => !o));

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Desktop rail (in flow) */}
      {isDesktop && (
        <aside
          className={`paper-grain relative flex-shrink-0 border-r border-sidebar-border bg-sidebar transition-[width] duration-300 ${
            collapsed ? 'w-[76px]' : 'w-[262px]'
          }`}
        >
          <Sidebar collapsed={collapsed} />
        </aside>
      )}

      {/* Mobile off-canvas drawer */}
      {!isDesktop && drawerOpen && (
        <div className="fixed inset-0 z-50">
          <div
            className="absolute inset-0 animate-fade-in bg-[hsl(40_20%_5%/0.45)]"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="paper-grain absolute inset-y-0 left-0 w-[262px] max-w-[85%] animate-scale-in border-r border-sidebar-border bg-sidebar shadow-paper-lg">
            <Sidebar collapsed={false} onNavigate={() => setDrawerOpen(false)} />
          </aside>
        </div>
      )}

      {/* Content column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 flex-shrink-0 items-center gap-3 border-b border-border bg-card px-4 sm:px-5">
          <button
            onClick={onToggle}
            aria-label="Toggle sidebar"
            className="grid h-9 w-9 place-items-center rounded-[9px] text-muted-foreground transition hover:bg-accent hover:text-foreground"
          >
            <Icon name="menu" size={19} />
          </button>
          <h1 className="font-display truncate text-[19px] font-semibold tracking-tight text-foreground">
            {titleFor(location.pathname)}
          </h1>
          <div className="flex-1" />
          <label className="hidden h-9 max-w-[280px] flex-1 items-center gap-2 rounded-[10px] border border-input bg-background px-3 sm:flex">
            <Icon name="search" size={16} className="shrink-0 text-muted-foreground" />
            <input
              placeholder="Search members, seats, receipts…"
              className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
            />
          </label>
          <Link
            to="/notifications"
            title="Notifications"
            className="relative grid h-9 w-9 place-items-center rounded-[10px] border border-border bg-card text-muted-foreground transition hover:bg-accent hover:text-foreground"
          >
            <Icon name="notify" size={18} />
            <span className="absolute right-2 top-2 h-[7px] w-[7px] rounded-full bg-ochre ring-2 ring-card" />
          </Link>
          <button
            onClick={toggleTheme}
            title="Toggle theme"
            className="grid h-9 w-9 place-items-center rounded-[10px] border border-border bg-card text-muted-foreground transition hover:bg-accent hover:text-foreground"
          >
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={18} />
          </button>
        </header>

        <main className="flex-1 overflow-y-auto">
          <div key={location.pathname} className="animate-page mx-auto max-w-6xl px-5 py-6 sm:px-8 sm:py-8">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
