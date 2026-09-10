import { beforeEach, describe, expect, it } from 'vitest';
import {
  addCustomLevel,
  addCustomSubject,
  clearCustomOptions,
  deriveLevels,
  deriveSubjects,
  loadCustomOptions,
  loadLastSelection,
  saveLastSelection,
} from '../studyToolOptions';

/**
 * The Subject and Level dropdowns must follow the STUDENT: their profile, their
 * syllabus, and whatever they add themselves. These tests pin that down — and
 * pin down that nothing is hardcoded (an empty profile yields an empty list,
 * not a default "Physics / Class 12" list).
 */

/** A tiny in-memory localStorage so persistence can be tested in node. */
class MemoryStorage {
  private map = new Map<string, string>();
  getItem(key: string) {
    return this.map.has(key) ? (this.map.get(key) as string) : null;
  }
  setItem(key: string, value: string) {
    this.map.set(key, String(value));
  }
  removeItem(key: string) {
    this.map.delete(key);
  }
  clear() {
    this.map.clear();
  }
}

beforeEach(() => {
  (globalThis as any).localStorage = new MemoryStorage();
});

describe('deriveSubjects', () => {
  it('returns nothing at all when the app knows nothing about the student', () => {
    expect(deriveSubjects({})).toEqual([]);
  });

  it('merges profile subjects, syllabus subjects and custom ones', () => {
    const list = deriveSubjects(
      { profileSubjects: ['Physics', 'Chemistry'], syllabusSubjects: ['Chemistry', 'Mathematics'] },
      ['Computer Science']
    );
    expect(list).toEqual(['Physics', 'Chemistry', 'Mathematics', 'Computer Science']);
  });

  it('de-duplicates case-insensitively and keeps the first spelling', () => {
    const list = deriveSubjects({ profileSubjects: ['physics'], syllabusSubjects: ['Physics', 'PHYSICS'] }, ['physics']);
    expect(list).toEqual(['physics']);
  });

  it('picks up subjects the student has been tested on and questions on file', () => {
    // A new account often has an empty syllabus but a real test history.
    const list = deriveSubjects({
      attemptSubjects: ['Physics', 'Chemistry'],
      questionSubjects: ['Chemistry', 'Mathematics'],
    });
    expect(list).toEqual(['Physics', 'Chemistry', 'Mathematics']);
  });

  it('prefers the teacher’s own subject, then the profile list', () => {
    const list = deriveSubjects({ profileSubject: 'Biology', profileSubjects: ['Physics'] });
    expect(list[0]).toBe('Biology');
  });

  it('drops blanks and over-long junk', () => {
    const list = deriveSubjects({ profileSubjects: ['', '   ', undefined, null, 'x'.repeat(200)] });
    expect(list).toHaveLength(1);
    expect(list[0]).toHaveLength(40);
  });
});

describe('deriveLevels', () => {
  it('puts the student’s class first, then their exam', () => {
    expect(deriveLevels({ standardClass: 'Class 12', targetExam: 'JEE Main' })).toEqual(['Class 12', 'JEE Main']);
  });

  it('adds classes the syllabus is tagged with, then custom ones', () => {
    const list = deriveLevels(
      { standardClass: 'Class 11', targetExam: 'NEET UG', syllabusClasses: ['Class 11', 'Class 12'] },
      ['Dropper Batch']
    );
    expect(list).toEqual(['Class 11', 'NEET UG', 'Class 12', 'Dropper Batch']);
  });

  it('is empty for a profile with no class or exam', () => {
    expect(deriveLevels({})).toEqual([]);
  });
});

describe('custom options persistence', () => {
  it('remembers a subject the student added, per account', () => {
    addCustomSubject('user-1', 'Computer Science');
    addCustomSubject('user-1', 'Physical Education');
    expect(loadCustomOptions('user-1').subjects).toEqual(['Computer Science', 'Physical Education']);
    // A different account must not see them.
    expect(loadCustomOptions('user-2').subjects).toEqual([]);
  });

  it('does not add the same subject twice (case-insensitive)', () => {
    addCustomSubject('user-3', 'Biology');
    expect(addCustomSubject('user-3', 'biology')).toEqual(['Biology']);
  });

  it('remembers levels the same way', () => {
    addCustomLevel('user-4', 'CUET');
    expect(loadCustomOptions('user-4').levels).toEqual(['CUET']);
  });

  it('keeps subjects and levels separate', () => {
    addCustomSubject('user-5', 'Sanskrit');
    expect(loadCustomOptions('user-5').levels).toEqual([]);
  });

  it('can be cleared, and never throws when storage is unavailable', () => {
    addCustomSubject('user-6', 'Zoology');
    clearCustomOptions('user-6');
    expect(loadCustomOptions('user-6').subjects).toEqual([]);

    // Simulate private mode: every storage call throws.
    (globalThis as any).localStorage = {
      getItem() {
        throw new Error('denied');
      },
      setItem() {
        throw new Error('denied');
      },
      removeItem() {
        throw new Error('denied');
      },
    };
    expect(() => addCustomSubject('user-7', 'Botany')).not.toThrow();
    expect(loadCustomOptions('user-7').subjects).toEqual([]);
  });
});

describe('remembering the last selection', () => {
  it('round-trips the tool / language / count per account', () => {
    saveLastSelection('user-a', { toolId: 'quiz', language: 'hindi', count: 10 });
    expect(loadLastSelection('user-a')).toEqual({ toolId: 'quiz', language: 'hindi', count: 10 });
    expect(loadLastSelection('user-b')).toEqual({});
  });

  it('returns an empty object for a new account', () => {
    expect(loadLastSelection('brand-new')).toEqual({});
  });

  it('never throws when storage is unavailable', () => {
    (globalThis as any).localStorage = {
      getItem() {
        throw new Error('denied');
      },
      setItem() {
        throw new Error('denied');
      },
      removeItem() {
        throw new Error('denied');
      },
    };
    expect(() => saveLastSelection('user-c', { toolId: 'notes' })).not.toThrow();
    expect(loadLastSelection('user-c')).toEqual({});
  });
});
