export { dashboardAuthStorageKey } from './backendConfig';

export function clearSavedAuthSession(storage: Storage, key: string) {
  // Preserve checkout drafts and, in support tabs, the administrator's login.
  for (const suffix of ['', '-code-verifier', '-user']) {
    storage.removeItem(`${key}${suffix}`);
  }
}
