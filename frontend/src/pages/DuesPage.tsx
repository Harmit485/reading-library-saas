import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import type { DuesReport } from '../lib/types';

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

export default function DuesPage() {
  const [gstMonth, setGstMonth] = useState(() => new Date().toISOString().slice(0, 7));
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

  return (
    <div>
      <h1 className="page-title">Dues aging</h1>
      <p className="page-subtitle mb-5">
        Outstanding on active subscriptions, bucketed by age since start.
      </p>

      <div className="stagger grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Stat label="Total outstanding" value={d ? `₹${d.totalOutstanding}` : '…'} accent />
        <Stat label="0–7 days" value={d ? `₹${d.bucket0to7.amount}` : '…'} sub={d ? `${d.bucket0to7.count} members` : ''} />
        <Stat label="8–30 days" value={d ? `₹${d.bucket8to30.amount}` : '…'} sub={d ? `${d.bucket8to30.count} members` : ''} />
        <Stat label="30+ days" value={d ? `₹${d.bucket30plus.amount}` : '…'} sub={d ? `${d.bucket30plus.count} members` : ''} />
      </div>

      <div className="glass-panel animate-rise mt-5 divide-y divide-white/40 dark:divide-white/5 overflow-hidden">
        {(d?.lines ?? []).map((l) => (
          <Link
            key={l.subscriptionId}
            to={`/members/${l.memberId}`}
            className="flex items-center justify-between px-5 py-3 transition hover:bg-white/50"
          >
            <span className="font-medium text-slate-800 dark:text-slate-100">{l.memberName}</span>
            <div className="flex items-center gap-4 text-sm">
              <span className="text-xs text-slate-400 dark:text-slate-500">{l.ageDays}d</span>
              <span className="font-medium text-rose-600 dark:text-rose-400">₹{l.outstanding}</span>
            </div>
          </Link>
        ))}
        {d && d.lines.length === 0 && (
          <p className="px-5 py-4 text-sm text-slate-400 dark:text-slate-500">No dues — everyone is paid up.</p>
        )}
      </div>

      <div className="mt-8 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-slate-800 dark:text-slate-100">GST summary</h2>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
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
        <Stat label="Net collections" value={g ? `₹${g.netCollections}` : '…'} sub={g ? `${g.receiptCount} receipts − ₹${g.refunds} refunds` : ''} accent />
        <Stat label="Taxable value" value={g ? `₹${g.taxableValue}` : '…'} />
        <Stat label="CGST" value={g ? `₹${g.cgst}` : '…'} sub={g ? `${g.gstRatePercent / 2}%` : ''} />
        <Stat label="SGST" value={g ? `₹${g.sgst}` : '…'} sub={g ? `${g.gstRatePercent / 2}%` : ''} />
      </div>
    </div>
  );
}

function Stat({ label, value, sub, accent }: { label: string; value: string; sub?: string; accent?: boolean }) {
  return (
    <div className="glass-panel hover-lift p-5">
      <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
      <p className={`mt-1 text-2xl font-semibold tabular-nums ${accent ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-800 dark:text-slate-100'}`}>{value}</p>
      {sub && <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">{sub}</p>}
    </div>
  );
}
