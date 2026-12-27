// Keep API routing and auth recovery on the same backend. Production retains
// its current endpoint unless a complete build-time override is supplied.
const environment: {
  VITE_SUPABASE_URL?: string;
  VITE_SUPABASE_ANON_KEY?: string;
  VITE_SUPABASE_PUBLISHABLE_KEY?: string;
} = import.meta.env ?? {};
const configuredUrl = environment.VITE_SUPABASE_URL?.trim();
const configuredKey = (environment.VITE_SUPABASE_ANON_KEY ?? environment.VITE_SUPABASE_PUBLISHABLE_KEY)?.trim();

if (Boolean(configuredUrl) !== Boolean(configuredKey)) {
  throw new Error('Configure both the Supabase URL and browser API key.');
}

export const backendUrl = configuredUrl || 'https://hddnqgggjjlildufirof.supabase.co';
export const backendAnonKey = configuredKey;
export const dashboardAuthStorageKey = `sb-${new URL(backendUrl).hostname.split('.')[0]}-auth-token`;
