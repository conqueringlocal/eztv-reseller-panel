import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { announcementActions, type Announcement } from '@/hooks/useAnnouncements';

export function AnnouncementBody({ body }: { body: string }) {
  return <div className="space-y-4 text-sm leading-6 text-slate-700 break-words [overflow-wrap:anywhere]">
    {body.split(/\n\s*\n/).map((paragraph, i) => <p key={i} className="whitespace-pre-wrap">{paragraph}</p>)}
  </div>;
}

export function AnnouncementDialog({ announcement, open, onClose, onAcknowledge, onAction, saving = false, error, preview = false, remaining = 1 }: {
  announcement: Announcement; open: boolean; onClose: () => void; onAcknowledge?: () => void;
  onAction?: () => void; saving?: boolean; error?: string; preview?: boolean; remaining?: number;
}) {
  const hasAction = announcement.action_label && announcementActions.some(a => a.path && a.path === announcement.action_path);
  return <Dialog open={open} onOpenChange={next => { if (!next && !saving) onClose(); }}>
    <DialogContent data-announcement-dialog className="w-[calc(100%-2rem)] max-w-xl max-h-[85dvh] flex flex-col gap-0 p-0 rounded-lg overflow-hidden" onEscapeKeyDown={e => { if (saving) e.preventDefault(); }} onPointerDownOutside={e => { if (saving) e.preventDefault(); }}>
      <DialogHeader className="px-6 pt-7 pb-4 text-left shrink-0">
        <DialogTitle className="pr-6 text-xl leading-7 text-brand-dark break-words">{announcement.title}</DialogTitle>
        <DialogDescription>{preview ? 'Preview · this does not publish or acknowledge the message.' : 'Platform update · available anytime in Updates.'}</DialogDescription>
      </DialogHeader>
      <div className="px-6 pb-6 overflow-y-auto min-h-0"><AnnouncementBody body={announcement.body} /></div>
      <div className="border-t bg-slate-50 px-6 py-4 space-y-3 shrink-0">
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        {remaining > 1 && !preview && <p className="text-sm text-slate-600">{remaining} unread updates</p>}
        <div className="flex flex-wrap gap-2 sm:justify-end">
          <Button variant="ghost" disabled={saving} onClick={onClose}>{preview ? 'Close preview' : 'Remind me next time'}</Button>
          {hasAction && (onAction || preview) && <Button variant="outline" disabled={saving || preview} onClick={onAction}>{announcement.action_label}</Button>}
          {!preview && onAcknowledge && <Button disabled={saving} onClick={onAcknowledge}>{saving ? 'Saving…' : 'Got it'}</Button>}
        </div>
      </div>
    </DialogContent>
  </Dialog>;
}
