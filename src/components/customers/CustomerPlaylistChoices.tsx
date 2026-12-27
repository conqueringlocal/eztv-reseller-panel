import {useId} from 'react';
import {Button} from '@/components/ui/button';
import {Label} from '@/components/ui/label';
import {Select,SelectContent,SelectItem,SelectTrigger,SelectValue} from '@/components/ui/select';
import type {ManagedPlaylist} from '@/hooks/useManagedPlaylists';
export const CURATED_PLAYLIST='1e6b10c9-2488-47be-918e-e89e10c8fc4b';
const FULL_PLAYLIST='cb5b89f5-00b2-420b-a0b7-b46ec8c4ef59';
export function validLocalSelection(playlist:string,area:string,playlists:ManagedPlaylist[]){
 return playlist!==CURATED_PLAYLIST || ['all','none'].includes(area) || !!playlists.find(p=>p.id===playlist)?.local_areas?.some(a=>a.id===area);
}
const title=(p:ManagedPlaylist)=>p.id===CURATED_PLAYLIST?'EZTV Curated Lineup':p.id===FULL_PLAYLIST?'Full US Lineup':p.name;
interface Props {
 playlists:ManagedPlaylist[];value:string;localArea:string;onChange:(value:string)=>void;onLocalChange:(value:string)=>void;
 refreshing:boolean;stale:boolean;onRefresh:()=>void;
}
export function CustomerPlaylistChoices({playlists,value,localArea,onChange,onLocalChange,refreshing,stale,onRefresh}:Props){
 const id=useId(),curated=value===CURATED_PLAYLIST;
 const selected=playlists.find(p=>p.id===value);
 return <div className="space-y-3">
  <div className="flex items-center justify-between gap-2"><Label htmlFor={id}>Customer playlist</Label><Button type="button" variant="ghost" size="sm" disabled={refreshing} onClick={onRefresh}>Refresh playlists</Button></div>
  <Select value={value} onValueChange={onChange}><SelectTrigger id={id} aria-describedby={id+'-description'}><SelectValue placeholder="Choose a playlist"/></SelectTrigger><SelectContent>{playlists.map(p=><SelectItem key={p.id} value={p.id}>{title(p)}</SelectItem>)}</SelectContent></Select>
  <p id={id+'-description'} className="text-sm text-muted-foreground">{curated?'A smaller lineup hand-picked and organized by EZTV, using major TV-provider lineups such as DIRECTV and Spectrum as a guide.':'All Trex US categories with their original organization and channel lineup.'}</p>
  {curated&&<div className="space-y-2 rounded-md border p-3">
   <Label htmlFor={id+'-locals'}>Local stations</Label>
   <Select value={localArea} onValueChange={onLocalChange}><SelectTrigger id={id+'-locals'}><SelectValue placeholder="Choose a local area"/></SelectTrigger><SelectContent>
    {(selected?.local_areas||[]).map(area=><SelectItem key={area.id} value={area.id}>{area.name}</SelectItem>)}
    <SelectItem value="all">All local areas</SelectItem><SelectItem value="none">No local stations</SelectItem>
   </SelectContent></Select>
   <p className="text-sm text-muted-foreground">The curated national channels, movies and series stay included. This choice applies to every connection on this new account.</p>
  </div>}
  <p className="text-xs text-muted-foreground">Both lineups exclude adult content and use play.eztvclub.com. Playlist names and local-area choices refresh automatically every 15 minutes.</p>
  {stale&&<p role="alert" className="text-sm text-destructive">PlaylistLabs could not be refreshed. Saved choices remain available; try Refresh playlists.</p>}
  {!playlists.length&&<p role="status" className="text-sm">Loading available playlists…</p>}
 </div>;
}
