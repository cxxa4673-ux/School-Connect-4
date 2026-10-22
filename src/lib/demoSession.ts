/**
 * Demo session — the CLIENT half of the lens.
 *
 * The server owns every decision (`src/server/demoSchool.ts`). This file only
 * remembers, in this browser, which lens the visitor last chose — so a reload
 * keeps them inside the demo instead of dumping them back into the real
 * account with a persona-shaped UI. `authorizedFetch` reads that lens and sends
 * it as `X-Demo-Lens`; without demo access on the server the header is refused
 * and simply does nothing.
 *
 * Deliberately NOT part of the auth state: a demo lens is a view of somebody
 * else's sandbox, never a credential.
 */

export type DemoLens = 'admin' | 'teacher' | 'student' | 'parent';

export const DEMO_LENSES: DemoLens[] = ['admin', 'teacher', 'student', 'parent'];

export const DEMO_LENS_LABEL: Record<DemoLens, string> = {
  admin: 'Principal (office)',
  teacher: 'Teacher',
  student: 'Student',
  parent: 'Parent',
};

const KEY = 'sc_demo_lens';

export interface DemoSession {
  lens: DemoLens;
  /** Which real account loaded it — a lens must never leak into another login. */
  ownerId: string;
  institutionCode: string;
  schoolName: string;
  /** The persona's profile id, so the UI can tell "still the same school". */
  personaId: string;
}

const isLens = (value: unknown): value is DemoLens =>
  typeof value === 'string' && (DEMO_LENSES as string[]).includes(value);

export function readDemoSession(): DemoSession | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DemoSession>;
    if (!isLens(parsed.lens) || !parsed.ownerId || !parsed.personaId) return null;
    return {
      lens: parsed.lens,
      ownerId: String(parsed.ownerId),
      institutionCode: String(parsed.institutionCode || ''),
      schoolName: String(parsed.schoolName || ''),
      personaId: String(parsed.personaId),
    };
  } catch {
    return null;
  }
}

export function writeDemoSession(session: DemoSession): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(session));
  } catch {
    /* storage full / disabled — the demo still works for this page */
  }
}

export function clearDemoSession(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nothing to clear */
  }
}

/**
 * The lens for the CURRENT signed-in account, or null.
 *
 * `ownerId` is required: a lens stored for account A is ignored for account B,
 * so signing into a different Gmail never shows someone else's sandbox.
 */
export function demoLensFor(ownerId: string | null | undefined): DemoLens | null {
  const session = readDemoSession();
  if (!session) return null;
  if (ownerId && session.ownerId !== ownerId) return null;
  return session.lens;
}

/** Headers `authorizedFetch` adds on every call. Empty when no lens is active. */
export function demoHeaders(): Record<string, string> {
  const session = readDemoSession();
  return session ? { 'X-Demo-Lens': session.lens } : {};
}

/**
 * WHOSE platform-admin verdict applies right now.
 *
 * The console is a property of the REAL account (the server checks the token's
 * email — `/api/platform-admin/*` is deliberately lens-exempt), so while a demo
 * lens is active the UI must keep asking "is the OWNER an admin?", not "is this
 * persona one?". Without this, entering the demo as a teacher silently hid the
 * owner's own admin console — the one screen the demo must never take away,
 * because it is where demo access itself is granted.
 */
export function platformAdminAccountFor(
  currentUser: { id?: string; email?: string } | null | undefined,
  demo: { activeLens: DemoLens | null; ownerId: string; ownerEmail: string }
): { id: string; email: string } {
  if (demo.activeLens && demo.ownerId) {
    return { id: demo.ownerId, email: demo.ownerEmail };
  }
  return { id: String(currentUser?.id || ''), email: String(currentUser?.email || '') };
}
