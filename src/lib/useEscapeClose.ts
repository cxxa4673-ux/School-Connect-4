import { useEffect, useRef } from 'react';

/**
 * Close a sheet/dialog on Escape — and only the top-most one.
 *
 * Twelve hand-rolled `role="dialog"` panels (join-request sheet, forum compose,
 * store checkout, PYQ solver, study hub, campus modals…) trapped focus visually
 * but ignored the keyboard: a keyboard user who opened one had no way back out
 * except finding the small × with the mouse. Stacked dialogs also closed *all*
 * of them, because each listener fired independently.
 *
 * A single document-level listener is installed per open dialog, and only the
 * last one registered reacts — Escape closes what is on top, then the next
 * Escape closes the one below.
 */
const openStack: symbol[] = [];

export function useEscapeClose(open: boolean, onClose: () => void, enabled = true): void {
  const token = useRef<symbol | null>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open || !enabled) return;
    const id = Symbol('escape-close');
    token.current = id;
    openStack.push(id);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' && event.key !== 'Esc') return;
      if (openStack[openStack.length - 1] !== id) return;
      event.stopPropagation();
      closeRef.current();
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('keydown', onKeyDown, true);
      const at = openStack.indexOf(id);
      if (at >= 0) openStack.splice(at, 1);
      token.current = null;
    };
  }, [open, enabled]);
}
