import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import type { DeadLetter, InboxMessage, Page, ResolvedTemplate } from '../lib/types';

export default function NotificationsPage() {
  const queryClient = useQueryClient();

  const inbox = useQuery({
    queryKey: ['notif', 'inbox'],
    queryFn: async () => (await api.get<Page<InboxMessage>>('/api/notifications/inbox')).data,
    refetchInterval: 15_000,
  });
  const inboxMessages = inbox.data?.content ?? [];
  const templates = useQuery({
    queryKey: ['notif', 'templates'],
    queryFn: async () => (await api.get<ResolvedTemplate[]>('/api/notifications/templates')).data,
  });
  const deadLetters = useQuery({
    queryKey: ['notif', 'dlq'],
    queryFn: async () => (await api.get<DeadLetter[]>('/api/notifications/dead-letters')).data,
  });

  return (
    <div className="flex flex-col lg:h-[calc(100vh-8rem)]">
      <div className="animate-rise mb-6 shrink-0">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ochre">System</p>
        <h1 className="page-title mt-1.5">Notifications</h1>
        <p className="page-subtitle">
          In-app inbox, editable templates, and delivery failures. Sent on registration, payment, and expiry.
        </p>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto pr-1">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Inbox */}
        <div>
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="font-display text-lg font-semibold text-foreground">Inbox</h2>
            <span className="text-sm tabular-nums text-muted-foreground">{inbox.data?.totalElements ?? 0}</span>
          </div>
          <div className="glass-panel paper-grain animate-rise divide-y divide-border overflow-hidden">
            {inboxMessages.map((m) => (
              <div key={m.id} className="px-5 py-3.5">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-medium text-foreground">{m.title}</span>
                  <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                    {m.eventType.replace('.v1', '')}
                  </span>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{m.body}</p>
                {m.recipientContact && (
                  <p className="mt-1 text-xs text-muted-foreground/80">→ {m.recipientContact}</p>
                )}
              </div>
            ))}
            {inbox.isError && (
              <p className="px-5 py-4 text-sm text-destructive">Couldn't load the inbox — try refreshing.</p>
            )}
            {!inbox.isError && inboxMessages.length === 0 && !inbox.isLoading && (
              <p className="px-5 py-4 text-sm text-muted-foreground">No notifications yet.</p>
            )}
          </div>

          {deadLetters.data && deadLetters.data.length > 0 && (
            <div className="glass-panel mt-4 border border-destructive/25 bg-destructive/[0.04] p-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-destructive">
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-destructive" />
                Delivery failures ({deadLetters.data.length})
              </p>
              {deadLetters.data.map((d) => (
                <p key={d.id} className="mt-1.5 text-xs text-destructive/90">
                  {d.topic}: {d.error ?? 'failed'}
                </p>
              ))}
            </div>
          )}
        </div>

        {/* Templates */}
        <div>
          <h2 className="mb-3 font-display text-lg font-semibold text-foreground">Templates</h2>
          <div className="stagger space-y-4">
            {(templates.data ?? []).map((t) => (
              <TemplateEditor
                key={t.eventType}
                template={t}
                onSaved={() => queryClient.invalidateQueries({ queryKey: ['notif', 'templates'] })}
              />
            ))}
          </div>
        </div>
      </div>
      </div>
    </div>
  );
}

const VARIABLE_TOKENS = ['{{name}}', '{{amount}}', '{{plan}}'];

function TemplateEditor({ template, onSaved }: { template: ResolvedTemplate; onSaved: () => void }) {
  const [title, setTitle] = useState(template.title);
  const [body, setBody] = useState(template.body);

  useEffect(() => {
    setTitle(template.title);
    setBody(template.body);
  }, [template.title, template.body]);

  const save = useMutation({
    mutationFn: async () =>
      api.put(`/api/notifications/templates/${template.eventType}`, { title, body }),
    onSuccess: onSaved,
  });

  const dirty = title !== template.title || body !== template.body;

  return (
    <div className="glass-panel paper-grain p-5">
      <div className="mb-2.5 flex items-center justify-between">
        <span className="rounded-md bg-accent px-2 py-0.5 text-xs font-medium text-primary">
          {template.eventType.replace('.v1', '')}
        </span>
        {template.customised && (
          <span className="rounded-full bg-ochre/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ochre">
            custom
          </span>
        )}
      </div>
      <label className="label">Subject / heading</label>
      <input className="glass-input mb-3" value={title} onChange={(e) => setTitle(e.target.value)} />
      <label className="label">Message body</label>
      <textarea
        className="glass-input"
        rows={3}
        value={body}
        onChange={(e) => setBody(e.target.value)}
      />
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] text-muted-foreground">Variables:</span>
        {VARIABLE_TOKENS.map((token) => (
          <span
            key={token}
            className="rounded-full border border-border bg-muted/50 px-2 py-0.5 font-mono text-[11px] text-primary"
          >
            {token}
          </span>
        ))}
      </div>
      <div className="mt-3 flex justify-end">
        <button
          onClick={() => save.mutate()}
          disabled={!dirty || save.isPending}
          className="btn-primary px-4 py-1.5 text-xs disabled:opacity-40"
        >
          {save.isPending ? 'Saving…' : 'Save template'}
        </button>
      </div>
    </div>
  );
}
