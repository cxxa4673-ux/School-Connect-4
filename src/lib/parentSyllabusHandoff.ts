/** One-time child selection when a parent opens the syllabus from their overview. */
const KEY = 'sc_pending_parent_syllabus_child';

export function requestParentSyllabusChild(parentId: string, childId: string): void {
  try { sessionStorage.setItem(KEY, JSON.stringify({ parentId, childId })); } catch { /* storage can be unavailable */ }
}

export function peekParentSyllabusChild(parentId: string, allowedCodes: string[]): string | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const payload = JSON.parse(raw) as { parentId?: unknown; childId?: unknown };
    if (payload.parentId !== parentId || typeof payload.childId !== 'string') return null;
    const code = payload.childId.trim().toUpperCase();
    return allowedCodes.some(value => value.trim().toUpperCase() === code) ? code : null;
  } catch { return null; }
}

export function takeParentSyllabusChild(parentId: string, allowedCodes: string[]): string | null {
  const code = peekParentSyllabusChild(parentId, allowedCodes);
  try { sessionStorage.removeItem(KEY); } catch { /* storage can be unavailable */ }
  return code;
}
