import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import physics from '../../../data/study-content/physics.json';
import chemistry from '../../../data/study-content/chemistry.json';
import mathematics from '../../../data/study-content/mathematics.json';
import biology from '../../../data/study-content/biology.json';
import type { ChapterKnowledge } from '../../data/chapterKnowledge';
import {
  buildChapterResources,
  findChapterKnowledge,
  knowledgeIdOfResource,
  knowledgeOutlineText,
  knowledgeToOutline,
  normalizeChapterKey,
  relatedFormulas,
  structureSolution,
} from '../chapterContent';

const ALL = [...physics, ...chemistry, ...mathematics, ...biology] as ChapterKnowledge[];

const bankQuestions = (file: string): Array<{ id: string; subject: string; chapter: string; explanation: string; tags?: string[]; correctOptionIndex?: number | null }> =>
  JSON.parse(readFileSync(resolve(__dirname, '../../../data/question-banks', file), 'utf8'));

describe('chapter knowledge base (data/study-content)', () => {
  it('ships every subject with complete, well-formed chapter records', () => {
    const subjects = new Set(ALL.map((k) => k.subject));
    expect([...subjects].sort()).toEqual(['Biology', 'Chemistry', 'Mathematics', 'Physics']);
    expect(ALL.length).toBeGreaterThanOrEqual(36);

    const ids = new Set<string>();
    for (const k of ALL) {
      expect(ids.has(k.id), `duplicate id ${k.id}`).toBe(false);
      ids.add(k.id);
      expect(k.summary.length, k.id).toBeGreaterThan(80);
      expect((k.map.children || []).length, `${k.id} map branches`).toBeGreaterThanOrEqual(4);
      expect(k.formulas.length, `${k.id} formulas`).toBeGreaterThanOrEqual(4);
      expect(k.notes.length, `${k.id} notes`).toBeGreaterThanOrEqual(3);
      k.notes.forEach((n) => expect(n.points.length, `${k.id} ${n.heading}`).toBeGreaterThanOrEqual(2));
      expect(k.mistakes.length, `${k.id} mistakes`).toBeGreaterThanOrEqual(3);
      expect(k.strategy.length, `${k.id} strategy`).toBeGreaterThanOrEqual(3);
      // Authoring slips ("? No —") must never reach students.
      const blob = JSON.stringify(k);
      expect(blob).not.toMatch(/\? No\b/);
    }
  });

  it('resolves the chapter names used by the shipped question banks (aliases included)', () => {
    expect(findChapterKnowledge(ALL, 'Physics', 'Kinematics')?.id).toBe('phy-motion-straight-line');
    expect(findChapterKnowledge(ALL, 'Physics', 'Ray Optics')?.id).toBe('phy-ray-optics');
    expect(findChapterKnowledge(ALL, 'Physics', 'Units & Measurement')?.id).toBe('phy-units-measurements');
    expect(findChapterKnowledge(ALL, 'Physics', 'Work, Energy & Power')?.id).toBe('phy-work-energy-power');
    expect(findChapterKnowledge(ALL, 'Chemistry', 'GOC')?.id).toBe('chem-goc');
    expect(findChapterKnowledge(ALL, 'Chemistry', 'Acids & Bases')?.id).toBe('chem-equilibrium');
    expect(findChapterKnowledge(ALL, 'Mathematics', 'Definite Integrals & Differential Equations')?.id).toBe('math-integrals');
    expect(findChapterKnowledge(ALL, 'Biology', 'Cell Structure')?.id).toBe('bio-cell-unit-of-life');
    // Subject scoping: "Thermodynamics" exists in both Physics and Chemistry.
    expect(findChapterKnowledge(ALL, 'Physics', 'Thermodynamics')?.id).toBe('phy-thermodynamics');
    expect(findChapterKnowledge(ALL, 'Chemistry', 'Thermodynamics')?.id).toBe('chem-thermodynamics');
    expect(findChapterKnowledge(ALL, 'Physics', 'Some chapter that does not exist')).toBeUndefined();
    expect(normalizeChapterKey('The d- and f-Block Elements')).toBe('d and f block elements');
  });

  it('covers a meaningful share of the chapters in the shipped banks', () => {
    const covered = (file: string) => {
      const qs = bankQuestions(file);
      const chapters = new Map<string, number>();
      qs.forEach((q) => chapters.set(`${q.subject}|${q.chapter}`, (chapters.get(`${q.subject}|${q.chapter}`) || 0) + 1));
      let hit = 0;
      let total = 0;
      chapters.forEach((n, key) => {
        const [subject, chapter] = key.split('|');
        total += n;
        if (findChapterKnowledge(ALL, subject, chapter)) hit += n;
      });
      return hit / total;
    };
    expect(covered('jee-main-pyq.json')).toBeGreaterThan(0.45);
    expect(covered('neet.json')).toBeGreaterThan(0.45);
  });
});

describe('buildChapterResources', () => {
  it('emits guide, notes, formula sheet and concept map for a chapter, in repository shape', () => {
    const k = ALL.find((x) => x.id === 'phy-ray-optics')!;
    const [guide, notes, formulas, map] = buildChapterResources(k);
    expect(guide.contentType).toBe('Guide');
    expect(notes.contentType).toBe('Notes');
    expect(formulas.contentType).toBe('Formula Sheet');
    expect(map.contentType).toBe('Concept Map');
    for (const item of [guide, notes, formulas, map]) {
      expect(item.isBundled).toBe(true);
      expect(item.subject).toBe('Physics');
      expect(item.price).toBe('Free');
      expect((item.sections || []).length).toBeGreaterThan(3);
      expect(item.title).toContain('Ray Optics');
      expect(knowledgeIdOfResource(item)).toBe('phy-ray-optics');
    }
    expect(formulas.sections!.length).toBe(k.formulas.length);
    expect(map.sections!.length).toBe(k.map.children!.length);
  });
});

describe('mind-map outline for the AI', () => {
  it('turns the editorial map into the AI tree shape and a compact text outline', () => {
    const k = ALL.find((x) => x.id === 'chem-coordination')!;
    const outline = knowledgeToOutline(k);
    expect(outline.title).toBe(k.map.label);
    expect(outline.nodes.length).toBe(k.map.children!.length);
    expect(outline.nodes[0].children!.length).toBeGreaterThan(0);
    const text = knowledgeOutlineText(k);
    expect(text.startsWith(k.map.label)).toBe(true);
    expect(text).toContain('- Crystal field theory');
    expect(text.length).toBeLessThanOrEqual(3500);
  });
});

describe('solution helpers', () => {
  it('restructures a plain multi-line explanation into numbered steps with the final answer', () => {
    const plain = 'Time of flight T = 2u/g.\nT = 2 × 20/10 = 4 s.\nSo the stone returns after 4 s.';
    const out = structureSolution(plain, 'Option B — 4 s');
    expect(out).toContain('### Step-by-step solution');
    expect(out).toContain('1. Time of flight');
    expect(out).toContain('3. So the stone');
    expect(out).toContain('**Final answer:** Option B — 4 s');
  });

  it('leaves authored, already-structured solutions untouched', () => {
    const authored = '### Concept\nSomething.\n\n### Solution\n1. Step.\n\n**Final answer:** (a)';
    expect(structureSolution(authored, 'ignored')).toBe(authored);
    expect(structureSolution('', 'x')).toBe('');
  });

  it('picks chapter formulas that share vocabulary with the question', () => {
    const k = ALL.find((x) => x.id === 'phy-gravitation')!;
    const picked = relatedFormulas(k, 'Escape velocity', 'The escape velocity from the Earth is 11.2 km/s…', 3);
    expect(picked[0].name.toLowerCase()).toContain('escape');
  });

  it('ships a detailed structured solution for every question in both banks', () => {
    const neet = bankQuestions('neet.json');
    const jee = bankQuestions('jee-main-pyq.json');
    expect(neet.length).toBe(144);
    // 5 shifts x 75 = 375 minus the 6 questions withheld in
    // data/question-banks/sources/*.json (each one carries a reason in
    // manifest.json: unreconstructable transcription, or options that exist
    // only as images).
    expect(jee.length).toBe(369);
    for (const q of [...neet, ...jee]) {
      expect(q.explanation, q.id).toContain('### Concept');
      expect(q.explanation, q.id).toContain('### Solution');
      expect(q.explanation, q.id).toContain('**Final answer:**');
      expect(q.explanation.length, q.id).toBeGreaterThan(400);
      // The stated final answer must agree with the answer key.
      const m = /\*\*Final answer:\*\*\s*\((\w)\)/.exec(q.explanation);
      if (m && typeof q.correctOptionIndex === 'number') {
        expect(m[1].charCodeAt(0) - 97, q.id).toBe(q.correctOptionIndex);
      }
    }
    expect(neet.every((q) => (q.tags || []).includes('Solution: detailed (School-Connect)'))).toBe(true);
    expect(jee.every((q) => (q.tags || []).includes('Solution: structured (School-Connect)'))).toBe(true);
    // Every NEET question resolves to an NCERT-style chapter name (no "&" variants left from the community set).
    neet.forEach((q) => expect(q.chapter, q.chapter).not.toMatch(/&/));
  });
});
