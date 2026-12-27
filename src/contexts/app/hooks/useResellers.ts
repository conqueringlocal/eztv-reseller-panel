
import { useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Reseller } from '../types';
import { useDashboardCollection } from './useDashboardCollection';
import type { User } from '@/contexts/auth/types';

export const useResellers = (user: User | null, authLoading: boolean) => {
  const userId = user?.id;
  const role = user?.role;
  const loadResellers = useCallback(async (signal: AbortSignal) => {
      const { data, error } = await supabase
        .from('profiles')
        .select('*, use_admin_api, api_key, panel_url')
        .eq('role', 'reseller')
        .order('name').abortSignal(signal);
      if (error) throw error;
      return data ?? [];
  }, []);
  const collection = useDashboardCollection<Reseller>('resellers', userId, role, !!userId && !authLoading && role === 'admin', loadResellers);
  const { data: resellers, setData: setResellers, refetch: fetchResellers } = collection;

  const getReseller = (resellerId: string) => {
    return resellers.find(r => r.id === resellerId);
  };

  return {
    resellers,
    setResellers,
    fetchResellers,
    isLoading: collection.isLoading,
    error: collection.error,
    getReseller,
  };
};
