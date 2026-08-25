import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import Icon from '../components/Icon';
import type { ComplianceSummary } from '../lib/types';

function errorMessage(e: unknown, fallback: string): string {
  return (e as { response?: { data?: { message?: string } } }).response?.data?.message ?? fallback;
}

async function openBlob(url: string) {
  const res = await api.get(url, { responseType: 'blob' });
  window.open(URL.createObjectURL(res.data as Blob), '_blank');
}

const STATUS_META: Record<
  ComplianceSummary['verificationStatus'],
  { label: string; pill: string; dot: string }
> = {
  PENDING: { label: 'Pending review', pill: 'bg-warning/15 text-warning', dot: 'bg-warning' },
  VERIFIED: { label: 'Verified', pill: 'bg-success/15 text-success', dot: 'bg-success' },
  REJECTED: { label: 'Rejected', pill: 'bg-destructive/15 text-destructive', dot: 'bg-destructive' },
};

export default function AdminComplianceDetailPage() {
  const { tenantId } = useParams<{ tenantId: string }>();
  const queryClient = useQueryClient();
  const compliance = useQuery({
    queryKey: ['admin', 'compliance', tenantId],
    queryFn: async () => (await api.get<ComplianceSummary>(`/api/admin/tenants/${tenantId}/compliance`)).data,
  });
  const [revealed, setRevealed] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reveal = async () => {
    setError(null);
    try {
      const res = await api.get<{ idProofNumber: string }>(
        `/api/admin/tenants/${tenantId}/compliance/id-proof-number/reveal`,
      );
      setRevealed(res.data.idProofNumber);
    } catch (e) {
      setError(errorMessage(e, 'Could not reveal ID number'));
    }
  };

  const setStatus = async (status: 'VERIFIED' | 'REJECTED') => {
    setSaving(true);
    setError(null);
    try {
      await api.put(`/api/admin/tenants/${tenantId}/compliance/verification`, {
        status,
        note: note || undefined,
      });
      await queryClient.invalidateQueries({ queryKey: ['admin', 'compliance'] });
      await queryClient.invalidateQueries({ queryKey: ['admin', 'compliance', tenantId] });
    } catch (e) {
      setError(errorMessage(e, 'Could not update verification status'));
    } finally {
      setSaving(false);
    }
  };

  if (compliance.isError) {
    return (
      <p className="field-error">Couldn't load this library's verification — try refreshing.</p>
    );
  }
  if (!compliance.data) return null;
  const c = compliance.data;
  const status = STATUS_META[c.verificationStatus];
  const hasDocs = c.hasIdProofFile || c.hasBusinessDoc;

  return (
    <div>
      <Link
        to="/admin/compliance"
        className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-muted-foreground transition hover:text-foreground"
      >
        <Icon name="chevronLeft" size={15} /> Library verification
      </Link>

      <div className="animate-rise mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent text-primary">
            <Icon name="tenant" size={26} />
          </span>
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ochre">
              Admin · {c.slug}
            </div>
            <h1 className="page-title mt-1.5">{c.name}</h1>
            <p className="page-subtitle mt-1">Verification review</p>
          </div>
        </div>
        <span
          className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-semibold ${status.pill}`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${status.dot}`} />
          {status.label}
        </span>
      </div>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[1.6fr_1fr]">
        <div className="flex flex-col gap-4">
          <h3 className="font-display text-lg font-semibold text-foreground">
            Submitted documents
          </h3>

          <div className="glass-panel p-5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              ID proof number
            </p>
            <p className="mt-1 text-sm tabular-nums text-foreground">
              {revealed ?? c.idProofNumberMasked ?? 'Not submitted'}
            </p>
            {c.idProofNumberMasked && !revealed && (
              <button onClick={reveal} className="glass-btn mt-2.5 text-xs">
                <Icon name="eye" size={14} /> Reveal full number
              </button>
            )}
          </div>

          {c.hasIdProofFile && (
            <div className="glass-panel flex items-center gap-4 p-5">
              <div className="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                <Icon name="book" size={22} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-foreground">ID scan</div>
                <div className="mt-0.5 text-[12.5px] text-muted-foreground">
                  Identity proof document
                </div>
              </div>
              <button
                className="glass-btn"
                onClick={() => openBlob(`/api/admin/tenants/${tenantId}/compliance/id-proof-file`)}
              >
                <Icon name="eye" size={15} /> View
              </button>
            </div>
          )}

          {c.hasBusinessDoc && (
            <div className="glass-panel flex items-center gap-4 p-5">
              <div className="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                <Icon name="book" size={22} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-foreground">Business document</div>
                <div className="mt-0.5 text-[12.5px] text-muted-foreground">
                  Registration / proof of business
                </div>
              </div>
              <button
                className="glass-btn"
                onClick={() => openBlob(`/api/admin/tenants/${tenantId}/compliance/business-doc`)}
              >
                <Icon name="eye" size={15} /> View
              </button>
            </div>
          )}

          {!hasDocs && (
            <div className="glass-panel p-5 text-sm text-muted-foreground">
              No documents uploaded yet.
            </div>
          )}
        </div>

        <div className="glass-panel animate-rise p-5 lg:sticky lg:top-4">
          <h3 className="font-display text-lg font-semibold text-foreground">Decision</h3>
          <label className="label mt-4 block">Reviewer notes (shown to the owner)</label>
          <textarea
            className="glass-input mt-1.5"
            rows={4}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={c.verificationNote ?? 'Add a note for the audit trail…'}
          />

          {error && <p className="field-error mt-3">{error}</p>}

          <button
            disabled={saving}
            onClick={() => setStatus('VERIFIED')}
            className="btn-primary mt-4 w-full justify-center"
          >
            <Icon name="check" size={16} /> Approve &amp; verify
          </button>
          <button
            disabled={saving}
            onClick={() => setStatus('REJECTED')}
            className="glass-btn mt-2.5 w-full justify-center border-destructive/40 bg-destructive/5 text-destructive"
          >
            <Icon name="close" size={16} /> Reject submission
          </button>

          <div className="mt-3.5 flex items-center gap-1.5 text-[11.5px] text-muted-foreground">
            <Icon name="audit" size={13} /> Decisions are recorded in the audit log.
          </div>
        </div>
      </div>
    </div>
  );
}
