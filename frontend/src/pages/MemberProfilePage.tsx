import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import type { FieldValues } from 'react-hook-form';
import { useParams } from 'react-router-dom';
import { api } from '../lib/api';
import type { ApiErrorBody, FieldDefinition, MemberDetail, Payment, Subscription } from '../lib/types';
import { SUBSCRIPTION_STATUS_LABEL } from '../lib/types';
import AuthImage from '../components/AuthImage';
import PhotoCapture from '../components/PhotoCapture';
import DynamicField from '../components/DynamicField';
import Modal from '../components/Modal';
import Icon from '../components/Icon';

export default function MemberProfilePage() {
  const { id = '' } = useParams();
  const queryClient = useQueryClient();
  const [photoVersion, setPhotoVersion] = useState(0);
  const [editing, setEditing] = useState(false);

  const memberQuery = useQuery({
    queryKey: ['members', id],
    queryFn: async () => (await api.get<MemberDetail>(`/api/members/${id}`)).data,
  });

  const uploadPhoto = useMutation({
    mutationFn: async (blob: Blob) => {
      const form = new FormData();
      form.append('file', blob, 'photo.jpg');
      return api.post(`/api/members/${id}/photo`, form);
    },
    onSuccess: () => {
      setPhotoVersion((v) => v + 1);
      queryClient.invalidateQueries({ queryKey: ['members', id] });
    },
  });

  const uploadIdProof = useMutation({
    mutationFn: async (file: File) => {
      const form = new FormData();
      form.append('file', file);
      return api.post(`/api/members/${id}/id-proof`, form);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['members', id] }),
  });

  const subsQuery = useQuery({
    queryKey: ['subscriptions', id],
    queryFn: async () =>
      (await api.get<Subscription[]>(`/api/subscriptions?memberId=${id}`)).data,
  });

  const subAction = useMutation({
    mutationFn: async ({ subId, action }: { subId: string; action: string }) =>
      api.post(`/api/subscriptions/${subId}/${action}`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['subscriptions', id] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['dues'] });
    },
  });

  const paymentsQuery = useQuery({
    queryKey: ['payments', id],
    queryFn: async () => (await api.get<Payment[]>(`/api/payments?memberId=${id}`)).data,
  });

  const [payAmount, setPayAmount] = useState('');
  const [payMode, setPayMode] = useState('CASH');
  const recordPayment = useMutation({
    mutationFn: async () => {
      const activeSub = (subsQuery.data ?? []).find((s) => s.status === 'ACTIVE');
      return api.post('/api/payments', {
        memberId: id,
        subscriptionId: activeSub?.id,
        amount: Number(payAmount),
        mode: payMode,
      });
    },
    onSuccess: () => {
      setPayAmount('');
      queryClient.invalidateQueries({ queryKey: ['payments', id] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['dues'] });
    },
  });

  const openReceipt = async (paymentId: string) => {
    const res = await api.get(`/api/payments/${paymentId}/receipt.pdf`, { responseType: 'blob' });
    window.open(URL.createObjectURL(res.data as Blob), '_blank');
  };

  const downloadIdCard = async () => {
    const res = await api.get(`/api/members/${id}/id-card.pdf`, { responseType: 'blob' });
    const url = URL.createObjectURL(res.data as Blob);
    window.open(url, '_blank');
  };

  // --- privacy (M10): audited reveal, data export, erasure ---
  const [revealedId, setRevealedId] = useState<string | null>(null);
  const revealId = async () => {
    try {
      const res = await api.get<{ idProofNumber: string }>(`/api/members/${id}/id-proof-number`);
      setRevealedId(res.data.idProofNumber);
      setTimeout(() => setRevealedId(null), 15_000); // auto-hide
    } catch {
      setRevealedId('not on record');
      setTimeout(() => setRevealedId(null), 4_000);
    }
  };

  const downloadExport = async () => {
    const res = await api.get(`/api/members/${id}/export`);
    const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${memberQuery.data?.membershipId ?? 'member'}-export.json`;
    a.click();
  };

  const [eraseError, setEraseError] = useState<string | null>(null);
  const erase = useMutation({
    mutationFn: async () => api.post(`/api/members/${id}/erase`, {}),
    onSuccess: () => {
      setEraseError(null);
      queryClient.invalidateQueries({ queryKey: ['members', id] });
    },
    onError: (e) => {
      const msg =
        (e as { response?: { data?: { message?: string } } }).response?.data?.message ?? 'Erasure failed';
      setEraseError(msg);
    },
  });

  const member = memberQuery.data;
  if (memberQuery.isLoading) return <p className="text-sm text-slate-500 dark:text-slate-400">Loading…</p>;
  if (!member) return <p className="text-sm text-rose-600 dark:text-rose-400">Member not found.</p>;

  return (
    <div>
      <div className="mb-6 flex items-start justify-between gap-3">
        <div>
          <h1 className="page-title">{member.fullName}</h1>
          <p className="page-subtitle">
            {member.membershipId} · {member.primaryMobile ?? '—'}
          </p>
        </div>
        {!member.erased && (
          <button onClick={() => setEditing(true)} className="glass-btn">
            <Icon name="edit" size={15} /> Edit
          </button>
        )}
      </div>

      <div className="stagger grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Photo */}
        <div className="glass-panel p-5">
          <p className="section-title mb-3">Photo</p>
          {member.photoKey ? (
            <AuthImage
              url={`/api/members/${id}/photo`}
              alt="member"
              refreshKey={photoVersion}
              className="mb-3 h-40 w-40 rounded-xl border border-white/50 object-cover dark:border-white/10"
            />
          ) : (
            <div className="mb-3 flex h-40 w-40 items-center justify-center rounded-xl bg-white/40 text-xs text-slate-400 dark:bg-white/5 dark:text-slate-500">
              no photo
            </div>
          )}
          <PhotoCapture onCapture={(b) => uploadPhoto.mutate(b)} busy={uploadPhoto.isPending} />
        </div>

        {/* QR + ID card */}
        <div className="glass-panel p-5">
          <p className="section-title mb-3">Digital ID</p>
          <AuthImage
            url={`/api/members/${id}/qr.png`}
            alt="qr"
            className="mb-3 h-40 w-40 rounded-xl border border-white/50 bg-white p-2 dark:border-white/10"
          />
          <button onClick={downloadIdCard} className="btn-primary">
            Download ID card (PDF)
          </button>
        </div>

        {/* KYC */}
        <div className="glass-panel p-5">
          <p className="section-title mb-3">KYC</p>
          <dl className="space-y-2 text-sm">
            <Row label="ID proof" value={revealedId ?? member.idProofNumberMasked ?? '—'} />
            <Row
              label="ID scan"
              value={
                member.idProofFileKey ? 'On file' : member.idProofVerifiedPendingUpload ? 'Pending upload' : '—'
              }
            />
          </dl>
          {member.idProofNumberMasked && !revealedId && (
            <button onClick={revealId} className="mt-2 block text-xs text-indigo-600 hover:underline dark:text-indigo-400">
              Reveal full number (audited)
            </button>
          )}
          <label className="glass-btn mt-4 inline-block cursor-pointer">
            {uploadIdProof.isPending ? 'Uploading…' : 'Upload ID scan'}
            <input
              type="file"
              accept="image/*,application/pdf"
              className="hidden"
              disabled={uploadIdProof.isPending}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) uploadIdProof.mutate(f);
                e.target.value = '';
              }}
            />
          </label>
        </div>
      </div>

      {/* Subscriptions */}
      <div className="glass-panel animate-rise mt-5 p-5">
        <p className="section-title mb-3">Subscriptions</p>
        <div className="space-y-2">
          {(subsQuery.data ?? []).map((s) => (
            <div key={s.id} className="glass-tile flex items-center justify-between px-4 py-3">
              <div className="text-sm">
                <span className="font-medium text-slate-800 dark:text-slate-100">{s.planName}</span>
                <span className="ml-2 text-xs text-slate-500 dark:text-slate-400">
                  {s.startDate} → {s.endDate} · ₹{s.price}
                </span>
                <span
                  className={`ml-2 rounded-md px-1.5 py-0.5 text-[11px] ${
                    s.status === 'ACTIVE'
                      ? 'bg-emerald-100/70 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                      : s.status === 'PAUSED'
                        ? 'bg-amber-100/70 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
                        : 'bg-slate-200/60 text-slate-500 dark:bg-white/10 dark:text-slate-300'
                  }`}
                >
                  {SUBSCRIPTION_STATUS_LABEL[s.status] ?? s.status}
                  {s.refundAmount != null ? ` · refund ₹${s.refundAmount}` : ''}
                </span>
              </div>
              {(s.status === 'ACTIVE' || s.status === 'PAUSED') && (
                <div className="flex gap-2">
                  {s.status === 'ACTIVE' && (
                    <button
                      onClick={() => subAction.mutate({ subId: s.id, action: 'pause' })}
                      className="glass-btn py-1 text-xs"
                    >
                      Pause
                    </button>
                  )}
                  {s.status === 'PAUSED' && (
                    <button
                      onClick={() => subAction.mutate({ subId: s.id, action: 'resume' })}
                      className="glass-btn py-1 text-xs"
                    >
                      Resume
                    </button>
                  )}
                  <button
                    onClick={() => subAction.mutate({ subId: s.id, action: 'cancel' })}
                    className="glass-btn py-1 text-xs text-rose-600 dark:text-rose-400"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          ))}
          {(subsQuery.data ?? []).length === 0 && (
            <p className="text-sm text-slate-400 dark:text-slate-500">No subscriptions yet.</p>
          )}
        </div>
      </div>

      {/* Payments */}
      <div className="glass-panel animate-rise mt-5 p-5">
        <p className="section-title mb-3">Payments</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            recordPayment.mutate();
          }}
          className="mb-4 flex flex-wrap items-end gap-3"
        >
          <div>
            <label className="label">Amount (₹)</label>
            <input
              type="number"
              min={1}
              className="glass-input w-32"
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="label">Mode</label>
            <select className="glass-input" value={payMode} onChange={(e) => setPayMode(e.target.value)}>
              <option value="CASH">Cash</option>
              <option value="UPI">UPI</option>
              <option value="CARD">Card</option>
              <option value="BANK_TRANSFER">Bank transfer</option>
            </select>
          </div>
          <button type="submit" disabled={recordPayment.isPending} className="btn-primary">
            Record payment
          </button>
        </form>
        <div className="space-y-2">
          {(paymentsQuery.data ?? []).map((p) => (
            <div key={p.id} className="glass-tile flex items-center justify-between px-4 py-2.5 text-sm">
              <div>
                <span className="font-medium text-slate-800 dark:text-slate-100">₹{p.amount}</span>
                <span className="ml-2 text-xs text-slate-400 dark:text-slate-500">
                  {p.mode} · {p.recordedFor} · #{p.receiptNumber}
                  {p.backdated ? ' · backdated' : ''}
                </span>
              </div>
              <button onClick={() => openReceipt(p.id)} className="glass-btn py-1 text-xs">
                Receipt
              </button>
            </div>
          ))}
          {(paymentsQuery.data ?? []).length === 0 && (
            <p className="text-sm text-slate-400 dark:text-slate-500">No payments recorded.</p>
          )}
        </div>
      </div>

      {/* Privacy (DPDP) */}
      <div className="glass-panel animate-rise mt-5 p-5">
        <p className="section-title mb-1">Privacy</p>
        <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">
          Data-subject rights: hand over a full export, or erase personal data (financial records are
          kept, de-identified). Erasure is permanent and audited.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <button onClick={downloadExport} className="glass-btn text-xs">
            Download data export (JSON)
          </button>
          {!member.erased ? (
            <button
              onClick={() => {
                if (window.confirm('Erase this member’s personal data? This cannot be undone.')) {
                  erase.mutate();
                }
              }}
              disabled={erase.isPending}
              className="glass-btn text-xs text-rose-600 dark:text-rose-400"
            >
              {erase.isPending ? 'Erasing…' : 'Erase personal data'}
            </button>
          ) : (
            <span className="rounded-md bg-slate-200/60 px-2 py-1 text-xs text-slate-500 dark:bg-white/10 dark:text-slate-300">
              Personal data erased
            </span>
          )}
          {eraseError && <span className="text-xs text-rose-600 dark:text-rose-400">{eraseError}</span>}
        </div>
      </div>

      {editing && (
        <MemberEditModal
          member={member}
          onClose={() => setEditing(false)}
          onSaved={() => {
            queryClient.invalidateQueries({ queryKey: ['members', id] });
            queryClient.invalidateQueries({ queryKey: ['members'] });
            setEditing(false);
          }}
        />
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-slate-500 dark:text-slate-400">{label}</dt>
      <dd className="font-medium text-slate-700 dark:text-slate-200">{value}</dd>
    </div>
  );
}

/** Config-driven member editor: renders the tenant's student fields, pre-filled
 *  from the member, and PATCHes changes (re-validated server-side). */
function MemberEditModal({
  member,
  onClose,
  onSaved,
}: {
  member: MemberDetail;
  onClose: () => void;
  onSaved: () => void;
}) {
  const fieldsQuery = useQuery({
    queryKey: ['fields', 'student'],
    queryFn: async () => (await api.get<FieldDefinition[]>('/api/config/fields/student')).data,
  });

  const defaults: FieldValues = {
    fullName: member.fullName,
    primaryMobile: member.primaryMobile ?? '',
    ...member.customFields,
  };

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FieldValues>({ values: defaults });
  const [serverError, setServerError] = useState<string | null>(null);

  const onSubmit = async (values: FieldValues) => {
    setServerError(null);
    try {
      await api.patch(`/api/members/${member.id}`, values);
      onSaved();
    } catch (e) {
      const body = (e as { response?: { data?: ApiErrorBody } }).response?.data;
      if (body?.fieldErrors) {
        Object.entries(body.fieldErrors).forEach(([key, messages]) =>
          setError(key, { message: messages.join(', ') }),
        );
      } else {
        setServerError(body?.message ?? 'Could not save changes');
      }
    }
  };

  // Editable fields exclude file uploads (photo / ID scan have their own controls).
  const visible = (fieldsQuery.data ?? []).filter((f) => f.visible && f.type !== 'FILE_UPLOAD');

  return (
    <Modal
      title={`Edit ${member.fullName}`}
      onClose={onClose}
      size="lg"
      footer={
        <>
          <button onClick={onClose} className="glass-btn">Cancel</button>
          <button form="member-edit" type="submit" disabled={isSubmitting} className="btn-primary">
            {isSubmitting ? 'Saving…' : 'Save changes'}
          </button>
        </>
      }
    >
      {fieldsQuery.isLoading ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">Loading fields…</p>
      ) : (
        <form
          id="member-edit"
          onSubmit={handleSubmit(onSubmit)}
          className="grid max-h-[60vh] grid-cols-1 gap-4 overflow-y-auto pr-1 sm:grid-cols-2"
        >
          {visible.map((f) => (
            <DynamicField key={f.key} field={f} register={register} error={errors[f.key]?.message as string | undefined} />
          ))}
          {serverError && (
            <div className="sm:col-span-2">
              <p className="field-error">{serverError}</p>
            </div>
          )}
        </form>
      )}
    </Modal>
  );
}
