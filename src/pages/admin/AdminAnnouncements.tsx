import { useState } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { AnnouncementDialog } from '@/components/announcements/AnnouncementDialog';
import { announcementActions, announcementFields, announcementsDb, useAnnouncements, type Announcement } from '@/hooks/useAnnouncements';

type Draft = Pick<Announcement, 'title' | 'body' | 'action_label' | 'action_path'>;
const empty: Draft = { title: '', body: '', action_label: '', action_path: '' };

export default function AdminAnnouncements() {
  const query = useAnnouncements();
  const [selected, setSelected] = useState<Announcement | null>(null);
  const [draft, setDraft] = useState<Draft>(empty);
  const [preview, setPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const valid = !!draft.title.trim() && !!draft.body.trim() && (!draft.action_path || !!draft.action_label.trim());
  function edit(a: Announcement | null) {
    setSelected(a); setDraft(a ? { title: a.title, body: a.body, action_label: a.action_label, action_path: a.action_path } : empty);
    setError(''); setMessage('');
  }
  async function save(status: Announcement['status']) {
    if (!valid || saving) return;
    setSaving(true); setError(''); setMessage('');
    try {
      const values = { ...draft, title: draft.title.trim(), body: draft.body.trim(), action_label: draft.action_path ? draft.action_label.trim() : '', status };
      const write = selected
        ? announcementsDb.from('platform_announcements').update(values).eq('id', selected.id).eq('updated_at', selected.updated_at)
        : announcementsDb.from('platform_announcements').insert(values);
      const { data, error: writeError } = await write.select(announcementFields).maybeSingle();
      if (writeError) throw new Error('The announcement could not be saved. Refresh and try again.');
      if (!data) throw new Error('This announcement changed in another session. Select it again after refreshing.');
      setSelected(data as Announcement);
      setMessage(status === 'published' ? 'Published. Resellers will see this version when they next open the dashboard.' : 'Draft saved. This announcement is hidden from resellers.');
      await query.refresh();
    } catch (e) { setError((e as Error).message); } finally { setSaving(false); }
  }
  async function withdraw() {
    if (!selected || saving) return;
    setSaving(true); setError(''); setMessage('');
    try {
      const { data, error: writeError } = await announcementsDb.from('platform_announcements').update({ status: 'draft' }).eq('id', selected.id).eq('updated_at', selected.updated_at).select(announcementFields).maybeSingle();
      if (writeError || !data) throw new Error('Could not withdraw this announcement. Refresh and try again.');
      setSelected(data as Announcement);
      setMessage('Withdrawn. This announcement is now a draft and is hidden from resellers.');
      await query.refresh();
    } catch (e) { setError((e as Error).message); } finally { setSaving(false); }
  }
  const previewAnnouncement = { ...selected, ...draft, id: selected?.id || 'preview' } as Announcement;
  return <DashboardLayout><div className="max-w-6xl mx-auto space-y-6">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="text-2xl font-bold">Announcements</h1><p className="text-muted-foreground mt-1">Keep resellers informed when they open the dashboard.</p></div><Button variant="outline" disabled={saving} onClick={() => edit(null)}>New announcement</Button></div>
    {query.isPending && <p role="status">Loading announcements…</p>}
    {query.isError && <div role="alert" className="text-red-700">Announcements could not be loaded. <Button variant="outline" onClick={() => void query.refetch()}>Retry</Button></div>}
    <div className="grid gap-6 lg:grid-cols-[minmax(240px,1fr)_minmax(0,2fr)]">
      <section aria-label="Saved announcements" className="space-y-2">
        {!query.isPending && !query.isError && !query.data?.announcements.length && <p className="text-sm text-muted-foreground">No announcements yet. Create your first draft.</p>}
        {query.data?.announcements.map(a => <button key={a.id} type="button" disabled={saving} onClick={() => edit(a)} aria-pressed={selected?.id === a.id}
          className={`w-full text-left rounded-lg border bg-white p-4 space-y-2 hover:border-brand-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${selected?.id === a.id ? 'border-brand-primary ring-1 ring-brand-primary' : ''}`}>
          <span className="block font-medium break-words">{a.title}</span><span className="block text-sm text-slate-600">{a.status === 'published' ? `Published · version ${a.revision}` : 'Draft · hidden from resellers'}</span>
        </button>)}
      </section>
      <section className="rounded-lg border bg-white p-5 sm:p-6 min-w-0">
        <h2 className="text-lg font-semibold mb-2">{selected ? 'Edit announcement' : 'New announcement'}</h2>
        <p className="text-sm text-slate-600 mb-6">Published messages appear for all resellers until acknowledged. Editing and republishing creates a new version, so everyone sees the change.</p>
        <form className="space-y-5" onSubmit={e => { e.preventDefault(); void save('draft'); }}>
          <div className="space-y-2"><Label htmlFor="announcement-title">Title</Label><Input id="announcement-title" required maxLength={120} value={draft.title} disabled={saving} onChange={e => setDraft({ ...draft, title: e.target.value })} /></div>
          <div className="space-y-2"><Label htmlFor="announcement-body">Message</Label><Textarea id="announcement-body" required maxLength={6000} rows={12} value={draft.body} disabled={saving} onChange={e => setDraft({ ...draft, body: e.target.value })} aria-describedby="announcement-message-help" /><p id="announcement-message-help" className="text-sm text-slate-600">Use a blank line between paragraphs. Messages display as plain text.</p></div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-2"><Label htmlFor="announcement-destination">Optional button destination</Label><select id="announcement-destination" disabled={saving} className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" value={draft.action_path} onChange={e => setDraft({ ...draft, action_path: e.target.value, action_label: e.target.value ? draft.action_label || 'Learn more' : '' })}>{announcementActions.map(a => <option key={a.path} value={a.path}>{a.label}</option>)}</select></div>
            {draft.action_path && <div className="space-y-2"><Label htmlFor="announcement-button">Button text</Label><Input id="announcement-button" required maxLength={60} disabled={saving} value={draft.action_label} onChange={e => setDraft({ ...draft, action_label: e.target.value })} /></div>}
          </div>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          {message && <p role="status" className="text-sm text-emerald-800">{message}</p>}
          <div className="flex flex-wrap gap-2"><Button type="button" variant="outline" disabled={!valid || saving} onClick={() => setPreview(true)}>Preview pop-up</Button><Button variant="outline" disabled={!valid || saving || query.isError} type="submit">{saving ? 'Saving…' : 'Save draft'}</Button><Button type="button" disabled={!valid || saving || query.isError} onClick={() => void save('published')}>{selected?.status === 'published' ? 'Save and republish' : 'Publish to all resellers'}</Button></div>
          {selected?.status === 'published' && <Button type="button" variant="ghost" disabled={saving} onClick={() => void withdraw()}>Withdraw announcement</Button>}
          {selected?.status === 'published' && <p className="text-sm text-slate-600">Saving as a draft also withdraws the current published version.</p>}
        </form>
      </section>
    </div>
    <AnnouncementDialog announcement={previewAnnouncement} open={preview} preview onClose={() => setPreview(false)} />
  </div></DashboardLayout>;
}
