import React, { useLayoutEffect, useRef } from 'react';

const stack: HTMLElement[] = [];
const selector = 'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function focusable(root: HTMLElement) {
  return Array.from(root.querySelectorAll<HTMLElement>(selector)).filter((el) => {
    if (el.tabIndex < 0 || el.closest('[hidden], [inert]')) return false;
    for (let node: HTMLElement | null = el; node && node !== root; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.display === 'none' || style.visibility === 'hidden') return false;
    }
    return true;
  });
}

/** Keeps existing modal layout/actions; adds a named dialog and focus lifecycle. */
export function AccessibleDialog({ onClose, dismissible = true, children, ...props }:
  React.HTMLAttributes<HTMLDivElement> & { onClose: () => void; dismissible?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const latest = useRef({ onClose, dismissible });
  latest.current = { onClose, dismissible };

  useLayoutEffect(() => {
    const root = ref.current!;
    const opener = document.activeElement as HTMLElement | null;
    stack.push(root);
    // Focus the dialog title/container first: opening a long profile should
    // not skip its context or unexpectedly summon the mobile keyboard.
    root.focus({ preventScroll: true });
    const top = () => stack[stack.length - 1] === root;
    const keydown = (e: KeyboardEvent) => {
      if (!top()) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (latest.current.dismissible) latest.current.onClose();
      }
      if (e.key === 'Tab') {
        const items = focusable(root);
        const first = items[0];
        const last = items[items.length - 1];
        const active = document.activeElement;
        if (!first) { e.preventDefault(); root.focus(); return; }
        if (e.shiftKey && (active === first || active === root || !root.contains(active))) {
          e.preventDefault(); last.focus();
        } else if (!e.shiftKey && (active === last || active === root || !root.contains(active))) {
          e.preventDefault(); first.focus();
        }
      }
    };
    const contain = (e: FocusEvent) => {
      if (top() && !root.contains(e.target as Node)) root.focus({ preventScroll: true });
    };
    document.addEventListener('keydown', keydown, true);
    document.addEventListener('focusin', contain);
    return () => {
      const wasTop = top();
      stack.splice(stack.indexOf(root), 1);
      document.removeEventListener('keydown', keydown, true);
      document.removeEventListener('focusin', contain);
      if (wasTop && opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  return <div {...props} ref={ref} role="dialog" aria-modal="true" tabIndex={-1}>{children}</div>;
}
