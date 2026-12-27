import { useCallback, useMemo, type Dispatch, type SetStateAction } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { readRequest } from '@/lib/readRequest';

const empty: never[] = [];

export function useDashboardCollection<T>(
  name: string,
  userId: string | undefined,
  role: string | null | undefined,
  enabled: boolean,
  load: (signal: AbortSignal) => PromiseLike<T[]>,
) {
  const client = useQueryClient();
  const queryKey = useMemo(() => ['dashboard-data', name, userId, role], [name, userId, role]);
  const query = useQuery({
    queryKey,
    enabled,
    queryFn: ({ signal }) => readRequest(load, signal),
    staleTime: 30_000,
    retry: 1,
    retryDelay: 1_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: true,
  });
  const setData: Dispatch<SetStateAction<T[]>> = useCallback(value => {
    client.setQueryData<T[]>(queryKey, previous =>
      typeof value === 'function' ? value(previous ?? empty) : value,
    );
  }, [client, queryKey]);
  const { refetch: refetchQuery } = query;
  const refetch = useCallback(async () => {
    if (!enabled) return;
    await refetchQuery({ cancelRefetch: false });
  }, [enabled, refetchQuery]);

  return {
    data: query.data ?? empty,
    setData,
    refetch,
    isLoading: enabled && (query.isPending || query.isFetching),
    error: enabled && query.isError ? name : null,
  };
}
