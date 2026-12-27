import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { supportKey } from '@/integrations/supabase/client';
import { clearSavedAuthSession, dashboardAuthStorageKey } from '@/lib/authRecovery';

export function AuthLoadingScreen({ error }: { error?: string | null }) {
  const [timedOut, setTimedOut] = useState(false);
  const [resetFailed, setResetFailed] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setTimedOut(true), 20_000);
    return () => window.clearTimeout(timer);
  }, []);

  const signInAgain = () => {
    try {
      clearSavedAuthSession(
        supportKey ? window.sessionStorage : window.localStorage,
        supportKey ?? dashboardAuthStorageKey,
      );
      // Reload into a fresh client: signOut itself can wait on a stalled refresh.
      window.location.replace('/login');
    } catch {
      setResetFailed(true);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-6">
      <div className="w-full max-w-sm text-center space-y-5">
        {timedOut || error ? (
          <>
            <div role="alert" className="space-y-3">
              <h1 className="text-xl font-semibold text-eztv-800">Sign-in is taking too long</h1>
              <p className="text-gray-600">
                {error || 'We couldn’t finish loading your dashboard. Reload to try again, or clear this browser’s saved login and sign in again.'}
              </p>
            </div>
            <div className="flex flex-col gap-3">
              <Button onClick={() => window.location.reload()}>Reload page</Button>
              <Button variant="outline" onClick={signInAgain}>Sign in again</Button>
            </div>
            {resetFailed ? (
              <p role="alert" className="text-sm text-red-700">
                Your browser couldn’t clear the saved login. Clear this site’s browsing data in your browser settings, then reopen the dashboard.
              </p>
            ) : null}
          </>
        ) : (
          <div role="status" className="space-y-4">
            <div aria-hidden="true" className="mx-auto animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-eztv-600" />
            <p className="text-gray-600">Loading your dashboard…</p>
          </div>
        )}
      </div>
    </div>
  );
}
