import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import type { FieldValues } from 'react-hook-form';
import { Link, useParams } from 'react-router-dom';
import { api } from '../lib/api';
import type {
  AllocationPeriod,
  ApiErrorBody,
  FieldDefinition,
  MemberAccount,
  MemberDetail,
  Payment,
  Subscription,
} from '../lib/types';
import { SUBSCRIPTION_STATUS_LABEL } from '../lib/types';
import AuthImage from '../components/AuthImage';
import PhotoCapture from '../components/PhotoCapture';
import DynamicField from '../components/DynamicField';
import Modal from '../components/Modal';
import Avatar from '../components/Avatar';
import Icon, { type IconName } from '../components/Icon';

/** Friendly "Room-Seat" label (e.g. "Hall A-12") for a subscription, or null if unresolved. */
function seatLabel(s: Subscription): string | null {
  if (s.roomName && s.seatNumber) return `${s.roomName}-${s.seatNumber}`;
  return s.seatNumber ?? null;
}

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
    queryFn: async () => (await api.get<Subscription[]>(`/api/subscriptions?memberId=${id}`)).data,
  });

  const subAction = useMutation({
    mutationFn: async ({ subId, action }: { subId: string; action: string }) =>
      api.post(`/api/subscriptions/${subId}/${action}`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['subscriptions', id] });
      queryClient.invalidateQueries({ queryKey: ['account', id] });
      queryClient.invalidateQueries({ queryKey: ['seat-history', id] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['dues'] });
    },
  });

  const paymentsQuery = useQuery({
    queryKey: ['payments', id],
    queryFn: async () => (await api.get<Payment[]>(`/api/payments?memberId=${id}`)).data,
  });

  // The member's money position drives the default amounts for both actions.
  const accountQuery = useQuery({
    queryKey: ['account', id],
    queryFn: async () => (await api.get<MemberAccount>(`/api/members/${id}/account`)).data,
  });
  const seatHistoryQuery = useQuery({
    queryKey: ['seat-history', id],
    queryFn: async () => (await api.get<AllocationPeriod[]>(`/api/members/${id}/seat-history`)).data,
  });
  const account = accountQuery.data;

  const [payAmount, setPayAmount] = useState('');
  const [payMode, setPayMode] = useState('CASH');
  const [txnKind, setTxnKind] = useState<'PAYMENT' | 'REFUND'>('PAYMENT');
  // Pre-fill with whatever is actually collectable/refundable; the operator can still edit.
  const suggested = txnKind === 'PAYMENT' ? (account?.outstanding ?? 0) : (account?.refundable ?? 0);
  const amountToUse = payAmount === '' ? suggested : Number(payAmount);

  const recordPayment = useMutation({
    mutationFn: async () => {
      const subs = subsQuery.data ?? [];
      // Attach to the subscription the money actually relates to: the live one when
      // collecting, otherwise the most recent one that is owed a refund.
      const target =
        txnKind === 'PAYMENT'
          ? subs.find((s) => s.status === 'ACTIVE' || s.status === 'PAUSED')
          : (account?.subscriptions ?? []).filter((a) => a.refundable > 0).slice(-1)[0];
      const subscriptionId =
        target && 'subscriptionId' in target ? target.subscriptionId : (target as Subscription | undefined)?.id;
      return api.post('/api/payments', {
        memberId: id,
        subscriptionId,
        amount: amountToUse,
        mode: payMode,
        type: txnKind,
        note: txnKind === 'REFUND' ? 'Refund' : undefined,
      });
    },
    onSuccess: () => {
      setPayAmount('');
      queryClient.invalidateQueries({ queryKey: ['payments', id] });
      queryClient.invalidateQueries({ queryKey: ['account', id] });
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
  const activeSeat = (() => {
    const a = (subsQuery.data ?? []).find((s) => s.status === 'ACTIVE');
    return a ? seatLabel(a) : null;
  })();
  if (memberQuery.isLoading) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (!member) return <p className="text-sm text-destructive">Member not found.</p>;

  return (
    <div>
      <Link to="/members" className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-muted-foreground transition hover:text-foreground">
        <Icon name="chevronLeft" size={15} /> Members
      </Link>

      {/* Identity header */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Avatar
            name={member.fullName}
            size={60}
            photoUrl={member.photoKey ? `/api/members/${member.id}/photo` : null}
          />
          <div>
            <h1 className="font-display text-[26px] font-semibold tracking-tight text-foreground">{member.fullName}</h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px] text-muted-foreground">
              <span className="tabular-nums">{member.membershipId}</span>
              {member.primaryMobile && (
                <span className="tabular-nums">{member.primaryMobile}</span>
              )}
              {activeSeat && (
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-primary/10 px-2.5 py-1 text-[12px] font-semibold tabular-nums text-primary">
                  <Icon name="allocate" size={13} /> Seat {activeSeat}
                </span>
              )}
            </div>
          </div>
        </div>
        {!member.erased && (
          <button onClick={() => setEditing(true)} className="glass-btn">
            <Icon name="edit" size={15} /> Edit
          </button>
        )}
      </div>

      {/* Top row — photo · digital id · kyc */}
      <div className="stagger grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="glass-panel p-5">
          <CardTitle icon="gallery">Photo</CardTitle>
          {member.photoKey ? (
            <AuthImage
              url={`/api/members/${id}/photo`}
              alt="member"
              refreshKey={photoVersion}
              className="mb-3 aspect-square w-full rounded-xl border border-border object-cover"
            />
          ) : (
            <div className="mb-3 flex aspect-square w-full items-center justify-center rounded-xl bg-muted text-xs text-muted-foreground">
              no photo
            </div>
          )}
          <PhotoCapture onCapture={(b) => uploadPhoto.mutate(b)} busy={uploadPhoto.isPending} />
        </div>

        <div className="glass-panel p-5">
          <CardTitle icon="plans">Digital ID</CardTitle>
          <div className="mb-3 flex justify-center">
            <AuthImage
              url={`/api/members/${id}/qr.png`}
              alt="qr"
              className="h-32 w-32 rounded-xl border border-border bg-white p-2"
            />
          </div>
          <button onClick={downloadIdCard} className="btn-primary w-full">
            <Icon name="check" size={15} /> Download ID card (PDF)
          </button>
        </div>

        <div className="glass-panel p-5">
          <CardTitle icon="audit">KYC</CardTitle>
          <dl className="space-y-2 text-sm">
            <Row label="ID proof" value={revealedId ?? member.idProofNumberMasked ?? '—'} />
            <Row
              label="ID scan"
              value={member.idProofFileKey ? 'On file' : member.idProofVerifiedPendingUpload ? 'Pending upload' : '—'}
            />
          </dl>
          {member.idProofNumberMasked && !revealedId && (
            <button onClick={revealId} className="ink-link mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
              <Icon name="eye" size={14} /> Reveal (audited)
            </button>
          )}
          <label className="glass-btn mt-4 w-full cursor-pointer">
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
          <p className="mt-2.5 flex items-center gap-1.5 text-[11.5px] text-muted-foreground">
            <Icon name="audit" size={13} /> Every reveal is logged to the audit trail.
          </p>
        </div>
      </div>

      {/* Main — subscriptions + payments (left) · privacy (right) */}
      <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-[1.4fr_1fr]">
        <div className="flex flex-col gap-4">
          <div className="glass-panel p-5">
            <CardTitle icon="plans">Subscriptions</CardTitle>
            <div className="space-y-2.5">
              {(subsQuery.data ?? []).map((s) => {
                const tone =
                  s.status === 'ACTIVE' ? 'bg-success/15 text-success'
                  : s.status === 'PAUSED' ? 'bg-warning/15 text-warning'
                  : 'bg-muted text-muted-foreground';
                return (
                  <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background px-4 py-3">
                    <div className="text-sm">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-foreground">{s.planName}</span>
                        {seatLabel(s) && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-muted-foreground">
                            <Icon name="allocate" size={11} /> {seatLabel(s)}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-xs tabular-nums text-muted-foreground">
                        {s.startDate} → {s.endDate} · ₹{s.price}
                        {s.refundAmount != null ? ` · refund ₹${s.refundAmount}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${tone}`}>
                        {SUBSCRIPTION_STATUS_LABEL[s.status] ?? s.status}
                      </span>
                      {(s.status === 'ACTIVE' || s.status === 'PAUSED') && (
                        <div className="flex gap-1.5">
                          {s.status === 'ACTIVE' && (
                            <button onClick={() => subAction.mutate({ subId: s.id, action: 'pause' })} className="glass-btn py-1 text-xs">
                              Pause
                            </button>
                          )}
                          {s.status === 'PAUSED' && (
                            <button onClick={() => subAction.mutate({ subId: s.id, action: 'resume' })} className="glass-btn py-1 text-xs">
                              Resume
                            </button>
                          )}
                          <button onClick={() => subAction.mutate({ subId: s.id, action: 'cancel' })} className="glass-btn py-1 text-xs text-destructive">
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
              {(subsQuery.data ?? []).length === 0 && <p className="text-sm text-muted-foreground">No subscriptions yet.</p>}
            </div>
          </div>

          <div className="glass-panel p-5">
            <CardTitle icon="dues">Payments</CardTitle>

            {/* Money position — also the source of the default amounts below. */}
            <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Money label="Collected" value={account?.totalPaid} />
              <Money label="Refunded" value={account?.totalRefunded} />
              <Money label="To collect" value={account?.outstanding} tone="destructive" />
              <Money label="To refund" value={account?.refundable} tone="ochre" />
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                recordPayment.mutate();
              }}
              className="mb-4 space-y-3 rounded-xl border border-dashed border-border p-3"
            >
              <div className="flex rounded-[10px] border border-border bg-card p-0.5">
                {(['PAYMENT', 'REFUND'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      setTxnKind(k);
                      setPayAmount('');
                    }}
                    className={`flex-1 rounded-lg px-3 py-1.5 text-[12.5px] font-semibold transition ${
                      txnKind === k ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent'
                    }`}
                  >
                    {k === 'PAYMENT' ? 'Collect' : 'Refund'}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-end gap-3">
                <div className="min-w-[120px] flex-1">
                  <label className="label">Amount (₹)</label>
                  <input
                    type="number"
                    min={1}
                    step="0.01"
                    className="glass-input"
                    value={payAmount}
                    placeholder={suggested > 0 ? String(suggested) : '0'}
                    onChange={(e) => setPayAmount(e.target.value)}
                  />
                </div>
                <div className="min-w-[110px] flex-1">
                  <label className="label">Mode</label>
                  <select className="glass-input" value={payMode} onChange={(e) => setPayMode(e.target.value)}>
                    <option value="CASH">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="CARD">Card</option>
                    <option value="BANK_TRANSFER">Bank transfer</option>
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={recordPayment.isPending || amountToUse <= 0}
                  className="btn-primary"
                >
                  <Icon name="plus" size={15} />
                  {txnKind === 'PAYMENT' ? 'Collect' : 'Refund'} ₹{amountToUse > 0 ? amountToUse : 0}
                </button>
              </div>
              <p className="text-xs text-muted-foreground">
                {suggested > 0
                  ? `Defaults to the full ${txnKind === 'PAYMENT' ? 'outstanding' : 'refundable'} amount — edit if the member ${
                      txnKind === 'PAYMENT' ? 'pays part of it' : 'takes back less'
                    }.`
                  : txnKind === 'PAYMENT'
                    ? 'Nothing outstanding — this member is fully paid up.'
                    : 'Nothing to refund right now.'}
              </p>
            </form>
            <div>
              {(paymentsQuery.data ?? []).map((p) => (
                <div key={p.id} className="flex items-center justify-between border-t border-border py-2.5 text-sm first:border-t-0">
                  <div className="flex items-center gap-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-primary">
                      <Icon name="dues" size={15} />
                    </span>
                    <div>
                      <div className="font-medium tabular-nums text-foreground">₹{p.amount}</div>
                      <div className="text-xs tabular-nums text-muted-foreground">
                        {p.mode} · {p.recordedFor} · #{p.receiptNumber}
                        {p.backdated ? ' · backdated' : ''}
                      </div>
                    </div>
                  </div>
                  <button onClick={() => openReceipt(p.id)} className="glass-btn py-1 text-xs">
                    Receipt
                  </button>
                </div>
              ))}
              {(paymentsQuery.data ?? []).length === 0 && <p className="text-sm text-muted-foreground">No payments recorded.</p>}
            </div>
          </div>
        </div>

        {/* Where this member has sat, newest first. A transfer shows up as two rows. */}
        <div className="glass-panel mt-4 p-5">
          <CardTitle icon="allocate">Seat history</CardTitle>
          {seatHistoryQuery.isLoading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : (seatHistoryQuery.data ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">This member has never been allocated a seat.</p>
          ) : (
            <ol className="relative space-y-0">
              {(seatHistoryQuery.data ?? []).map((p, i, arr) => (
                <li key={p.allocationId} className="relative flex gap-3 pb-4 last:pb-0">
                  <div className="flex flex-col items-center">
                    <span
                      className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${
                        p.current ? 'bg-primary ring-4 ring-primary/15' : 'bg-border'
                      }`}
                    />
                    {i < arr.length - 1 && <span className="w-px flex-1 bg-border" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="text-[13.5px] font-semibold tabular-nums text-foreground">
                        {p.roomName ?? 'Room'}-{p.seatNumber ?? '?'}
                      </span>
                      <span className="text-xs text-muted-foreground">{p.shiftName}</span>
                      {p.current && (
                        <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10.5px] font-semibold text-primary">
                          Current
                        </span>
                      )}
                    </div>
                    <p className="text-xs tabular-nums text-muted-foreground">
                      {fmtDay(p.allocatedAt)} → {p.releasedAt ? fmtDay(p.releasedAt) : 'now'}
                      {' · '}
                      {spanDays(p.allocatedAt, p.releasedAt)} days
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>

        {/* Privacy */}
        <div className="glass-panel h-fit p-5">
          <CardTitle icon="audit">Privacy &amp; data</CardTitle>
          <p className="mb-4 text-[13px] leading-relaxed text-muted-foreground">
            Data-subject rights under DPDP: hand over a full export, or erase personal data (financial records are kept,
            de-identified). Erasure is permanent and audited.
          </p>
          <button onClick={downloadExport} className="glass-btn mb-2.5 w-full">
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
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-destructive/40 bg-destructive/10 py-2.5 text-sm font-semibold text-destructive transition hover:bg-destructive/15"
            >
              {erase.isPending ? 'Erasing…' : 'Erase personal data'}
            </button>
          ) : (
            <span className="block rounded-lg bg-muted px-3 py-2 text-center text-xs text-muted-foreground">
              Personal data erased
            </span>
          )}
          {eraseError && <p className="mt-2 text-xs text-destructive">{eraseError}</p>}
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

const fmtDay = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

/** Whole days between two instants (open-ended stints run to now). */
function spanDays(from: string, to: string | null): number {
  const end = to ? new Date(to).getTime() : Date.now();
  return Math.max(0, Math.round((end - new Date(from).getTime()) / 86_400_000));
}

/** Compact money figure used in the account strip. */
function Money({ label, value, tone }: { label: string; value?: number; tone?: 'destructive' | 'ochre' }) {
  const colour = !value ? 'text-muted-foreground' : tone === 'destructive' ? 'text-destructive' : tone === 'ochre' ? 'text-ochre' : 'text-foreground';
  return (
    <div className="rounded-xl border border-border bg-card px-3 py-2">
      <p className="text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className={`mt-0.5 text-[15px] font-semibold tabular-nums ${colour}`}>
        {value == null ? '…' : `₹${Math.round(value).toLocaleString('en-IN')}`}
      </p>
    </div>
  );
}

function CardTitle({ icon, children }: { icon: IconName; children: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-center gap-2 text-[13px] font-semibold uppercase tracking-wide text-muted-foreground">
      <Icon name={icon} size={16} /> {children}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium tabular-nums text-foreground">{value}</dd>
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
        <p className="text-sm text-muted-foreground">Loading fields…</p>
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
