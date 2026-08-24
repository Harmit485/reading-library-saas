import { useMemo, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { TooltipProps } from 'recharts';
import { api } from '../lib/api';
import type { DashboardData } from '../lib/types';
import PeriodSelector, { computeRange, defaultPeriod, type PeriodState } from '../components/PeriodSelector';
import AnimatedNumber from '../components/AnimatedNumber';
import { SkeletonCards } from '../components/Skeleton';
import { useTheme } from '../store/theme';
import { useTenant } from '../lib/useTenant';

const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;

// Validated categorical palette (see the dataviz skill) — one hex set per theme
// so series colors stay CVD-safe and on-contrast in both light and dark.
const CHART_COLORS = {
  light: {
    grid: '#e1e0d9',
    revenue: '#2a78d6',
    expense: '#eb6834',
    modes: ['#2a78d6', '#008300', '#e87ba4', '#eda100', '#1baf7a'],
  },
  dark: {
    grid: '#2c2c2a',
    revenue: '#3987e5',
    expense: '#d95926',
    modes: ['#3987e5', '#008300', '#d55181', '#c98500', '#199e70'],
  },
};

const tickLabel = (d: string) =>
  d.length === 7 ? new Date(`${d}-01`).toLocaleString('en-US', { month: 'short' }) : d.slice(5);
const tooltipLabel = (d: string) =>
  d.length === 7
    ? new Date(`${d}-01`).toLocaleString('en-US', { month: 'long', year: 'numeric' })
    : d;

export default function DashboardPage() {
  const [period, setPeriod] = useState<PeriodState>(defaultPeriod);
  const tenant = useTenant();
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

  const header = (
    <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
      <div>
        <h1 className="page-title">Dashboard</h1>
        <p className="page-subtitle">
          Financials for <span className="font-medium text-slate-600 dark:text-slate-300">{range.label}</span>
          {isFetching && <span className="ml-2 text-xs text-indigo-500 dark:text-indigo-400">updating…</span>}
        </p>
      </div>
      <PeriodSelector value={period} onChange={setPeriod} />
    </div>
  );

  if (isLoading) {
    return (
      <div>
        {header}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <SkeletonCards count={4} />
        </div>
      </div>
    );
  }
  if (isError || !data) {
    return (
      <div>
        {header}
        <p className="text-sm text-rose-600 dark:text-rose-400">Could not load the dashboard.</p>
      </div>
    );
  }

  const { period: p, membership: m, occupancy: o, cashflow } = data;
  const modeData = Object.entries(p.paymentModeSplit).map(([name, value]) => ({ name, value }));
  const cfInterval = Math.max(0, Math.floor(cashflow.length / 8));

  return (
    <div>
      {header}

      {/* Headline KPIs for the selected period */}
      <div className="stagger grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi label="Revenue" value={p.revenue} accent="indigo" />
        <Kpi label="Expenses" value={p.expenses} />
        <Kpi label="Net profit" value={p.net} accent={p.net >= 0 ? 'emerald' : 'rose'} />
        <Kpi
          label="Outstanding dues"
          value={data.totalOutstanding}
          accent="rose"
          sub={<Link to="/dues" className="hover:underline">view aging →</Link>}
        />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Cash flow */}
        <div className="glass-panel p-5 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <p className="section-title">Cash flow · {range.label}</p>
            <Legend items={[{ label: 'Revenue', color: c.revenue }, { label: 'Expenses', color: c.expense }]} />
          </div>
          {cashflow.length === 0 ? (
            <p className="text-sm text-slate-400 dark:text-slate-500">No activity in this period.</p>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={cashflow} margin={{ left: 0, right: 8, top: 4 }}>
                <defs>
                  <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={c.revenue} stopOpacity={0.22} />
                    <stop offset="100%" stopColor={c.revenue} stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="exp" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={c.expense} stopOpacity={0.18} />
                    <stop offset="100%" stopColor={c.expense} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke={c.grid} strokeDasharray="0" />
                <XAxis
                  dataKey="date"
                  tickFormatter={tickLabel}
                  tick={{ fontSize: 10, fill: '#94a3b8' }}
                  interval={cfInterval}
                  axisLine={{ stroke: c.grid }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 10, fill: '#94a3b8' }}
                  width={60}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => v.toLocaleString('en-IN')}
                />
                <Tooltip content={<CashflowTooltip />} cursor={{ stroke: c.grid, strokeWidth: 1 }} />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  name="Revenue"
                  stroke={c.revenue}
                  strokeWidth={2}
                  strokeLinecap="round"
                  fill="url(#rev)"
                  activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--chart-surface, #fff)' }}
                />
                <Area
                  type="monotone"
                  dataKey="expense"
                  name="Expenses"
                  stroke={c.expense}
                  strokeWidth={2}
                  strokeLinecap="round"
                  fill="url(#exp)"
                  activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--chart-surface, #fff)' }}
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Payment mode split — a horizontal stacked bar reads part-to-whole
            better than a donut, and keeps every value directly labeled. */}
        <div className="glass-panel p-5">
          <div className="mb-3 flex items-baseline justify-between">
            <p className="section-title">Payment mode</p>
            {modeData.length > 0 && (
              <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                {inr(modeData.reduce((s, x) => s + x.value, 0))}
              </span>
            )}
          </div>
          {modeData.length === 0 ? (
            <p className="text-sm text-slate-400 dark:text-slate-500">No payments in this period.</p>
          ) : (
            <PaymentModeBar modeData={modeData} colors={c.modes} />
          )}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Occupancy (current) */}
        <div className="glass-panel p-5 lg:col-span-2">
          <div className="mb-3 flex items-baseline justify-between">
            <p className="section-title">Occupancy by shift <span className="font-normal text-slate-400 dark:text-slate-500">· now</span></p>
            <span className="text-sm text-slate-500 dark:text-slate-400">
              overall {o.overallPercent}% · {o.activeAllocations}/{o.activeSeats} seats
            </span>
          </div>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={o.perShift} margin={{ left: 0, right: 8, top: 4 }}>
              <CartesianGrid vertical={false} stroke={c.grid} strokeDasharray="0" />
              <XAxis dataKey="shiftName" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={{ stroke: c.grid }} tickLine={false} />
              <YAxis
                tick={{ fontSize: 10, fill: '#94a3b8' }}
                width={40}
                unit="%"
                domain={[0, 100]}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip formatter={(v: number) => `${v}%`} contentStyle={{ borderRadius: 12, fontSize: 12 }} />
              <Bar dataKey="percent" radius={[6, 6, 0, 0]} maxBarSize={40} fill={c.revenue} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Membership (current) */}
        <div className="glass-panel p-5">
          <p className="section-title mb-3">Membership <span className="font-normal text-slate-400 dark:text-slate-500">· now</span></p>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <Mini label="Active members" value={m.activeMembers} />
            <Mini label="Active subs" value={m.activeSubscriptions} />
            <Mini label="New this month" value={m.newMembersThisMonth} />
            <Mini label="Waitlisted" value={m.waitlistCount} />
          </div>
          <div className="mt-4 space-y-2">
            <Action label="Expiring in 7 days" value={m.expiring7} tone="rose" />
            <Action label="Expiring in 30 days" value={m.expiring30} tone="amber" />
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Link to="/members/new" className="btn-primary">Register member</Link>
        <Link to="/allocate" className="glass-btn">Allocate seat</Link>
        <Link to="/expenses" className="glass-btn">Add expense</Link>
      </div>
    </div>
  );
}

const MODE_LABEL: Record<string, string> = { CASH: 'Cash', UPI: 'UPI', CARD: 'Card', BANK_TRANSFER: 'Bank transfer' };

function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
      {items.map((it) => (
        <span key={it.label} className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: it.color }} />
          {it.label}
        </span>
      ))}
    </div>
  );
}

/** Custom tooltip: value leads (bold), series name follows, keyed by a short
 *  color line rather than a filled box — see the dataviz skill's interaction spec. */
function CashflowTooltip({ active, payload, label }: TooltipProps<number, string>) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="glass-panel rounded-xl border border-white/60 bg-white/95 p-3 text-xs shadow-lg backdrop-blur dark:border-white/10 dark:bg-slate-900/95">
      <p className="mb-1.5 font-medium text-slate-500 dark:text-slate-400">{tooltipLabel(String(label))}</p>
      <div className="space-y-1">
        {payload.map((entry) => (
          <div key={entry.dataKey} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
              <span className="h-0.5 w-3 rounded-full" style={{ backgroundColor: entry.color }} />
              {entry.name}
            </span>
            <span className="font-semibold text-slate-800 dark:text-slate-100">{inr(Number(entry.value))}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Part-to-whole reads better as a horizontal stacked bar than a donut — every
 *  segment is directly labeled below, so nothing relies on color alone. */
function PaymentModeBar({ modeData, colors }: { modeData: { name: string; value: number }[]; colors: string[] }) {
  const total = modeData.reduce((s, x) => s + x.value, 0);
  const sorted = [...modeData].sort((a, b) => b.value - a.value);
  return (
    <div>
      <div className="flex h-3 gap-0.5">
        {sorted.map((mode, i) => (
          <div
            key={mode.name}
            className="h-full rounded-full"
            style={{ width: `${total > 0 ? (mode.value / total) * 100 : 0}%`, backgroundColor: colors[i % colors.length] }}
            title={`${MODE_LABEL[mode.name] ?? mode.name}: ${inr(mode.value)}`}
          />
        ))}
      </div>
      <div className="mt-4 space-y-2">
        {sorted.map((mode, i) => (
          <div key={mode.name} className="flex items-center justify-between text-sm">
            <span className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: colors[i % colors.length] }} />
              {MODE_LABEL[mode.name] ?? mode.name}
            </span>
            <span className="text-slate-500 dark:text-slate-400">
              <span className="font-medium text-slate-800 dark:text-slate-100">{inr(mode.value)}</span>
              {' · '}
              {total > 0 ? Math.round((mode.value / total) * 100) : 0}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Kpi({ label, value, accent, sub }: { label: string; value: number; accent?: string; sub?: React.ReactNode }) {
  const color =
    accent === 'indigo' ? 'text-indigo-600 dark:text-indigo-400' :
    accent === 'emerald' ? 'text-emerald-600 dark:text-emerald-400' :
    accent === 'rose' ? 'text-rose-600 dark:text-rose-400' : 'text-slate-800 dark:text-slate-100';
  return (
    <div className="glass-panel hover-lift p-5">
      <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
      <p className={`mt-1 text-2xl font-semibold tabular-nums ${color}`}>
        <AnimatedNumber value={value} format={inr} />
      </p>
      {sub && <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">{sub}</p>}
    </div>
  );
}

function Mini({ label, value }: { label: string; value: number }) {
  return (
    <div className="glass-tile px-3 py-2">
      <p className="text-lg font-semibold text-slate-800 dark:text-slate-100">{value}</p>
      <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
    </div>
  );
}

function Action({ label, value, tone }: { label: string; value: number; tone: string }) {
  const cls = tone === 'rose' ? 'text-rose-600 dark:text-rose-400' : 'text-amber-600 dark:text-amber-300';
  return (
    <div className="flex items-center justify-between glass-tile px-3 py-2 text-sm">
      <span className="text-slate-600 dark:text-slate-300">{label}</span>
      <span className={`font-semibold ${value > 0 ? cls : 'text-slate-400 dark:text-slate-500'}`}>{value}</span>
    </div>
  );
}
