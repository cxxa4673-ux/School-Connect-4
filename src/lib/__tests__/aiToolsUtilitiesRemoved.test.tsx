/** @vitest-environment jsdom */
/**
 * The three "More AI tools" utilities are gone for EVERY role.
 *
 * Text-to-Speech, Image Generator and Translator used to be cards under the
 * study tools on the AI Tools page — a page every role can open (student,
 * teacher, parent, institution). The owner had them removed from the product
 * outright (2026-10-23), so this suite pins all three layers:
 *
 *   1. the rendered page (both shells, every role) has no such control;
 *   2. the client wrapper exports are gone;
 *   3. the server proxies are gone (nobody can reach them by URL either).
 *
 * Reading a study result aloud through `freeaiTts` is a different feature and
 * must keep working — the last test states that out loud so nobody "cleans up"
 * TTS by deleting the listener too.
 */
import { render, cleanup, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../services/freeaiStudyService', () => ({
  runStudyTool: vi.fn(async () => ({ ok: false, message: 'not used in this test' })),
}));

vi.mock('../../services/freeaiService', () => ({
  freeaiTts: vi.fn(async () => new Blob(['audio'])),
}));

vi.mock('../../context/StudyContext', () => ({
  useStudy: () => ({ addFlashcard: vi.fn(() => ({ id: 'card-1' })) }),
}));

/** Every role this page is reachable from, with the profile shape AIStudyTools reads. */
const ROLES = ['student', 'teacher', 'parent', 'institution_admin'] as const;

let activeRole: (typeof ROLES)[number] = 'student';
vi.mock('../../context/AppContext', () => ({
  useApp: () => ({
    currentUser: {
      id: `${activeRole}-1`,
      name: 'Role Check',
      role: activeRole,
      standardClass: 'Class 11',
      targetExam: 'JEE Main',
    },
    syllabus: [{ subject: 'Physics', standardClass: 'Class 11' }],
    testAttempts: [],
    questions: [{ subject: 'Mathematics' }],
  }),
}));

import { AITools } from '../../components/ai/AITools';
import { AITools as AIToolsDesk } from '../../components/ai/AIToolsDesk';

const READ = (rel: string) => readFileSync(resolve(process.cwd(), rel), 'utf8');
const REMOVED = ['Text-to-Speech', 'Image Generator', 'Translator', 'More AI tools'];

beforeEach(() => {
  if (typeof window !== 'undefined' && typeof window.matchMedia !== 'function') {
    (window as any).matchMedia = (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    });
  }
  (window as any).HTMLMediaElement.prototype.play = vi.fn(() => Promise.resolve());
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ ok: true, json: async () => ({ providers: [] }) }) as unknown as Response)
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('AI Tools page — the three utility cards are gone for every role', () => {
  for (const shell of ['mobile', 'desk'] as const) {
    for (const role of ROLES) {
      it(`${shell} shell, role=${role}: no TTS / image / translate control`, () => {
        activeRole = role;
        const Page = shell === 'desk' ? AIToolsDesk : AITools;
        const { container } = render(<Page />);
        const text = (container.textContent || '').replace(/\s+/g, ' ');

        for (const label of REMOVED) {
          expect(text, `${label} must not render for ${role}`).not.toContain(label);
        }
        // …and the utilities' inputs/buttons are gone, not just their headings.
        expect(screen.queryByLabelText('Text to read aloud')).toBeNull();
        expect(screen.queryByLabelText('Describe the image')).toBeNull();
        expect(screen.queryByLabelText('Text to translate')).toBeNull();
        expect(screen.queryByLabelText('Translate to')).toBeNull();
        // The three utilities were the only page-level textareas; the study
        // tools' own topic box (if rendered) is the only one left, and it must
        // not carry any of the utilities' labels.
        for (const box of Array.from(container.querySelectorAll('textarea'))) {
          const label = (box.getAttribute('aria-label') || '').toLowerCase();
          expect(label).not.toMatch(/read aloud|describe the image|translate/);
        }

        // The page is still the study tools surface — this is a removal, not a blank page.
        expect(text).toContain('AI Tools');
        expect(container.querySelectorAll('button').length).toBeGreaterThan(0);
      });
    }
  }
});

describe('source guards — the removal is complete, not just hidden', () => {
  it('neither shell mentions the removed tools', () => {
    for (const rel of ['src/components/ai/AITools.tsx', 'src/components/ai/AIToolsDesk.tsx']) {
      const source = READ(rel);
      // Comments may explain the removal; CODE must not mention it at all.
      const codeOnly = source
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/^\s*\/\/.*$/gm, '');
      expect(codeOnly, `${rel} still imports a removed wrapper`).not.toMatch(/freeaiImage|freeaiTranslate/);
      expect(codeOnly, `${rel} still renders a removed card`).not.toMatch(
        /Image Generator|Translator|More AI tools|Text-to-Speech/
      );
    }
  });

  it('the client wrapper no longer exports image / translate helpers', () => {
    const source = READ('src/services/freeaiService.ts');
    expect(source).not.toMatch(/export async function freeaiImage/);
    expect(source).not.toMatch(/export async function freeaiTranslate/);
    expect(source).not.toMatch(/api\/freeai\/(image|translate)/);
    expect(source).toMatch(/export async function freeaiTts/);
  });

  it('the server no longer serves /api/freeai/image or /api/freeai/translate', () => {
    const source = READ('server.ts');
    expect(source).not.toMatch(/app\.post\('\/api\/freeai\/image'/);
    expect(source).not.toMatch(/app\.post\('\/api\/freeai\/translate'/);
    // TTS stays: the study tools read a generated answer aloud with it.
    expect(source).toMatch(/app\.post\('\/api\/freeai\/tts'/);
  });

  it('reading a study result aloud still exists (do not delete freeaiTts with the card)', () => {
    const source = READ('src/components/ai/AIStudyTools.tsx');
    expect(source).toContain("import { freeaiTts } from '../../services/freeaiService'");
    expect(source).toMatch(/freeaiTts\(/);
  });
});
