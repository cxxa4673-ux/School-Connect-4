import React from 'react';
import { useOptionalApp } from '../../context/AppContext';
import type { DeskStatus } from '../../lib/campusFamily';
import type { DeskResult } from '../../services/campusFamilyService';
import { MobileBadge, MobileToneContext, MOBILE_TONES, useMobileTone, type MobileTone } from '../mobile/MobileLayout';
import type { UserProfile } from '../../types';

/** Root of every family card: sets the palette and keeps the desktop skins off it. */
export function FamilyDesk({ tone, className = '', children }: { tone: MobileTone; className?: string; children: React.ReactNode }) {
  return (
    <div data-family-desk="" className={`space-y-3 ${MOBILE_TONES[tone].text} ${className}`}>
      <MobileToneContext.Provider value={tone}>{children}</MobileToneContext.Provider>
    </div>
  );
}

/**
 * Load one thing from the desk. A failure keeps its message and never becomes
 * an empty list, and an answer for the previous child or batch is dropped.
 */
export function useDesk<T>(load: (user: UserProfile) => Promise<DeskResult<T>>, key: string, wanted = true) {
  // Some hosts (the attendance register) also render without the app around them.
  const currentUser = useOptionalApp()?.currentUser as UserProfile;
  const [state, setState] = React.useState<{ key: string; data: T | null; error: string }>({ key: '', data: null, error: '' });
  const [nonce, setNonce] = React.useState(0);
  const enabled = wanted && Boolean(currentUser?.id);
  const fullKey = `${currentUser?.id}|${key}`;
  const latest = React.useRef({ load, currentUser });
  latest.current = { load, currentUser };

  React.useEffect(() => {
    if (!enabled) return;
    let live = true;
    void latest.current.load(latest.current.currentUser).then((result) => {
      if (!live) return;
      setState((prev) =>
        result.ok === true
          ? { key: fullKey, data: result.data, error: '' }
          : { key: fullKey, data: prev.key === fullKey ? prev.data : null, error: result.message },
      );
    });
    return () => {
      live = false;
    };
  }, [fullKey, enabled, nonce]);

  const current = enabled && state.key === fullKey;
  return {
    user: currentUser,
    data: current ? state.data : null,
    error: current ? state.error : '',
    loading: enabled && !current,
    reload: React.useCallback(() => setNonce((value) => value + 1), []),
  };
}

/** Run one write: blocks a second tap, reports what happened, then reloads. */
export function useDeskAction(reload: () => void) {
  const [busy, setBusy] = React.useState('');
  const [note, setNote] = React.useState<{ ok: boolean; text: string } | null>(null);
  const run = async (id: string, write: () => Promise<DeskResult<unknown>>, done: string): Promise<boolean> => {
    if (busy) return false;
    setBusy(id);
    setNote(null);
    const result = await write();
    setBusy('');
    setNote(result.ok === true ? { ok: true, text: done } : { ok: false, text: result.message });
    if (result.ok) reload();
    return result.ok;
  };
  return { busy, note, setNote, run };
}

/** `quiet` is a load that failed on its own: shown, but it does not interrupt like a refused save does. */
export function DeskNote({ note }: { note: { ok: boolean; text: string; quiet?: boolean } | null }) {
  if (!note) return null;
  return (
    <p
      role={note.ok || note.quiet ? 'status' : 'alert'}
      className={`rounded-xl border p-2 sc-text-11 ${
        note.ok
          ? 'border-emerald-600/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
          : 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-400'
      }`}
    >
      {note.text}
    </p>
  );
}

export function DeskEmpty({ children }: { children: React.ReactNode }) {
  return <p className={`sc-text-11 ${MOBILE_TONES[useMobileTone()].muted}`}>{children}</p>;
}

const STATUS: Record<DeskStatus, { label: string; look: string }> = {
  pending: { label: 'Waiting', look: '!border-amber-600/40 !bg-amber-600/10 !text-amber-800 dark:!text-amber-300' },
  approved: { label: 'Approved', look: '!border-emerald-600/40 !bg-emerald-600/10 !text-emerald-800 dark:!text-emerald-300' },
  confirmed: { label: 'Confirmed', look: '!border-emerald-600/40 !bg-emerald-600/10 !text-emerald-800 dark:!text-emerald-300' },
  declined: { label: 'Declined', look: '!border-rose-600/40 !bg-rose-600/10 !text-rose-800 dark:!text-rose-300' },
  cancelled: { label: 'Cancelled', look: '' },
};
export const StatusTag = ({ status }: { status: DeskStatus }) => <MobileBadge className={STATUS[status].look}>{STATUS[status].label}</MobileBadge>;

/** A row inside a card: hairline above every row but the first. */
export function DeskRow({ children }: { children: React.ReactNode }) {
  return <li className={`border-t py-2.5 first:border-t-0 first:pt-0 last:pb-0 ${MOBILE_TONES[useMobileTone()].hairline}`}>{children}</li>;
}

export const dayRange = (from: string, to: string, format: (value: string) => string): string =>
  from === to ? format(from) : `${format(from)} – ${format(to)}`;

/** "16:30" → "4:30 pm" */
export const timeLabel = (time: string): string => {
  const [hour, minute] = time.split(':').map(Number);
  return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'am' : 'pm'}`;
};
