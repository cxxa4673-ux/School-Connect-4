/**
 * dismissTimer — one re-armable "clear this message later" timer.
 *
 * The bug this exists for is boring and everywhere: a panel arms a NEW
 * `setTimeout(() => setMsg(null), 4000)` for every message it shows. Two
 * messages in a row leave the first timer running, so it fires in the middle of
 * the second message and blanks it — the user reads a failure (or a "Copied"
 * tick) for one second and then nothing, with no way to tell what happened.
 *
 *   const timer = useRef<number | null>(null);
 *   rearmTimer(timer, () => setMsg(null), 4000);
 *
 * Nothing to clear on unmount: React 18+ ignores a `setState` on an unmounted
 * component without warning, and every one of these callbacks only clears a
 * message. Panels that DO something on unmount keep their own cleanup.
 */
export function rearmTimer(
  holder: { current: number | null },
  clear: () => void,
  ms: number,
): void {
  // `setTimeout` (not `window.setTimeout`) so the helper also works where the
  // component is imported outside a browser — a Node-run unit test, or a
  // service worker bundle. Both exist in a browser; only one exists in Node.
  if (holder.current !== null) clearTimeout(holder.current);
  holder.current = setTimeout(clear, ms) as unknown as number;
}
