import type { KeyboardEvent } from 'react';

/**
 * Props that make a non-interactive element behave like a real button.
 *
 * Some controls in this app are CARD-SHAPED — a forum thread, a chat row, a
 * role card in the bottom sheet, a chapter header in the syllabus studio. They
 * are built from a `<div>` because they contain their own layout and other
 * controls, so turning the whole card into a `<button>` is not valid HTML.
 * Before this helper those cards only listened to `onClick`: a keyboard user
 * could not focus them, and Enter/Space did nothing, so the feature was
 * unreachable without a mouse (WCAG 2.1.1).
 *
 * What it adds:
 *   - `role="button"`, so the card is announced as an action;
 *   - `tabIndex={0}`, so it can be reached with Tab;
 *   - Enter and Space activation, with the default action suppressed;
 *   - an optional `aria-label` for cards whose visible text reads poorly out of
 *     context ("Open thread: <title>").
 *
 * Inner controls keep their own keys: the handler ignores events that did not
 * start on the card itself, so pressing Enter on the upvote chip inside a
 * thread card votes — it does not also open the thread.
 */
export function clickableProps(onClick: () => void, label?: string) {
  return {
    role: 'button' as const,
    tabIndex: 0,
    ...(label ? { 'aria-label': label } : {}),
    onClick,
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      if (event.target !== event.currentTarget) return;
      if (event.key === 'Enter' || event.key === ' ' || event.key === 'Spacebar') {
        event.preventDefault();
        onClick();
      }
    },
  };
}
