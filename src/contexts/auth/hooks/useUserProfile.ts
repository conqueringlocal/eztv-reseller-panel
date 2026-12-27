
import { useState, useCallback, useRef, type SetStateAction } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { User } from '../types';
import { readRequest } from '@/lib/readRequest';

export const useUserProfile = () => {
  const [user, setProfile] = useState<User | null>(null);
  const generation = useRef(0);
  const pending = useRef<{ id: string; promise: Promise<void>; controller: AbortController } | null>(null);
  const setUser = useCallback((value: SetStateAction<User | null>) => {
    generation.current++;
    pending.current?.controller.abort();
    pending.current = null;
    setProfile(value);
  }, []);

  const fetchUserProfile = useCallback((userId: string) => {
    if (pending.current?.id === userId) return pending.current.promise;
    pending.current?.controller.abort();
    const request = ++generation.current;
    const controller = new AbortController();
    const promise = readRequest(async signal => {
      const [profile, permission] = await Promise.all([supabase
        .from('profiles')
        .select('id,name,email,credits,provider')
        .eq('id', userId)
        .abortSignal(signal).single(), supabase.rpc('is_admin').abortSignal(signal)]);
      if (profile.error || permission.error || !profile.data) throw new Error('Account information could not be loaded.');
      if (request !== generation.current) return;
      const data = profile.data;
      const next: User = {
          id: data.id,
          name: data.name,
          email: data.email,
          role: permission.data ? 'admin' : 'reseller',
          credits: data.credits,
          provider: data.provider
      };
      setProfile(previous => previous && Object.keys(next).every(key => previous[key] === next[key]) ? previous : next);
    }, controller.signal).finally(() => {
      if (pending.current?.promise === promise) pending.current = null;
    });
    pending.current = { id: userId, promise, controller };
    return promise;
  }, []);

  return {
    user,
    setUser,
    fetchUserProfile
  };
};
