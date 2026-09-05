/**
 * Avatar `src` sanitiser.
 *
 * A React `<img src="" />` is not "no image": the browser resolves the empty
 * string against the current URL and re-downloads the whole page for every
 * avatar on screen (Navbar, mobile nav, sidebar, chat, profile modal). A
 * Supabase profile with an empty `avatar` column hits exactly that path, and it
 * was visible as a React warning in the test output.
 *
 * Returning `undefined` omits the attribute, so the alt text shows instead —
 * which is a better fallback than a network round-trip for the document.
 */
export function avatarSrc(avatar?: string | null): string | undefined {
  const value = typeof avatar === 'string' ? avatar.trim() : '';
  if (!value) return undefined;
  // Anything that is not a real URL is useless here and could be an injected
  // `javascript:`/`data:` value from a hand-edited row.
  if (!/^(https?:\/\/|\/|blob:|data:image\/)/i.test(value)) return undefined;
  return value;
}
