import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../store/auth';
import { useTheme } from '../store/theme';
import Avatar from './Avatar';
import Icon from './Icon';

/** Turn ROLE_* authorities into a friendly role label. */
export function roleLabel(authorities: string[]): string {
  if (authorities.includes('ROLE_SUPER_ADMIN')) return 'Super admin';
  if (authorities.includes('ROLE_OWNER')) return 'Owner';
  if (authorities.includes('ROLE_MANAGER')) return 'Manager';
  if (authorities.includes('ROLE_STAFF')) return 'Staff';
  return authorities[0]?.replace(/^ROLE_/, '').toLowerCase() || 'Member';
}

/** Prettify a tenant slug (book-nook → Book Nook) for display. */
export function libraryName(slug: string | null): string {
  if (!slug) return 'Reading Library';
  return slug
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export default function ProfileMenu({ collapsed }: { collapsed: boolean }) {
  const session = useAuth((s) => s.session);
  const logout = useAuth((s) => s.logout);
  const theme = useTheme((s) => s.theme);
  const toggleTheme = useTheme((s) => s.toggle);
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!session) return null;
  const role = roleLabel(session.authorities);
  const library = libraryName(session.tenantSlug);

  const onLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="relative" ref={ref}>
      {open && (
        <div
          className={`absolute bottom-full left-0 z-20 mb-2 origin-bottom animate-scale-in overflow-hidden rounded-2xl border border-white/60 bg-white/80 p-1.5 shadow-xl backdrop-blur-xl dark:border-white/10 dark:bg-slate-800/85 ${
            collapsed ? 'w-60' : 'w-full min-w-56'
          }`}
        >
          <div className="flex items-center gap-3 px-2.5 py-2">
            <Avatar name={session.fullName} size={38} />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">
                {session.fullName}
              </p>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                {role} · {library}
              </p>
            </div>
          </div>
          <div className="my-1 h-px bg-slate-200/70 dark:bg-white/10" />
          <MenuButton icon="user" label="Profile details" onClick={() => { navigate('/profile'); setOpen(false); }} />
          <MenuButton
            icon={theme === 'dark' ? 'sun' : 'moon'}
            label={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            onClick={toggleTheme}
          />
          <div className="my-1 h-px bg-slate-200/70 dark:bg-white/10" />
          <MenuButton icon="logout" label="Log out" danger onClick={onLogout} />
        </div>
      )}

      <button
        onClick={() => setOpen((v) => !v)}
        title={collapsed ? session.fullName : undefined}
        className={`flex w-full items-center gap-3 rounded-xl border border-white/50 bg-white/40 p-2 text-left transition hover:bg-white/70 dark:border-white/10 dark:bg-white/[0.04] dark:hover:bg-white/10 ${
          collapsed ? 'justify-center' : ''
        }`}
      >
        <Avatar name={session.fullName} size={collapsed ? 34 : 36} />
        {!collapsed && (
          <>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">
                {session.fullName}
              </p>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                {role} · {library}
              </p>
            </div>
            <Icon name="chevronDown" size={16} className="shrink-0 text-slate-400" />
          </>
        )}
      </button>
    </div>
  );
}

function MenuButton({
  icon,
  label,
  onClick,
  danger,
}: {
  icon: Parameters<typeof Icon>[0]['name'];
  label: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm font-medium transition ${
        danger
          ? 'text-rose-600 hover:bg-rose-50/80 dark:text-rose-400 dark:hover:bg-rose-500/10'
          : 'text-slate-600 hover:bg-white/70 dark:text-slate-300 dark:hover:bg-white/10'
      }`}
    >
      <Icon name={icon} size={16} />
      {label}
    </button>
  );
}
