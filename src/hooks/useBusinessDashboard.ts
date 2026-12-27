import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import type { BusinessDashboard } from '@/lib/business';
import { readRequest } from '@/lib/readRequest';
export function useBusinessDashboard(month: string) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['business-dashboard', user?.id, month],
    enabled: !!user?.id && /^\d{4}-\d{2}$/.test(month),
    queryFn: ({ signal }) => readRequest(async requestSignal => {
      const { data, error } = await supabase.rpc('get_business_dashboard', { p_month: `${month}-01` }).abortSignal(requestSignal);
      if (error) throw error;
      return data as unknown as BusinessDashboard;
    }, signal),
    staleTime: 30_000,
    retry: 1,
    refetchOnWindowFocus: false,
    refetchInterval: 60_000,
  });
}
