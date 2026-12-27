import { useState } from 'react';
import { Link } from 'react-router-dom';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/button';
import { supportKey } from '@/integrations/supabase/client';
import { announcementActions, receiptKey, useAnnouncements, type Announcement } from '@/hooks/useAnnouncements';
import { AnnouncementBody } from '@/components/announcements/AnnouncementDialog';

export default function ResellerUpdates() {
  const query = useAnnouncements();
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState('');
  const read = new Set(query.data?.receipts.map(r => `${r.announcement_id}:${r.revision}`));
  const messages = query.data?.announcements.filter(a => a.status === 'published') || [];
  async function acknowledge(a: Announcement) {
    setSaving(a.id); setError('');
    try { await query.acknowledge(a); } catch (e) { setError((e as Error).message); } finally { setSaving(null); }
  }
  return <DashboardLayout><div className="max-w-3xl mx-auto space-y-6">
    <div className="flex items-start justify-between gap-4"><div><h1 className="text-2xl font-bold">Updates</h1><p className="text-muted-foreground mt-1">Platform changes and announcements, all in one place.</p></div><Button variant="outline" disabled={query.isFetching} onClick={() => void query.refetch()}>Refresh</Button></div>
    {query.isPending && <p role="status">Loading updates…</p>}
    {query.isError && <p role="alert" className="text-red-700">Updates could not be loaded. Use Refresh to try again.</p>}
    {error && <p role="alert" className="text-red-700">{error}</p>}
    {!query.isPending && !query.isError && !messages.length && <div className="rounded-lg border bg-white p-6"><h2 className="font-semibold">You’re up to date</h2><p className="text-sm text-muted-foreground mt-2">New platform announcements will appear here.</p></div>}
    {messages.map(a => <article key={receiptKey(a)} className="rounded-lg border bg-white p-5 sm:p-6 space-y-4">
      <div><div className="flex flex-wrap items-center gap-3"><h2 className="text-xl font-semibold break-words">{a.title}</h2><span className="text-sm text-slate-600">{read.has(receiptKey(a)) ? 'Acknowledged' : 'Unread'}</span></div><p className="text-sm text-slate-500 mt-1">{a.published_at && new Date(a.published_at).toLocaleDateString()}</p></div>
      <AnnouncementBody body={a.body} />
      <div className="flex flex-wrap gap-2">{a.action_label && announcementActions.some(x => x.path && x.path === a.action_path) && <Button asChild variant="outline"><Link to={a.action_path}>{a.action_label}</Link></Button>}
        {!read.has(receiptKey(a)) && !supportKey && <Button disabled={!!saving} onClick={() => void acknowledge(a)}>{saving === a.id ? 'Saving…' : 'Mark as read'}</Button>}</div>
    </article>)}
  </div></DashboardLayout>;
}
