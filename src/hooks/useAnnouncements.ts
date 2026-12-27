import type { SupabaseClient } from '@supabase/supabase-js';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { supabase, supportKey } from '@/integrations/supabase/client';
import { readRequest } from '@/lib/readRequest';

export type Announcement = {
  id: string; title: string; body: string; action_label: string; action_path: string;
  status: 'draft' | 'published'; revision: number; created_at: string; updated_at: string; published_at: string | null;
};
export type Receipt = { announcement_id: string; revision: number; user_id: string; acknowledged_at: string };
export const announcementsDb: SupabaseClient = supabase;
export const announcementFields = 'id,title,body,action_label,action_path,status,revision,created_at,updated_at,published_at';
export const receiptKey = (a: Pick<Announcement, 'id' | 'revision'>) => `${a.id}:${a.revision}`;
export const announcementActions = [
  { path: '', label: 'No button' },
  { path: '/reseller/customers', label: 'Customers' },
  { path: '/reseller/help', label: 'Help Center' },
  { path: '/reseller/support', label: 'Support' },
  { path: '/reseller/updates', label: 'Updates' },
];

export function useAnnouncements() {
  const { user } = useAuth();
  const client = useQueryClient();
  const key = ['platform-announcements', user?.id, user?.role];
  const query = useQuery({
    queryKey: key, enabled: !!user?.id, staleTime: 60_000,
    queryFn: ({ signal }) => readRequest(async abortSignal => {
      const [messages, receipts] = await Promise.all([
        announcementsDb.from('platform_announcements').select(announcementFields).order('published_at', { ascending: false, nullsFirst: false }).order('id').abortSignal(abortSignal),
        announcementsDb.from('platform_announcement_receipts').select('announcement_id,revision,user_id,acknowledged_at').eq('user_id', user!.id).abortSignal(abortSignal),
      ]);
      if (messages.error || receipts.error) throw new Error('Updates could not be loaded. Please try again.');
      return { announcements: messages.data as Announcement[], receipts: receipts.data as Receipt[] };
    }, signal, 8_000),
  });
  async function acknowledge(a: Announcement) {
    if (!user?.id || supportKey) throw new Error('Sign in to your own account to acknowledge updates.');
    const { error } = await announcementsDb.from('platform_announcement_receipts').upsert(
      { announcement_id: a.id, revision: a.revision, user_id: user.id },
      { onConflict: 'announcement_id,revision,user_id', ignoreDuplicates: true },
    );
    if (error) throw new Error('Your acknowledgement could not be saved. Please try again.');
    client.setQueryData(key, (old: { announcements: Announcement[]; receipts: Receipt[] } | undefined) => old ? ({ ...old, receipts: [...old.receipts, { announcement_id: a.id, revision: a.revision, user_id: user.id, acknowledged_at: new Date().toISOString() }] }) : old);
  }
  return { ...query, acknowledge, refresh: () => client.invalidateQueries({ queryKey: ['platform-announcements'] }) };
}
