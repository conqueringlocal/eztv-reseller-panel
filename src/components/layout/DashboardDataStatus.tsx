import { useApp } from '@/contexts/AppContext';
import { Button } from '@/components/ui/button';

export function DashboardDataStatus() {
  const { isLoading, dataErrors = [], refreshData } = useApp();
  if (dataErrors.length) {
    return <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
      <p>Couldn’t load {dataErrors.join(', ')}. Previously loaded data is kept until a refresh succeeds.</p>
      <Button variant="outline" disabled={isLoading} onClick={() => void refreshData()}>{isLoading ? 'Retrying…' : 'Retry loading'}</Button>
    </div>;
  }
  if (isLoading) return <p role="status" className="mb-4 text-sm text-gray-600">Loading dashboard data…</p>;
  return null;
}
