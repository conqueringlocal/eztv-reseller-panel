import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { readRequest } from '@/lib/readRequest';

interface ResellerHierarchy { id: string; name: string; level: number }

export function useResellerLevel() {
  const { user } = useAuth();
  const query = useQuery({
    queryKey: ['reseller-access', user?.id, user?.role],
    enabled: !!user?.id && user.role === 'reseller',
    queryFn: ({ signal }) => readRequest(async requestSignal => {
      const [purchase, hierarchy] = await Promise.all([
        supabase.rpc('can_purchase_credits', { reseller_id: user.id }).abortSignal(requestSignal),
        supabase.rpc('get_reseller_path', { reseller_id: user.id }).abortSignal(requestSignal),
      ]);
      if (purchase.error || hierarchy.error) throw new Error('Credit purchase eligibility could not be loaded. Please reload to try again.');
      return { allowed: purchase.data === true, path: (hierarchy.data ?? []) as ResellerHierarchy[] };
    }, signal),
    staleTime: 60_000,
    retry: 1,
    refetchOnWindowFocus: false,
  });
  const resellerPath = user?.role === 'reseller' ? query.data?.path ?? [] : [];
  return {
    canPurchaseCredits: user?.role === 'admin' || (user?.role === 'reseller' && !query.isError && query.data?.allowed === true),
    resellerPath,
    isLoading: !!user && user.role === 'reseller' && query.isPending,
    error: query.isError ? 'Credit purchase eligibility could not be loaded. Please reload to try again.' : null,
    resellerLevel: resellerPath.length ? resellerPath[resellerPath.length - 1].level : null,
  };
}
