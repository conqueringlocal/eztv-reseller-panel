import {useCallback, useEffect, useState, type ReactNode} from 'react';
import {Copy, Eye, EyeOff, RefreshCw} from 'lucide-react';
import {supabase} from '@/integrations/supabase/client';
import {useAuth} from '@/contexts/AuthContext';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {Badge} from '@/components/ui/badge';
import {toast} from 'sonner';

type Login = {enrolled:boolean; username:string; password:string; version:number;
  pilot:boolean; suspended:boolean; playback_url?:string; expiry:string; playlist_name?:string};
type Result = Partial<Login> & {managed_delivery?:boolean;error?:string; pending?:boolean; request_id?:string; failed?:boolean; completed?:boolean; not_received?:boolean};

export function ManagedPlayerCredentials({customerId, connectionNumber, children}:{customerId:string; connectionNumber:number; children?:ReactNode}) {
  const {user} = useAuth();
  const storageKey = `ump-request:${user?.id}:${customerId}:${connectionNumber}`;
  const [managedDelivery, setManagedDelivery] = useState<boolean | null>(null);
  const [login, setLogin] = useState<Login | null>(null);
  const [enrolled, setEnrolled] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [pending, setPending] = useState<string | null>(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);

  const call = useCallback(async (input:Record<string, unknown>):Promise<Result> => {
    try {
    const {data, error:failure} = await supabase.functions.invoke('ump-credentials', {
      body:{...input, customer_id:customerId, connection_number:connectionNumber},
    });
    if (failure) {
      const response = failure.context;
      if (response instanceof Response) {
        try {
          const result = await response.json();
          // These statuses are explicit preflight denials, before a remote write.
          if ([400,401,403,413,429].includes(response.status)) result.failed = true;
          return result;
        } catch { /* use safe fallback */ }
      }
      return {error:'Could not confirm the request. Check its status before making another change.'};
    }
    return data;
    } catch {
      return {error:'Could not confirm the request. Check its status before making another change.'};
    }
  }, [customerId, connectionNumber]);

  const accept = useCallback((result:Result) => {
    if (typeof result.managed_delivery === 'boolean') setManagedDelivery(result.managed_delivery);
    if (result.pending) {
      if (result.request_id) {
        sessionStorage.setItem(storageKey, result.request_id);
        setPending(result.request_id);
      }
      setError('The change is awaiting verification. Check its status before making another change.');
      return;
    }
    if (result.error) {
      setError(result.error);
      const age = Date.now() - Number(sessionStorage.getItem(`${storageKey}:started`) || Date.now());
      if (result.failed || (result.not_received && age > 60000)) {
        sessionStorage.removeItem(storageKey); sessionStorage.removeItem(`${storageKey}:started`); setPending(null);
        if (result.not_received) setError('The request was not submitted. Refresh the login before trying again.');
      }
      return;
    }
    setError('');
    setEnrolled(result.enrolled === true);
    if (result.enrolled && typeof result.version === 'number') {
      setLogin(result as Login);
      setUsername(result.username ?? '');
      setPassword('');
    }
    sessionStorage.removeItem(storageKey);
    sessionStorage.removeItem(`${storageKey}:started`);
    setPending(null);
  }, [storageKey]);

  const refresh = useCallback(async () => {
    setBusy(true);
    const reference = sessionStorage.getItem(storageKey);
    accept(await call(reference ? {action:'status', request_id:reference} : {action:'read'}));
    setBusy(false);
  }, [accept, call, storageKey]);

  useEffect(() => {
    let active = true;
    setLogin(null); setEnrolled(null); setManagedDelivery(null); setError(''); setPassword(''); setShow(false);
    const reference = sessionStorage.getItem(storageKey);
    setPending(reference); setBusy(true);
    call(reference ? {action:'status', request_id:reference} : {action:'read'}).then(result => {
      if (active) { accept(result); setBusy(false); }
    });
    return () => { active = false; };
  }, [accept, call, storageKey]);

  const change = async (reset:boolean) => {
    if (!login || busy || pending) return;
    const requestId = crypto.randomUUID();
    // Store only the request reference, never credentials. Closing/reloading the
    // dialog can resume status checks without submitting another remote change.
    sessionStorage.setItem(storageKey, requestId);
    sessionStorage.setItem(`${storageKey}:started`, String(Date.now()));
    setPending(requestId); setBusy(true); setError('');
    const result = await call({action:'change', request_id:requestId, version:login.version,
      ...(reset ? {reset_password:true} : {
        ...(username !== login.username ? {username} : {}), ...(password ? {password} : {}),
      })});
    accept(result); setBusy(false);
    if (result.completed) toast.success('Managed player login updated. Use the new login on its devices.');
  };

  const copy = async (value:string) => {
    try { await navigator.clipboard.writeText(value); toast.success('Copied'); }
    catch { toast.error('Could not copy. You can select and copy the value manually.'); }
  };
  if (enrolled === false && managedDelivery === false) return <>{children}</>;
  if (!login && !error && !pending) return <p role="status" className="text-sm">Loading player setup details…</p>;
  const prefix = `ump-${customerId}-${connectionNumber}`;
  const validName = /^[A-Za-z0-9_.-]{3,48}$/.test(username);
  const validPassword = !password || /^[A-Za-z0-9!@#$%^&*_.~-]{12,128}$/.test(password);
  const changed = login && (username !== login.username || password.length > 0);
  const playlistUrl = login?.playback_url ? `${login.playback_url}/get.php?${new URLSearchParams({username:login.username,password:login.password,type:"m3u_plus",output:"ts"})}` : "";
  return <>{managedDelivery === false && children}<section className="mt-4 space-y-3 rounded-lg border bg-slate-50 p-4" aria-label={`Managed player login for connection ${connectionNumber}`}>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="font-semibold">Managed player login</h3>
      {login && <Badge variant="secondary">{login.suspended ? 'Suspended' : login.playback_url ? (login.pilot ? 'Test connection · Active' : 'Enabled') : 'Setup incomplete'}</Badge>}
    </div>
    <p className="text-sm text-muted-foreground">Use this login to set up the customer’s player. You can choose a custom username or reset the password here.</p>
    {login && <p className="text-sm">{login.suspended ? 'This login is suspended and cannot play streams.' : login.playback_url ? 'Choose Xtream Codes in your player and enter the server address, current username and current password below. Use the server address exactly as shown.' : 'Player setup is incomplete. This login is not available on external players yet.'}</p>}
    {login?.playlist_name && <p className="text-sm">Playlist: {login.playlist_name}</p>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {pending && <p className="text-xs text-muted-foreground break-all">Request: {pending}</p>}
    {login && <>
      {login.playback_url && <div className="flex items-center gap-2"><span className="break-all text-sm">Server: {login.playback_url}</span><Button size="sm" variant="ghost" aria-label="Copy managed player server" onClick={()=>copy(login.playback_url!)}><Copy className="h-4 w-4" /></Button></div>}
      <div className="space-y-1"><Label htmlFor={`${prefix}-current`}>Current username</Label><div className="flex gap-2"><Input id={`${prefix}-current`} value={login.username} readOnly /><Button variant="outline" aria-label="Copy current managed username" onClick={()=>copy(login.username)}><Copy className="h-4 w-4" /></Button></div></div>
      <div className="space-y-1"><Label htmlFor={`${prefix}-password`}>Current password</Label><div className="flex gap-2"><Input id={`${prefix}-password`} value={login.password} type={show?'text':'password'} readOnly autoComplete="off" /><Button variant="outline" aria-label={show?'Hide managed password':'Show managed password'} onClick={()=>setShow(!show)}>{show?<EyeOff className="h-4 w-4" />:<Eye className="h-4 w-4" />}</Button><Button variant="outline" aria-label="Copy current managed password" onClick={()=>copy(login.password)}><Copy className="h-4 w-4" /></Button></div></div>
      {playlistUrl && <div className="space-y-1"><Label htmlFor={`${prefix}-playlist`}>M3U playlist URL</Label><div className="flex gap-2"><Input id={`${prefix}-playlist`} value={playlistUrl} readOnly type={show?'text':'password'} autoComplete="off" /><Button variant="outline" aria-label="Copy managed M3U playlist" onClick={()=>copy(playlistUrl)}><Copy className="h-4 w-4" /></Button></div><p className="text-xs text-muted-foreground">For apps that accept a playlist link, paste this URL instead of using Xtream Codes.</p></div>}
      {login.playback_url && <Button variant="outline" onClick={()=>copy(`Server URL: ${login.playback_url}\nUsername: ${login.username}\nPassword: ${login.password}\nM3U playlist: ${playlistUrl}\nChoose Xtream Codes in your streaming app and enter the server URL, username and password. Keep these details private.`)}>Copy setup details</Button>}
      <fieldset disabled={busy || !!pending} className="space-y-3">
        <legend className="pt-2 font-medium text-sm">Change this login</legend>
        <div className="space-y-1"><Label htmlFor={`${prefix}-username`}>Custom username</Label><Input id={`${prefix}-username`} value={username} onChange={e=>setUsername(e.target.value)} maxLength={48} autoComplete="off" /><p className="text-xs text-muted-foreground">3–48 letters, numbers, dots, hyphens or underscores. Usernames must be unique.</p></div>
        <div className="space-y-1"><Label htmlFor={`${prefix}-new`}>New password (optional)</Label><Input id={`${prefix}-new`} value={password} onChange={e=>setPassword(e.target.value)} maxLength={128} type="password" autoComplete="new-password" /><p className="text-xs text-muted-foreground">12–128 characters: letters, numbers or !@#$%^&amp;*_.~-</p></div>
        <p className="text-sm">Old managed credentials stop working after a successful change. Update devices that use this managed login.</p>
        <div className="flex flex-wrap gap-2"><Button disabled={!changed || !validName || !validPassword} onClick={()=>change(false)}>Save login changes</Button><Button variant="outline" onClick={()=>change(true)}>Generate new password</Button></div>
      </fieldset>
    </>}
    <Button variant="ghost" size="sm" disabled={busy} onClick={refresh}><RefreshCw className={`mr-2 h-4 w-4 ${busy?'animate-spin':''}`} />{pending?'Check change status':'Refresh managed login'}</Button>
  </section></>;
}
