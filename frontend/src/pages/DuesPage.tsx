import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import type { DuesReport } from '../lib/types';
import Avatar from '../components/Avatar';
import Icon from '../components/Icon';

interface GstReport {
  month: string;
  gstin: string | null;
  legalName: string | null;
  gstRatePercent: number;
  grossCollections: number;
  refunds: number;
  netCollections: number;
  taxableValue: number;
  totalTax: number;
  cgst: number;
  sgst: number;
  receiptCount: number;
  modeSplit: Record<string, number>;
}

type Filter = 'all' | '0-7' | '8-30' | '30+';

const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
const TH = 'bg-muted/50 px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground';

function bucketPill(days: number): { label: string; cls: string } {
  if (days <= 7) return { label: '0–7 days', cls: 'bg-ochre/15 text-ochre' };
  if (days <= 30) return { label: '8–30 days', cls: 'bg-warning/15 text-warning' };
  return { label: '30+ days', cls: 'bg-destructive/15 text-destructive' };
}

export default function DuesPage() {
  const [gstMonth, setGstMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [filter, setFilter] = useState<Filter>('all');
  const dues = useQuery({
    queryKey: ['dues'],
    queryFn: async () => (await api.get<DuesReport>('/api/payments/dues')).data,
  });
  const gst = useQuery({
    queryKey: ['gst', gstMonth],
    queryFn: async () => (await api.get<GstReport>(`/api/payments/reports/gst?month=${gstMonth}`)).data,
  });

  const d = dues.data;
  const g = gst.data;

  const lines = d?.lines ?? [];
  const filtered = lines.filter((l) =>
    filter === 'all'
      ? true
      : filter === '0-7'
        ? l.ageDays <= 7
        : filter === '8-30'
          ? l.ageDays > 7 && l.ageDays <= 30
          : l.ageDays > 30,
  );

  const chips: { key: Filter; label: string; count?: number }[] = [
    { key: 'all', label: 'All', count: d?.lines.length },
    { key: '0-7', label: '0–7 days', count: d?.bucket0to7.count },
    { key: '8-30', label: '8–30 days', count: d?.bucket8to30.count },
    { key: '30+', label: '30+ days', count: d?.bucket30plus.count },
  ];

  return (
    <div className="flex flex-col lg:h-[calc(100vh-8rem)]">
      <div className="mb-6 shrink-0">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ochre">Money</p>
        <h1 className="page-title mt-1.5">Outstanding dues</h1>
        <p className="page-subtitle">Members with unpaid subscriptions, grouped by how long the balance has been open.</p>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto pr-1">
      <div className="stagger grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Tile label="Total outstanding" value={d ? inr(d.totalOutstanding) : '…'} tone="destructive" />
        <Tile label="0–7 days" value={d ? inr(d.bucket0to7.amount) : '…'} sub={d ? `${d.bucket0to7.count} members` : ''} tone="ochre" />
        <Tile label="8–30 days" value={d ? inr(d.bucket8to30.amount) : '…'} sub={d ? `${d.bucket8to30.count} members` : ''} tone="warning" />
        <Tile label="30+ days" value={d ? inr(d.bucket30plus.amount) : '…'} sub={d ? `${d.bucket30plus.count} members` : ''} tone="destructive" />
      </div>

      <div className="glass-panel animate-rise mt-5 overflow-hidden">
        <div className="flex flex-wrap gap-1.5 border-b border-border p-4">
          {chips.map((c) => (
            <button
              key={c.key}
              onClick={() => setFilter(c.key)}
              className={`rounded-lg border px-3 py-1.5 text-[12.5px] font-semibold transition ${
                filter === c.key ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-card text-muted-foreground hover:bg-accent'
              }`}
            >
              {c.label}
              {c.count != null && <span className="ml-1 opacity-70">{c.count}</span>}
            </button>
          ))}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse">
            <thead>
              <tr>
                <th className={TH}>Member</th>
                <th className={`${TH} text-right`}>Owed</th>
                <th className={`${TH} text-right`}>Days overdue</th>
                <th className={TH}>Bucket</th>
                <th className={TH} />
              </tr>
            </thead>
            <tbody>
              {filtered.map((l) => {
                const b = bucketPill(l.ageDays);
                return (
                  <tr key={l.subscriptionId} className="border-t border-border">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar
                          name={l.memberName}
                          size={34}
                          photoUrl={`/api/members/${l.memberId}/photo`}
                        />
                        <Link to={`/members/${l.memberId}`} className="ink-link text-[13.5px] font-semibold text-foreground">
                          {l.memberName}
                        </Link>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-destructive">{inr(l.outstanding)}</td>
                    <td className="px-4 py-3 text-right text-[13px] tabular-nums text-foreground">{l.ageDays}d</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-1 text-[11.5px] font-semibold ${b.cls}`}>{b.label}</span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        to={`/members/${l.memberId}`}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-[12.5px] font-semibold text-primary-foreground transition hover:bg-primary/90"
                      >
                        <Icon name="receipt" size={14} /> Record payment
                      </Link>
                    </td>
                  </tr>
                );
              })}
              {d && filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-sm text-muted-foreground">
                    {filter === 'all' ? 'No dues — everyone is paid up.' : 'Nothing in this bucket.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold tracking-tight text-foreground">GST summary</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Collections treated as GST-inclusive; taxable value backed out at {g?.gstRatePercent ?? 18}%.
            {g?.gstin ? ` GSTIN ${g.gstin}` : ' Set your GSTIN in the billing profile.'}
          </p>
        </div>
        <input
          type="month"
          value={gstMonth}
          onChange={(e) => setGstMonth(e.target.value)}
          className="glass-input w-auto py-1.5 text-sm"
        />
      </div>

      <div className="stagger mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Tile label="Net collections" value={g ? inr(g.netCollections) : '…'} sub={g ? `${g.receiptCount} receipts − ${inr(g.refunds)} refunds` : ''} tone="primary" />
        <Tile label="Taxable value" value={g ? inr(g.taxableValue) : '…'} />
        <Tile label="CGST" value={g ? inr(g.cgst) : '…'} sub={g ? `${g.gstRatePercent / 2}%` : ''} />
        <Tile label="SGST" value={g ? inr(g.sgst) : '…'} sub={g ? `${g.gstRatePercent / 2}%` : ''} />
      </div>
      </div>
    </div>
  );
}

function Tile({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: 'primary' | 'ochre' | 'warning' | 'destructive' }) {
  const color =
    tone === 'primary' ? 'text-primary' :
    tone === 'ochre' ? 'text-ochre' :
    tone === 'warning' ? 'text-warning' :
    tone === 'destructive' ? 'text-destructive' : 'text-foreground';
  return (
    <div className="glass-panel hover-lift p-5">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className={`font-display mt-2 text-[28px] font-semibold leading-none tabular-nums ${color}`}>{value}</p>
      {sub && <p className="mt-1.5 text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}
