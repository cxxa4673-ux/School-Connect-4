/**
 * The diagram-link contract behind `questions.image_url`.
 *
 * The admin's real workflow is to keep the figure in their own Google Drive,
 * set it to "Anyone with the link can view", and paste Drive's ordinary Share
 * link into the question form. That link is an HTML viewer page and cannot be
 * an `<img src>`, so `normalizeQuestionImageUrl` rewrites it to the
 * direct-view form. The server stores the normalized form and the client
 * preview runs the same function, so both must agree exactly — that shared
 * behaviour is what these tests pin.
 *
 * `isSafeImageUrl` is the security half of the same contract: the value ends
 * up in an `<img src>` on every student screen, so a `javascript:`/`data:`
 * URL pasted into the form must be rejected, never stored.
 */
import { describe, expect, it } from 'vitest';
import { isSafeImageUrl, normalizeQuestionImageUrl } from '../imageUrl';

const ID = '1aBcD_eFgHiJkLmNoPqRsTuVwXyZ-0123456789';
const DIRECT = `https://drive.google.com/uc?export=view&id=${ID}`;

describe('normalizeQuestionImageUrl — Google Drive share links', () => {
  it('rewrites the /file/d/<id>/view Share link', () => {
    expect(normalizeQuestionImageUrl(`https://drive.google.com/file/d/${ID}/view?usp=sharing`)).toBe(DIRECT);
  });

  it('rewrites /edit and /preview too, not only /view', () => {
    expect(normalizeQuestionImageUrl(`https://drive.google.com/file/d/${ID}/edit?usp=drive_link`)).toBe(DIRECT);
    expect(normalizeQuestionImageUrl(`https://drive.google.com/file/d/${ID}/preview`)).toBe(DIRECT);
  });

  it('rewrites the open?id= form', () => {
    expect(normalizeQuestionImageUrl(`https://drive.google.com/open?id=${ID}`)).toBe(DIRECT);
  });

  it('is idempotent — a link that is already direct stays as it is', () => {
    expect(normalizeQuestionImageUrl(DIRECT)).toBe(DIRECT);
  });

  it('drops a query string after the id (Drive ignores it, the id must stay clean)', () => {
    expect(normalizeQuestionImageUrl(`https://drive.google.com/open?id=${ID}&resourcekey=abc`)).toBe(DIRECT);
  });

  it('leaves drive.usercontent.google.com alone — that host already renders', () => {
    const url = `https://drive.usercontent.google.com/uc?export=view&id=${ID}`;
    expect(normalizeQuestionImageUrl(url)).toBe(url);
  });

  it('normalizes the http:// form too (older Share dialogs hand out http)', () => {
    expect(normalizeQuestionImageUrl(`http://drive.google.com/file/d/${ID}/view`)).toBe(DIRECT);
  });

  it('trims surrounding whitespace an admin pastes with a stray newline', () => {
    expect(normalizeQuestionImageUrl(`  https://drive.google.com/file/d/${ID}/view?usp=sharing\n`)).toBe(DIRECT);
  });

  it('returns an empty string for empty/null/undefined rather than throwing', () => {
    expect(normalizeQuestionImageUrl('')).toBe('');
    expect(normalizeQuestionImageUrl('   ')).toBe('');
    expect(normalizeQuestionImageUrl(undefined)).toBe('');
    expect(normalizeQuestionImageUrl(null)).toBe('');
  });
});

describe('normalizeQuestionImageUrl — non-Drive hosts pass through', () => {
  it('leaves any other absolute URL untouched (the field is not Drive-only)', () => {
    for (const url of [
      'https://upload.wikimedia.org/wikipedia/commons/e/e0/Billiard_ball.svg',
      'https://raw.githubusercontent.com/some/repo/main/figures/q12.png',
      'http://10.0.0.5/diagrams/circuit.png',
    ]) {
      expect(normalizeQuestionImageUrl(url)).toBe(url);
    }
  });
});

describe('isSafeImageUrl — only http(s) reaches an <img src>', () => {
  it('accepts http and https', () => {
    expect(isSafeImageUrl(DIRECT)).toBe(true);
    expect(isSafeImageUrl('http://example.com/a.png')).toBe(true);
  });

  it('treats empty/omitted as fine — the field is optional', () => {
    expect(isSafeImageUrl('')).toBe(true);
  });

  it('rejects the schemes that would execute or bloat', () => {
    for (const url of [
      'javascript:alert(1)',
      'JaVaScRiPt:document.location=1',
      'data:image/png;base64,AAAA',
      'file:///etc/passwd',
      '//cdn.example.com/a.png',
      'Drive share link pasted as text',
    ]) {
      expect(isSafeImageUrl(url)).toBe(false);
    }
  });
});
