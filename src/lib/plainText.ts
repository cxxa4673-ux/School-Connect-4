/**
 * Plain-text input hygiene.
 *
 * React escapes everything it renders, so a title containing
 * `<img src=x onerror=alert(1)>` is NOT an XSS hole here — the audit confirmed
 * the markup never reaches innerHTML. What it does do is store raw markup in a
 * field meant for human prose, so students see the literal tag text in a listing
 * title and every "year"/"subject" filter carries junk.
 *
 * Stripping at the publish boundary (rather than escaping) is deliberate:
 * escaping would store `&lt;img…&gt;`, which renders as visible entity text and
 * is worse. Removing the tag syntax leaves the author's actual words.
 */

/**
 * Remove HTML/XML tag syntax and collapse the whitespace the removal leaves
 * behind. Non-markup text passes through untouched.
 *
 *   stripMarkup('Rotational Motion <b>Sheet</b>')  -> 'Rotational Motion Sheet'
 *   stripMarkup('<img src=x onerror=alert(1)>Hi')  -> 'Hi'
 *   stripMarkup('Normal title')                    -> 'Normal title'
 */
export function stripMarkup(value: string): string {
  return String(value ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&[a-z]+;|&#\d+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** True when the raw value carried markup that stripMarkup() would remove. */
export function hasMarkup(value: string): boolean {
  const raw = String(value ?? '');
  return stripMarkup(raw) !== raw.trim();
}
