import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../store/auth';
import { useTenant } from '../lib/useTenant';
import AuthImage from './AuthImage';
import Icon, { type IconName } from './Icon';
import ProfileMenu from './ProfileMenu';

const OWNER = 'ROLE_OWNER';
const SUPER = 'ROLE_SUPER_ADMIN';

interface NavItem {
  to: string;
  label: string;
  icon: IconName;
  role: string;
  end?: boolean;
}
interface NavGroup {
  label: string;
  items: NavItem[];
}

const GROUPS: NavGroup[] = [
  { label: 'Overview', items: [{ to: '/dashboard', label: 'Dashboard', icon: 'dashboard', role: OWNER }] },
  {
    label: 'Library',
    items: [
      { to: '/rooms', label: 'Rooms', icon: 'rooms', role: OWNER },
      { to: '/shifts', label: 'Shifts', icon: 'shifts', role: OWNER },
      { to: '/plans', label: 'Plans', icon: 'plans', role: OWNER },
    ],
  },
  {
    label: 'People',
    items: [
      { to: '/enquiries', label: 'Enquiries', icon: 'leads', role: OWNER },
      { to: '/members', label: 'Members', icon: 'members', role: OWNER, end: true },
      { to: '/allocate', label: 'Allocate', icon: 'allocate', role: OWNER },
    ],
  },
  {
    label: 'Money',
    items: [
      { to: '/dues', label: 'Dues', icon: 'dues', role: OWNER },
      { to: '/expenses', label: 'Expenses', icon: 'expenses', role: OWNER },
    ],
  },
  {
    label: 'Growth',
    items: [
      { to: '/gallery', label: 'Gallery', icon: 'gallery', role: OWNER },
      { to: '/public-page', label: 'Public page', icon: 'tenant', role: OWNER },
    ],
  },
  {
    label: 'System',
    items: [
      { to: '/notifications', label: 'Notify', icon: 'notify', role: OWNER },
      { to: '/audit', label: 'Audit', icon: 'audit', role: OWNER },
    ],
  },
  {
    label: 'Admin',
    items: [
      { to: '/admin/tenants', label: 'Create tenant', icon: 'tenant', role: SUPER },
      { to: '/admin/compliance', label: 'Verify libraries', icon: 'audit', role: SUPER },
    ],
  },
];

export default function Sidebar({
  collapsed,
  onNavigate,
  headerAction,
}: {
  collapsed: boolean;
  onNavigate?: () => void;
  headerAction?: ReactNode;
}) {
  const hasRole = useAuth((s) => s.hasRole);
  const session = useAuth((s) => s.session);
  const tenant = useTenant({ enabled: !!session?.tenantId });
  const groups = GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => hasRole(i.role)) })).filter(
    (g) => g.items.length > 0,
  );

  return (
    <div className="flex h-full flex-col">
      {/* Brand + collapse/close action */}
      <div className={`flex items-center gap-2 px-3 py-4 ${collapsed ? 'justify-center' : 'justify-between'}`}>
        <NavLink to="/" onClick={onNavigate} className="flex min-w-0 items-center gap-2.5">
          {tenant.data?.hasLogo ? (
            <AuthImage
              url="/api/tenant/logo"
              alt={tenant.data.name}
              refreshKey={tenant.dataUpdatedAt}
              className="h-9 w-9 shrink-0 rounded-xl object-cover shadow-md shadow-indigo-500/25"
            />
          ) : (
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-b from-indigo-500 to-indigo-600 text-white shadow-md shadow-indigo-500/25">
              <Icon name="book" size={18} />
            </span>
          )}
          {!collapsed && (
            <span className="font-display truncate text-[15px] font-semibold tracking-tight text-slate-800 dark:text-slate-100">
              {tenant.data?.name ?? 'Reading Library'}
            </span>
          )}
        </NavLink>
        {!collapsed && headerAction}
      </div>

      {collapsed && headerAction && <div className="mb-1 flex justify-center">{headerAction}</div>}

      {/* Nav */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2 [scrollbar-width:thin]">
        {groups.map((group, gi) => (
          <div key={group.label} className={gi > 0 ? 'pt-3' : ''}>
            {collapsed ? (
              gi > 0 && <div className="mx-2 mb-2 h-px bg-slate-200/70 dark:bg-white/10" />
            ) : (
              <p className="mb-1 px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {group.label}
              </p>
            )}
            {group.items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={onNavigate}
                title={collapsed ? item.label : undefined}
                className={({ isActive }) =>
                  `side-link ${collapsed ? 'justify-center px-2' : ''} ${isActive ? 'side-link-active' : ''}`
                }
              >
                <Icon name={item.icon} size={18} className="shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      {/* Profile */}
      <div className="border-t border-white/40 p-3 dark:border-white/10">
        <ProfileMenu collapsed={collapsed} />
      </div>
    </div>
  );
}
