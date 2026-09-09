/** UI acknowledgement of existing write-through requests; never starts a write. */
export type WriteStatus = 'unconfirmed' | 'syncing' | 'synced' | 'error';
const entries = new Map<string, { version: number; status: WriteStatus }>();
const listeners = new Set<() => void>();
export const subscribeWriteStatus = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
export const getWriteStatus = (key: string): WriteStatus => entries.get(key)?.status ?? 'unconfirmed';
export const getWriteVersion = (key: string): number => entries.get(key)?.version ?? 0;
export function beginWrite(key: string): (status: 'synced' | 'error') => void {
  const entry = { version: (entries.get(key)?.version ?? 0) + 1, status: 'syncing' as WriteStatus };
  entries.set(key, entry);
  listeners.forEach((f) => f());
  return (status) => {
    // A late response for an older draft must not confirm a newer edit.
    if (entries.get(key) !== entry) return;
    entries.set(key, { ...entry, status });
    listeners.forEach((f) => f());
  };
}
