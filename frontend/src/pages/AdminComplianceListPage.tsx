import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import Avatar from '../components/Avatar';
import Icon from '../components/Icon';
import type { ComplianceSummary } from '../lib/types';

const STATUS_STYLE: Record<
  ComplianceSummary['verificationStatus'],
  { pill: string; dot: string; label: string }
> = {
  PENDING: { pill: 'bg-warning/15 text-warning', dot: 'bg-warning', label: 'Pending' },
  VERIFIED: { pill: 'bg-success/15 text-success', dot: 'bg-success', label: 'Verified' },
  REJECTED: { pill: 'bg-destructive/15 text-destructive', dot: 'bg-destructive', label: 'Rejected' },
};

const TILES: Array<{ status: ComplianceSummary['verificationStatus']; label: string; color: string }> = [
  { status: 'PENDING', label: 'Pending review', color: 'text-warning' },
  { status: 'VERIFIED', label: 'Verified', color: 'text-success' },
  { status: 'REJECTED', label: 'Rejected', color: 'text-destructive' },
];

const TH =
  'bg-muted/50 px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground';

export default function AdminComplianceListPage() {
  const navigate = useNavigate();
  const list = useQuery({
    queryKey: ['admin', 'compliance'],
    queryFn: async () => (await api.get<ComplianceSummary[]>('/api/admin/tenants/compliance')).data,
  });

  const rows = list.data ?? [];
  const countBy = (status: ComplianceSummary['verificationStatus']) =>
    rows.filter((c) => c.verificationStatus === status).length;

  return (
    <div>
      <div className="animate-rise mb-6">
        <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ochre">Admin</div>
        <h1 className="page-title mt-1.5">Library verification</h1>
        <p className="page-subtitle">
          Compliance queue. Review the identity and business documents each library owner submitted.
        </p>
      </div>

      <div className="animate-rise mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {TILES.map((t) => (
          <div key={t.status} className="glass-panel hover-lift p-5">
            <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              {t.label}
            </div>
            <div className={`font-display tabular-nums mt-2 text-3xl font-semibold ${t.color}`}>
              {countBy(t.status)}
            </div>
          </div>
        ))}
      </div>

      <div className="glass-panel animate-rise overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse">
            <thead>
              <tr>
                <th className={TH}>Library</th>
                <th className={TH}>ID proof</th>
                <th className={TH}>Documents</th>
                <th className={TH}>Status</th>
                <th className={`${TH} text-right`}></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => {
                const status = STATUS_STYLE[c.verificationStatus];
                return (
                  <tr
                    key={c.tenantId}
                    onClick={() => navigate(`/admin/compliance/${c.tenantId}`)}
                    className="cursor-pointer border-t border-border transition-colors hover:bg-accent/50"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar name={c.name} size={34} />
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold text-foreground">{c.name}</div>
                          <div className="tabular-nums truncate text-xs text-muted-foreground">{c.slug}</div>
                        </div>
                      </div>
                    </td>
                    <td className="tabular-nums px-4 py-3 text-sm text-muted-foreground">
                      {c.idProofNumberMasked ?? '—'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Icon
                            name={c.hasIdProofFile ? 'check' : 'close'}
                            className={`h-3.5 w-3.5 ${c.hasIdProofFile ? 'text-success' : 'text-muted-foreground'}`}
                          />
                          ID
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Icon
                            name={c.hasBusinessDoc ? 'check' : 'close'}
                            className={`h-3.5 w-3.5 ${c.hasBusinessDoc ? 'text-success' : 'text-muted-foreground'}`}
                          />
                          Business
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${status.pill}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${status.dot}`} />
                        {status.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className="ink-link inline-flex items-center gap-1 text-xs font-semibold text-primary">
                        Review
                        <Icon name="chevronRight" className="h-3.5 w-3.5" />
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {list.isError && (
          <p className="px-4 py-4 text-sm text-destructive">Couldn't load libraries — try refreshing.</p>
        )}
        {!list.isError && rows.length === 0 && (
          <p className="px-4 py-4 text-sm text-muted-foreground">No libraries yet.</p>
        )}
      </div>
    </div>
  );
}
