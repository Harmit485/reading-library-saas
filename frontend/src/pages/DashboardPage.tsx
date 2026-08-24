import { useMemo, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { TooltipProps } from 'recharts';
import { api } from '../lib/api';
import type { DashboardData } from '../lib/types';
import PeriodSelector, {
  computeRange,
  defaultPeriod,
  isoLocal,
  type PeriodState,
  type Preset,
} from '../components/PeriodSelector';
import AnimatedNumber from '../components/AnimatedNumber';
import { SkeletonCards } from '../components/Skeleton';
import Icon, { type IconName } from '../components/Icon';
import { useTheme } from '../store/theme';
import { useTenant } from '../lib/useTenant';
import { useAuth } from '../store/auth';

const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;

const CHART_COLORS = {
  light: { grid: '#e5dfd2', tick: '#9a9082', revenue: '#2e5d4e', expense: '#c08a3e', modes: ['#2e5d4e', '#c08a3e', '#5a7387', '#9c6b3f', '#7d8a5a'] },
  dark: { grid: '#302b23', tick: '#8a8073', revenue: '#5aa588', expense: '#d9a95e', modes: ['#5aa588', '#d9a95e', '#8ea6bd', '#c89a6a', '#a3b57e'] },
};

const DELTA_LABEL: Record<Preset, string> = {
  today: 'vs yesterday',
  week: 'vs last week',
  month: 'vs last month',
  year: 'vs last year',
  all: '',
  custom: 'vs prev. period',
};

const tickLabel = (d: string) =>
  d.length === 7 ? new Date(`${d}-01`).toLocaleString('en-US', { month: 'short' }) : d.slice(5);
const tooltipLabel = (d: string) =>
  d.length === 7 ? new Date(`${d}-01`).toLocaleString('en-US', { month: 'long', year: 'numeric' }) : d;

type Delta = { pct: number; up: boolean; good: boolean } | null;
function mkDelta(cur: number, prevVal: number | undefined, goodUp: boolean): Delta {
  if (prevVal == null || prevVal === 0) return null;
  const pct = ((cur - prevVal) / Math.abs(prevVal)) * 100;
  const up = pct >= 0;
  return { pct: Math.abs(pct), up, good: goodUp ? up : !up };
}

export default function DashboardPage() {
  const [period, setPeriod] = useState<PeriodState>(defaultPeriod);
  const tenant = useTenant();
  const session = useAuth((s) => s.session);
  const range = useMemo(() => computeRange(period, tenant.data?.createdAt), [period, tenant.data?.createdAt]);
  const theme = useTheme((s) => s.theme);
  const c = CHART_COLORS[theme];

  const { data, isLoading, isError, isFetching } = useQuery({
    queryKey: ['dashboard', range.from ?? null, range.to ?? null],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (range.from) params.set('from', range.from);
      if (range.to) params.set('to', range.to);
      const qs = params.toString();
      return (await api.get<DashboardData>(`/api/dashboard${qs ? `?${qs}` : ''}`)).data;
    },
    refetchInterval: 60_000,
    placeholderData: keepPreviousData,
  });

  // The API returns one period at a time, so fetch the immediately-preceding
  // equal-length window to compute honest "vs last period" deltas.
  const explicitCur = useMemo(() => {
    if (range.from && range.to) return { from: range.from, to: range.to };
    const now = new Date();
    return { from: isoLocal(new Date(now.getFullYear(), now.getMonth(), 1)), to: isoLocal(now) };
  }, [range.from, range.to]);
  const prevRange = useMemo(() => {
    if (period.preset === 'all') return null;
    const fromD = new Date(explicitCur.from);
    const toD = new Date(explicitCur.to);
    const days = Math.round((toD.getTime() - fromD.getTime()) / 86_400_000) + 1;
    const prevTo = new Date(fromD);
    prevTo.setDate(prevTo.getDate() - 1);
    const prevFrom = new Date(prevTo);
    prevFrom.setDate(prevFrom.getDate() - days + 1);
    return { from: isoLocal(prevFrom), to: isoLocal(prevTo) };
  }, [explicitCur, period.preset]);
  const prevQuery = useQuery({
    queryKey: ['dashboard', prevRange?.from ?? null, prevRange?.to ?? null],
    queryFn: async () =>
      (await api.get<DashboardData>(`/api/dashboard?from=${prevRange!.from}&to=${prevRange!.to}`)).data,
    enabled: !!prevRange,
    staleTime: 60_000,
  });

  const now = new Date();
  const greeting = now.getHours() < 12 ? 'Good morning' : now.getHours() < 17 ? 'Good afternoon' : 'Good evening';
  const firstName = session?.fullName?.trim().split(/\s+/)[0] ?? 'there';
  const today = now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });

  const header = (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="text-[13px] text-muted-foreground">
          {tenant.data?.name ? `${tenant.data.name} · ` : ''}
          {today}
          {isFetching && <span className="ml-2 text-primary">updating…</span>}
        </p>
        <h1 className="font-display text-[26px] font-semibold tracking-tight text-foreground">
          {greeting}, {firstName}.
        </h1>
      </div>
      <PeriodSelector value={period} onChange={setPeriod} />
    </div>
  );

  if (isLoading) {
    return (
      <div>
        {header}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <SkeletonCards count={4} />
        </div>
      </div>
    );
  }
  if (isError || !data) {
    return (
      <div>
        {header}
        <p className="text-sm text-destructive">Could not load the dashboard.</p>
      </div>
    );
  }

  const { period: p, membership: m, occupancy: o, cashflow } = data;
  const prev = prevQuery.data;
  const modeData = Object.entries(p.paymentModeSplit).map(([name, value]) => ({ name, value }));
  const cfInterval = Math.max(0, Math.floor(cashflow.length / 8));
  const deltaLabel = DELTA_LABEL[period.preset];

  return (
    <div>
      {header}

      {/* KPIs with period-over-period deltas */}
      <div className="stagger grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Revenue" icon="trendingUp" value={p.revenue} tone="primary"
          delta={mkDelta(p.revenue, prev?.period.revenue, true)} deltaLabel={deltaLabel} />
        <Kpi label="Expenses" icon="trendingDown" value={p.expenses}
          delta={mkDelta(p.expenses, prev?.period.expenses, false)} deltaLabel={deltaLabel} />
        <Kpi label="Net profit" icon="wallet" value={p.net} tone={p.net >= 0 ? 'success' : 'destructive'}
          delta={mkDelta(p.net, prev?.period.net, true)} deltaLabel={deltaLabel} />
        <Kpi label="Outstanding dues" icon="alertCircle" value={data.totalOutstanding} tone="destructive"
          delta={mkDelta(data.totalOutstanding, prev?.totalOutstanding, false)} deltaLabel={deltaLabel}
          sub={<Link to="/dues" className="ink-link">view aging →</Link>} />
      </div>

      {/* Row 2 — cash flow (wide) + membership (prominent) */}
      <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-3">
        <div className="glass-panel p-5 lg:col-span-2">
          <div className="mb-3 flex items-start justify-between">
            <div>
              <h3 className="font-display text-base font-semibold text-foreground">Cash flow</h3>
              <p className="text-xs text-muted-foreground">Revenue vs expenses · {range.label}</p>
            </div>
            <Legend items={[{ label: 'Revenue', color: c.revenue }, { label: 'Expenses', color: c.expense }]} />
          </div>
          {cashflow.length === 0 ? (
            <div className="flex h-[176px] items-center justify-center text-sm text-muted-foreground">No activity in this period.</div>
          ) : (
            <ResponsiveContainer width="100%" height={176}>
              <AreaChart data={cashflow} margin={{ left: 0, right: 8, top: 4 }}>
                <defs>
                  <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={c.revenue} stopOpacity={0.24} />
                    <stop offset="100%" stopColor={c.revenue} stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="exp" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={c.expense} stopOpacity={0.2} />
                    <stop offset="100%" stopColor={c.expense} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke={c.grid} strokeDasharray="0" />
                <XAxis dataKey="date" tickFormatter={tickLabel} tick={{ fontSize: 10, fill: c.tick }} interval={cfInterval} axisLine={{ stroke: c.grid }} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: c.tick }} width={54} axisLine={false} tickLine={false} tickFormatter={(v: number) => v.toLocaleString('en-IN')} />
                <Tooltip content={<CashflowTooltip />} cursor={{ stroke: c.grid, strokeWidth: 1 }} />
                <Area type="monotone" dataKey="revenue" name="Revenue" stroke={c.revenue} strokeWidth={2.5} strokeLinecap="round" fill="url(#rev)" activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--chart-surface, #fff)' }} />
                <Area type="monotone" dataKey="expense" name="Expenses" stroke={c.expense} strokeWidth={2.5} strokeLinecap="round" fill="url(#exp)" activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--chart-surface, #fff)' }} />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="glass-panel flex flex-col p-5">
          <h3 className="font-display text-base font-semibold text-foreground">
            Membership <span className="text-xs font-normal text-muted-foreground">· now</span>
          </h3>
          <div className="mt-4 grid flex-1 grid-cols-2 gap-2.5">
            <MStat label="Active members" value={m.activeMembers} />
            <MStat label="Active subscriptions" value={m.activeSubscriptions} />
            <MStat label="New this month" value={m.newMembersThisMonth} tone="primary" />
            <MStat label="Waitlisted" value={m.waitlistCount} />
            <MStat label="Expiring in 7 days" value={m.expiring7} tone="destructive" />
            <MStat label="Expiring in 30 days" value={m.expiring30} tone="ochre" />
          </div>
        </div>
      </div>

      {/* Row 3 — payment modes (small) · occupancy (real shifts) · quick actions */}
      <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
        <div className="glass-panel flex flex-col p-5">
          <div className="mb-4 flex items-baseline justify-between">
            <h3 className="font-display text-base font-semibold text-foreground">Payment modes</h3>
            {modeData.length > 0 && (
              <span className="font-display tabular-nums text-sm font-semibold text-foreground">
                {inr(modeData.reduce((s, x) => s + x.value, 0))}
              </span>
            )}
          </div>
          {modeData.length === 0 ? (
            <p className="text-sm text-muted-foreground">No payments in this period.</p>
          ) : (
            <PaymentModeBar modeData={modeData} colors={c.modes} />
          )}
        </div>

        <div className="glass-panel flex flex-col p-5">
          <div className="mb-4 flex items-baseline justify-between">
            <h3 className="font-display text-base font-semibold text-foreground">Occupancy by shift</h3>
            <span className="text-xs text-muted-foreground">{o.overallPercent}% now</span>
          </div>
          <div className="flex flex-1 flex-col justify-around gap-3 py-0.5">
            {o.perShift.map((s) => (
              <div key={s.shiftId}>
                <div className="mb-1.5 flex items-baseline justify-between text-[13px]">
                  <span className="font-medium text-foreground">{s.shiftName}</span>
                  <span className="tabular-nums text-muted-foreground">{s.percent}%</span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-primary transition-[width] duration-500" style={{ width: `${Math.max(0, Math.min(100, s.percent))}%` }} />
                </div>
              </div>
            ))}
            {o.perShift.length === 0 && <p className="text-sm text-muted-foreground">No shifts configured yet.</p>}
          </div>
        </div>

        <div className="glass-panel flex flex-col p-5">
          <h3 className="font-display text-base font-semibold text-foreground">Quick actions</h3>
          <div className="mt-4 flex flex-1 flex-col gap-2.5">
            <ActionBtn to="/members/new" icon="members" label="Register member" />
            <ActionBtn to="/allocate" icon="allocate" label="Allocate seat" />
            <ActionBtn to="/expenses" icon="expenses" label="Add expense" />
            <ActionBtn to="/dues" icon="receipt" label="Record payment" />
          </div>
        </div>
      </div>
    </div>
  );
}

const MODE_LABEL: Record<string, string> = { CASH: 'Cash', UPI: 'UPI', CARD: 'Card', BANK_TRANSFER: 'Bank transfer' };

function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <div className="flex items-center gap-3 text-xs text-muted-foreground">
      {items.map((it) => (
        <span key={it.label} className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-[3px]" style={{ backgroundColor: it.color }} />
          {it.label}
        </span>
      ))}
    </div>
  );
}

function CashflowTooltip({ active, payload, label }: TooltipProps<number, string>) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-xl border border-border bg-popover p-3 text-xs shadow-paper-lg">
      <p className="mb-1.5 font-medium text-muted-foreground">{tooltipLabel(String(label))}</p>
      <div className="space-y-1">
        {payload.map((entry) => (
          <div key={entry.dataKey} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <span className="h-0.5 w-3 rounded-full" style={{ backgroundColor: entry.color }} />
              {entry.name}
            </span>
            <span className="font-semibold tabular-nums text-foreground">{inr(Number(entry.value))}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function PaymentModeBar({ modeData, colors }: { modeData: { name: string; value: number }[]; colors: string[] }) {
  const total = modeData.reduce((s, x) => s + x.value, 0);
  const sorted = [...modeData].sort((a, b) => b.value - a.value);
  return (
    <div className="flex flex-1 flex-col">
      <div className="mb-4 flex h-3.5 gap-0.5 overflow-hidden rounded-full">
        {sorted.map((mode, i) => (
          <div key={mode.name} className="h-full" style={{ width: `${total > 0 ? (mode.value / total) * 100 : 0}%`, backgroundColor: colors[i % colors.length] }} title={`${MODE_LABEL[mode.name] ?? mode.name}: ${inr(mode.value)}`} />
        ))}
      </div>
      <div className="flex flex-1 flex-col justify-around gap-2">
        {sorted.map((mode, i) => (
          <div key={mode.name} className="flex items-center justify-between border-b border-border/60 pb-2 last:border-0 last:pb-0">
            <span className="flex items-center gap-2 text-sm text-foreground">
              <span className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ backgroundColor: colors[i % colors.length] }} />
              {MODE_LABEL[mode.name] ?? mode.name}
            </span>
            <span className="flex items-baseline gap-2">
              <span className="text-xs tabular-nums text-muted-foreground">{inr(mode.value)}</span>
              <span className="font-display tabular-nums text-lg font-semibold text-foreground">
                {total > 0 ? Math.round((mode.value / total) * 100) : 0}%
              </span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Kpi({
  label, icon, value, tone, delta, deltaLabel, sub,
}: {
  label: string;
  icon: IconName;
  value: number;
  tone?: 'primary' | 'success' | 'destructive';
  delta?: Delta;
  deltaLabel?: string;
  sub?: React.ReactNode;
}) {
  const color = tone === 'primary' ? 'text-primary' : tone === 'success' ? 'text-success' : tone === 'destructive' ? 'text-destructive' : 'text-foreground';
  return (
    <div className="glass-panel p-4">
      <div className="mb-2.5 flex items-center gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-primary/10 text-primary">
          <Icon name={icon} size={16} />
        </span>
        <span className="text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</span>
      </div>
      <p className={`font-display tabular-nums text-[26px] font-semibold leading-none ${color}`}>
        <AnimatedNumber value={value} format={inr} />
      </p>
      <div className="mt-2 flex items-center gap-1.5">
        {delta ? (
          <>
            <span className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11px] font-semibold ${delta.good ? 'bg-success/15 text-success' : 'bg-destructive/15 text-destructive'}`}>
              <Icon name={delta.up ? 'arrowUpRight' : 'arrowDownRight'} size={11} />
              {delta.pct >= 1000 ? '999+' : delta.pct.toFixed(1)}%
            </span>
            {deltaLabel && <span className="text-[11px] text-muted-foreground">{deltaLabel}</span>}
          </>
        ) : sub ? (
          <span className="text-[11px] text-muted-foreground">{sub}</span>
        ) : (
          <span className="text-[11px] text-transparent">—</span>
        )}
      </div>
    </div>
  );
}

function MStat({ label, value, tone }: { label: string; value: number; tone?: 'primary' | 'destructive' | 'ochre' }) {
  const color = tone === 'primary' ? 'text-primary' : tone === 'destructive' ? 'text-destructive' : tone === 'ochre' ? 'text-ochre' : 'text-foreground';
  return (
    <div className="flex flex-col justify-center rounded-xl border border-border bg-muted/40 px-3.5 py-2">
      <div className={`font-display tabular-nums text-[23px] font-semibold leading-none ${color}`}>{value}</div>
      <div className="mt-1 text-[11.5px] text-muted-foreground">{label}</div>
    </div>
  );
}

function ActionBtn({ to, icon, label }: { to: string; icon: IconName; label: string }) {
  return (
    <Link
      to={to}
      className="group flex min-h-[40px] flex-1 items-center gap-3 rounded-xl border border-border bg-muted/50 px-3.5 shadow-sm transition hover:-translate-y-px hover:border-primary/40 hover:bg-accent hover:shadow-paper"
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
        <Icon name={icon} size={16} />
      </span>
      <span className="whitespace-nowrap text-[13px] font-semibold text-foreground">{label}</span>
      <Icon name="chevronRight" size={15} className="ml-auto shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary" />
    </Link>
  );
}
