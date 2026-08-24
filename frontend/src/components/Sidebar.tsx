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
}: {
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const hasRole = useAuth((s) => s.hasRole);
  const session = useAuth((s) => s.session);
  const tenant = useTenant({ enabled: !!session?.tenantId });
  const groups = GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => hasRole(i.role)) })).filter(
    (g) => g.items.length > 0,
  );

  return (
    <div className="flex h-full flex-col">
      {/* Brand — 64px to align with the app header. */}
      <div
        className={`flex h-16 flex-shrink-0 items-center gap-2.5 border-b border-sidebar-border px-[18px] ${
          collapsed ? 'justify-center' : ''
        }`}
      >
        <NavLink to="/" onClick={onNavigate} className="flex min-w-0 items-center gap-2.5">
          {tenant.data?.hasLogo ? (
            <AuthImage
              url="/api/tenant/logo"
              alt={tenant.data.name}
              refreshKey={tenant.dataUpdatedAt}
              className="h-[34px] w-[34px] shrink-0 rounded-[9px] object-cover"
            />
          ) : (
            <span className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[9px] bg-primary text-primary-foreground">
              <Icon name="book" size={18} />
            </span>
          )}
          {!collapsed && (
            <span className="min-w-0 leading-[1.1]">
              <span className="font-display block truncate text-[17px] font-semibold tracking-tight text-foreground">
                {tenant.data?.name ?? 'Reading Library'}
              </span>
              <span className="block truncate text-[10.5px] uppercase tracking-[0.14em] text-muted-foreground">
                Reading Room
              </span>
            </span>
          )}
        </NavLink>
      </div>

      {/* Nav */}
      <nav className="flex-1 space-y-4 overflow-y-auto px-3 py-3.5 [scrollbar-width:thin]">
        {groups.map((group, gi) => (
          <div key={group.label} className="flex flex-col gap-0.5">
            {collapsed ? (
              gi > 0 && <div className="mx-2 mb-1.5 h-px bg-sidebar-border" />
            ) : (
              <p className="px-2.5 pb-1 pt-1.5 text-[10px] font-semibold uppercase tracking-[0.13em] text-muted-foreground">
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
      <div className="flex-shrink-0 border-t border-sidebar-border p-3">
        <ProfileMenu collapsed={collapsed} />
      </div>
    </div>
  );
}
