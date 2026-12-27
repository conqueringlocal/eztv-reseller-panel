
import { useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { CreditLog } from '../types';
import { useDashboardCollection } from './useDashboardCollection';
import type { User } from '@/contexts/auth/types';

export const useCreditLogs = (user: User | null, authLoading: boolean) => {
  const userId = user?.id;
  const role = user?.role;
  const loadLogs = useCallback(async (signal: AbortSignal) => {
      let query = supabase
        .from('credit_logs')
        .select('*')
        .order('date', { ascending: false });

      // If user is not admin, filter by their reseller_id
      if (role !== 'admin') {
        query = query.eq('reseller_id', userId);
      }
      const { data, error } = await query.abortSignal(signal);
      if (error) throw error;
      return (data ?? []) as CreditLog[];
  }, [userId, role]);
  const collection = useDashboardCollection<CreditLog>('credit history', userId, role, !!userId && !authLoading, loadLogs);
  const { data: creditLogs, setData: setCreditLogs, refetch: fetchCreditLogs } = collection;

  return {
    creditLogs,
    setCreditLogs,
    fetchCreditLogs,
    isLoading: collection.isLoading,
    error: collection.error,
  };
};
