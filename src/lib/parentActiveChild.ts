/** Tab-scoped parent selection, shared by parent portal screens and validated against the current roster. */
const KEY = 'sc_parent_active_child';
export function rememberParentChild(parentId: string, childId: string): void {
  try { sessionStorage.setItem(KEY, JSON.stringify({ parentId, childId })); } catch { /* storage may be unavailable */ }
}
export function getParentChild(parentId: string, roster: string[]): string | null {
  try {
    const entry = JSON.parse(sessionStorage.getItem(KEY) || 'null');
    return entry?.parentId === parentId && typeof entry.childId === 'string' && roster.includes(entry.childId) ? entry.childId : null;
  } catch { return null; }
}
