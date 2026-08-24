import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import type { ComplianceSummary } from '../lib/types';

function errorMessage(e: unknown, fallback: string): string {
  return (e as { response?: { data?: { message?: string } } }).response?.data?.message ?? fallback;
}

async function openBlob(url: string) {
  const res = await api.get(url, { responseType: 'blob' });
  window.open(URL.createObjectURL(res.data as Blob), '_blank');
}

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
    return <p className="field-error">Couldn't load this library's verification — try refreshing.</p>;
  }
  if (!compliance.data) return null;
  const c = compliance.data;

  return (
    <div>
      <h1 className="page-title">{c.name}</h1>
      <p className="page-subtitle mb-5">
        {c.slug} · verification review · currently <strong>{c.verificationStatus}</strong>
      </p>

      <div className="glass-panel animate-rise max-w-lg space-y-5 p-6">
        <div>
          <p className="label mb-1">ID proof number</p>
          <p className="text-sm text-slate-700 dark:text-slate-200">
            {revealed ?? c.idProofNumberMasked ?? 'Not submitted'}
          </p>
          {c.idProofNumberMasked && !revealed && (
            <button onClick={reveal} className="glass-btn mt-2 text-xs">
              Reveal full number
            </button>
          )}
        </div>

        <div>
          <p className="label mb-2">Documents</p>
          <div className="flex flex-wrap gap-2">
            {c.hasIdProofFile && (
              <button
                className="glass-btn"
                onClick={() => openBlob(`/api/admin/tenants/${tenantId}/compliance/id-proof-file`)}
              >
                View ID scan
              </button>
            )}
            {c.hasBusinessDoc && (
              <button
                className="glass-btn"
                onClick={() => openBlob(`/api/admin/tenants/${tenantId}/compliance/business-doc`)}
              >
                View business doc
              </button>
            )}
            {!c.hasIdProofFile && !c.hasBusinessDoc && (
              <p className="text-sm text-slate-400 dark:text-slate-500">No documents uploaded yet.</p>
            )}
          </div>
        </div>

        <div>
          <label className="label">Note (shown to the owner)</label>
          <textarea
            className="glass-input"
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={c.verificationNote ?? 'Optional'}
          />
        </div>

        {error && <p className="field-error">{error}</p>}

        <div className="flex gap-2">
          <button disabled={saving} onClick={() => setStatus('VERIFIED')} className="btn-primary">
            Approve
          </button>
          <button
            disabled={saving}
            onClick={() => setStatus('REJECTED')}
            className="glass-btn text-rose-600 dark:text-rose-400"
          >
            Reject
          </button>
        </div>
      </div>
    </div>
  );
}
