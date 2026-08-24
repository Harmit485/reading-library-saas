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
    <div>
      <h1 className="page-title">Notifications</h1>
      <p className="page-subtitle mb-5">
        In-app inbox, editable templates, and delivery failures. Sent on registration, payment, and expiry.
      </p>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Inbox */}
        <div>
          <h2 className="mb-3 section-title">Inbox ({inbox.data?.totalElements ?? 0})</h2>
          <div className="glass-panel animate-rise divide-y divide-white/40 dark:divide-white/5 overflow-hidden">
            {inboxMessages.map((m) => (
              <div key={m.id} className="px-5 py-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-slate-800 dark:text-slate-100">{m.title}</span>
                  <span className="text-[11px] text-slate-400 dark:text-slate-500">{m.eventType.replace('.v1', '')}</span>
                </div>
                <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">{m.body}</p>
                {m.recipientContact && <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">→ {m.recipientContact}</p>}
              </div>
            ))}
            {inbox.isError && (
              <p className="px-5 py-4 text-sm text-rose-600 dark:text-rose-400">
                Couldn't load the inbox — try refreshing.
              </p>
            )}
            {!inbox.isError && inboxMessages.length === 0 && !inbox.isLoading && (
              <p className="px-5 py-4 text-sm text-slate-400 dark:text-slate-500">No notifications yet.</p>
            )}
          </div>

          {deadLetters.data && deadLetters.data.length > 0 && (
            <div className="glass-panel mt-4 border border-rose-200/50 dark:border-rose-500/20 p-4">
              <p className="text-sm font-medium text-rose-700 dark:text-rose-400">Delivery failures ({deadLetters.data.length})</p>
              {deadLetters.data.map((d) => (
                <p key={d.id} className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {d.topic}: {d.error ?? 'failed'}
                </p>
              ))}
            </div>
          )}
        </div>

        {/* Templates */}
        <div>
          <h2 className="mb-3 section-title">Templates</h2>
          <div className="stagger space-y-3">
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
  );
}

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
    <div className="glass-panel p-4">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{template.eventType.replace('.v1', '')}</span>
        {template.customised && (
          <span className="rounded-md border border-indigo-200/60 bg-indigo-50/70 px-1.5 py-0.5 text-[10px] text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/20">
            custom
          </span>
        )}
      </div>
      <input className="glass-input mb-2" value={title} onChange={(e) => setTitle(e.target.value)} />
      <textarea className="glass-input" rows={2} value={body} onChange={(e) => setBody(e.target.value)} />
      <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">Variables: {'{{name}}'} {'{{amount}}'} {'{{plan}}'} etc.</p>
      <button
        onClick={() => save.mutate()}
        disabled={!dirty || save.isPending}
        className="btn-primary mt-2 py-1 text-xs disabled:opacity-40"
      >
        {save.isPending ? 'Saving…' : 'Save'}
      </button>
    </div>
  );
}
