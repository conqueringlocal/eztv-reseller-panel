import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supportKey } from '@/integrations/supabase/client';
import { receiptKey, useAnnouncements } from '@/hooks/useAnnouncements';
import { AnnouncementDialog } from './AnnouncementDialog';

export function AnnouncementPopup() {
  const { user } = useAuth();
  return user?.role === 'reseller' && !supportKey ? <ResellerPopup key={user.id} /> : null;
}

function ResellerPopup() {
  const query = useAnnouncements();
  const location = useLocation();
  const navigate = useNavigate();
  const [later, setLater] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [otherDialog, setOtherDialog] = useState(false);
  useEffect(() => {
    const check = () => setOtherDialog(!!document.querySelector('[role="dialog"][data-state="open"]:not([data-announcement-dialog])'));
    const observer = new MutationObserver(check);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-state'] });
    check();
    return () => observer.disconnect();
  }, []);
  const read = new Set(query.data?.receipts.map(r => `${r.announcement_id}:${r.revision}`));
  const pending = query.data?.announcements.filter(a => a.status === 'published' && !read.has(receiptKey(a))) || [];
  const current = pending[0];
  if (!current || query.isError || !location.pathname.startsWith('/reseller') || location.pathname === '/reseller/updates') return null;
  async function acknowledge() {
    setSaving(true); setError('');
    try { await query.acknowledge(current); }
    catch (e) { setError(e instanceof Error ? e.message : 'Please try again.'); }
    finally { setSaving(false); }
  }
  return <AnnouncementDialog announcement={current} open={!later && !otherDialog} remaining={pending.length} saving={saving} error={error}
    onClose={() => setLater(true)} onAcknowledge={() => void acknowledge()}
    onAction={() => { setLater(true); navigate(current.action_path); }} />;
}
