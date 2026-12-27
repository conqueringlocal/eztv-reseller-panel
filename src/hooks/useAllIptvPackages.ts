import { useCallback, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { readRequest } from '@/lib/readRequest';

export interface IptvPackage { id: string; name: string; description?: string }
interface PackageResponse { success: boolean; packages: IptvPackage[] }
const empty: IptvPackage[] = [];

export function useAllIptvPackages() {
  const { user } = useAuth();
  const query = useQuery({
    queryKey: ['iptv-package-names', user?.id, user?.provider],
    enabled: !!user?.id,
    queryFn: ({ signal }) => readRequest(async () => {
      const { data, error } = await supabase.functions.invoke<PackageResponse>('get-iptv-packages', { body: { providerOverride: 'trex' } });
      if (error || !data?.success || !Array.isArray(data.packages)) throw new Error('Package names could not be loaded.');
      return data.packages;
    }, signal),
    staleTime: 5 * 60_000,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const packages = query.data ?? empty;
  const packageMap = useMemo(() => new Map(packages.map(p => [p.id, p.name])), [packages]);
  const getPackageName = useCallback((id: string) => packageMap.get(id) || `Package: ${id}`, [packageMap]);
  return { packages, packageMap, getPackageName, isLoading: !!user?.id && query.isPending, error: query.isError ? 'Package names could not be loaded.' : null, refetch: query.refetch };
}
