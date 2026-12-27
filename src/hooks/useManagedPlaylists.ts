import {useCallback,useEffect,useRef,useState} from 'react';
import {supabase} from '@/integrations/supabase/client';
export interface ManagedPlaylist {id:string;name:string;local_areas?:Array<{id:string;name:string}>}
export function useManagedPlaylists(){
 const [playlists,setPlaylists]=useState<ManagedPlaylist[]>([]);
 const [playlistsError,setPlaylistsError]=useState(false);
 const [refreshingPlaylists,setRefreshing]=useState(false);
 const generation=useRef(0);
 const refreshPlaylists=useCallback(async(force=true)=>{
  const request=++generation.current;setRefreshing(true);
  try{
   const {data,error}=await supabase.functions.invoke('ump-credentials',{body:{action:'playlists',refresh:force}});
   if(request!==generation.current)return;
   if(!error&&Array.isArray(data?.playlists))setPlaylists(data.playlists);
   setPlaylistsError(!!error||!!data?.error||data?.stale===true);
  }catch{if(request===generation.current)setPlaylistsError(true);}
  finally{if(request===generation.current)setRefreshing(false);}
 },[]);
 useEffect(()=>{const pending=generation;void refreshPlaylists(false);return()=>{pending.current++;};},[refreshPlaylists]);
 return {playlists,playlistsError,refreshingPlaylists,refreshPlaylists};
}
