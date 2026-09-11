/**
 * Clipboard copy that actually reports the truth.
 *
 * `navigator.clipboard.writeText` rejects (or does not exist at all) in
 * insecure contexts, older WebViews and some mobile browsers. Several buttons
 * used to call it fire-and-forget and flip to "Copied!" regardless — the user
 * pasted nothing. This helper tries the async API first, falls back to a
 * hidden textarea + execCommand, and returns whether ANY strategy worked so
 * the UI can show an honest state.
 */
export async function copyText(value: string): Promise<boolean> {
  const text = value ?? '';
  if (typeof navigator !== 'undefined' && navigator.clipboard && (typeof window === 'undefined' || window.isSecureContext !== false)) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fall through to the legacy path
    }
  }
  try {
    if (typeof document === 'undefined') return false;
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}
