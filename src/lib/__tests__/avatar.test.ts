/**
 * Regression test for blank-avatar image requests.
 *
 * `mapProfileRow()` returns `avatar: ''` for any profile row without an avatar
 * (a fresh Google account, for instance), and every `<img src={...}>` in the app
 * chrome — navbar, mobile nav, sidebar, chat, profile modal — then rendered
 * `src=""`. The browser treats that as "the current URL", so each avatar issued
 * a full document request; React warns about it too.
 */
import { describe, it, expect } from 'vitest';
import { avatarSrc } from '../avatar';

describe('avatarSrc', () => {
  it('omits the attribute for every blank-ish value', () => {
    expect(avatarSrc('')).toBeUndefined();
    expect(avatarSrc('   ')).toBeUndefined();
    expect(avatarSrc(null)).toBeUndefined();
    expect(avatarSrc(undefined)).toBeUndefined();
  });

  it('keeps usable URLs', () => {
    expect(avatarSrc('https://x.test/a.png')).toBe('https://x.test/a.png');
    expect(avatarSrc(' http://x.test/a.png ')).toBe('http://x.test/a.png');
    expect(avatarSrc('/local/avatar.png')).toBe('/local/avatar.png');
    expect(avatarSrc('blob:np/xyz')).toBe('blob:np/xyz');
    expect(avatarSrc('data:image/png;base64,AAA')).toBe('data:image/png;base64,AAA');
  });

  it('drops schemes that are not images (row was hand-edited elsewhere)', () => {
    expect(avatarSrc('javascript:alert(1)')).toBeUndefined();
    expect(avatarSrc('data:text/html,<script>1</script>')).toBeUndefined();
    expect(avatarSrc('not a url')).toBeUndefined();
  });
});

describe('no avatar <img> can receive a raw, possibly-empty value', () => {
  const files = [
    'src/components/layout/Navbar.tsx',
    'src/components/layout/MobileBottomNavigation.tsx',
    'src/components/layout/Sidebar.tsx',
    'src/components/modals/ProfileModal.tsx',
    'src/components/chat/DoubtChatSystem.tsx',
    'src/components/dashboard/TeacherDashboard.tsx',
  ];

  it('wraps every object-valued avatar in avatarSrc()', () => {
    const fs = require('node:fs') as typeof import('node:fs');
    const path = require('node:path') as typeof import('node:path');
    for (const file of files) {
      const text = fs.readFileSync(path.join(process.cwd(), file), 'utf8');
      const raw = text.match(/src=\{[^}\n]*\.avatar\}/g) || [];
      expect(raw, `unwrapped avatar src in ${file}: ${raw.join(', ')}`).toEqual([]);
    }
  });

  it('never writes a literal empty src in these components', () => {
    const fs = require('node:fs') as typeof import('node:fs');
    const path = require('node:path') as typeof import('node:path');
    for (const file of files) {
      const text = fs.readFileSync(path.join(process.cwd(), file), 'utf8');
      expect(/src=\{?\s*["']{2}\s*\}?/.test(text), `empty src in ${file}`).toBe(false);
    }
  });
});
