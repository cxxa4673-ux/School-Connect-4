/**
 * Published curriculum ↔ this student's own progress.
 *
 * The curriculum is shared: a teacher/admin publishes a chapter and every
 * student of that class/exam must receive it. The progress is private: which
 * topics a student already ticked must survive that publish. Getting either
 * half wrong is a data bug — a student's completed work disappearing, or a
 * whole class being marked done by the author's own screen.
 */
import { describe, expect, it } from 'vitest';
import { hydrateSyllabusChapter, mergePublishedSyllabus } from '../syllabusHydration';
import type { SyllabusChapter } from '../../types';

const localChapter = (over: Partial<SyllabusChapter> = {}): SyllabusChapter => ({
  id: 'ch_bio_cell',
  subject: 'Biology',
  name: 'Cell: The Unit of Life',
  standardClass: 'Class 9',
  weightagePercent: 5,
  expectedQuestions: 1,
  status: 'In Progress',
  isHighYield: false,
  formulaSheetAvailable: true,
  targetExam: 'Boards',
  topics: [
    { id: 't1', name: 'Prokaryotic Cells', completed: true, difficulty: 'Easy', weightageLevel: 'Medium' },
    { id: 't2', name: 'Eukaryotic Cells', completed: false, difficulty: 'Medium', weightageLevel: 'Medium' },
  ],
  ...over,
});

describe('hydrateSyllabusChapter', () => {
  it('reads a snake_case row written by the studio', () => {
    const chapter = hydrateSyllabusChapter({
      id: 'ch_phy_optics',
      subject: 'Physics',
      name: 'Ray Optics',
      standard_class: 'Class 12',
      target_exam: 'JEE Main',
      exams: ['JEE Main', 'WBJEE'],
      weightage_percent: 8,
      expected_questions: 2,
      is_high_yield: true,
      topics: [{ id: 't1', name: 'Reflection', difficulty: 'Easy' }],
    });
    expect(chapter).toMatchObject({
      id: 'ch_phy_optics',
      standardClass: 'Class 12',
      exams: ['JEE Main', 'WBJEE'],
      weightagePercent: 8,
      isHighYield: true,
    });
  });

  it('reads the in/reduced/out pill back for every topic', () => {
    const chapter = hydrateSyllabusChapter({
      id: 'ch_phy_optics',
      subject: 'Physics',
      name: 'Ray Optics',
      standard_class: 'Class 12',
      topics: [
        { id: 't1', name: 'Reflection', syllabusStatus: 'reduced' },
        { id: 't2', name: 'Van de Graaff Generator', syllabusStatus: 'out' },
        { id: 't3', name: 'Lenses' },
      ],
    });
    expect(chapter?.topics.map((t) => t.syllabusStatus)).toEqual(['reduced', 'out', 'in']);
  });

  it('still reads a pre-047 row that has only target_exam', () => {
    const chapter = hydrateSyllabusChapter({
      id: 'ch_x',
      subject: 'Physics',
      name: 'Optics',
      standard_class: 'Class 12',
      target_exam: 'NEET UG',
      topics: [{ id: 't1', name: 'Lenses' }],
    });
    expect(chapter?.exams).toEqual(['NEET UG']);
  });

  it('never imports a topic as completed — that is the student\'s own record', () => {
    const chapter = hydrateSyllabusChapter({
      id: 'ch_x',
      subject: 'Physics',
      name: 'Optics',
      standard_class: 'Class 12',
      topics: [{ id: 't1', name: 'Lenses', completed: true }],
    });
    expect(chapter?.topics[0].completed).toBe(false);
  });

  it('drops a row it cannot understand instead of guessing', () => {
    expect(hydrateSyllabusChapter({ id: 'x' })).toBeNull();
    expect(hydrateSyllabusChapter({ id: 'x', subject: 'Economics', name: 'Demand', topics: [{ name: 'a' }] })?.subject).toBe('Economics');
    expect(hydrateSyllabusChapter({ id: 'x', subject: 'Physics', name: 'Optics', topics: [] })?.topics).toEqual([]);
    expect(hydrateSyllabusChapter({ id: 'e', subject: 'English', name: 'Reading', topics: [] })?.subject).toBe('English');
  });

  it('hydrates junior/middle class Science chapters', () => {
    const chapter = hydrateSyllabusChapter({
      id: 'ch_sci_light',
      subject: 'Science',
      name: 'Light — Reflection and Refraction',
      standard_class: 'Class 10',
      target_exam: 'CBSE Class 10',
      topics: [{ id: 't1', name: 'Spherical Mirrors' }],
    });
    expect(chapter?.subject).toBe('Science');
    expect(chapter?.standardClass).toBe('Class 10');
  });
});

describe('mergePublishedSyllabus', () => {
  it('keeps the student\'s ticks when the chapter is re-published', () => {
    const published = localChapter({
      topics: [
        { id: 't1', name: 'Prokaryotic Cells', completed: false, difficulty: 'Easy', weightageLevel: 'Medium' },
        { id: 't2', name: 'Eukaryotic Cells', completed: false, difficulty: 'Medium', weightageLevel: 'Medium' },
        { id: 't3', name: 'Cell Organelles', completed: false, difficulty: 'Medium', weightageLevel: 'Medium' },
      ],
    });
    const merged = mergePublishedSyllabus([localChapter()], [published]);
    expect(merged[0].topics.map((t) => t.completed)).toEqual([true, false, false]);
    expect(merged[0].status).toBe('In Progress');
  });

  it('matches progress by topic NAME when a re-publish re-keyed the ids', () => {
    const published = localChapter({
      topics: [
        { id: 'new-key-1', name: 'Prokaryotic Cells', completed: false, difficulty: 'Easy', weightageLevel: 'Medium' },
      ],
    });
    const merged = mergePublishedSyllabus([localChapter()], [published]);
    expect(merged[0].topics[0].completed).toBe(true);
    expect(merged[0].status).toBe('Completed');
  });

  it('adds a brand-new published chapter the student has never seen', () => {
    const fresh = localChapter({ id: 'ch_new', name: 'Tissues', topics: [{ id: 'n1', name: 'Meristem', completed: false, difficulty: 'Easy', weightageLevel: 'Low' }] });
    const merged = mergePublishedSyllabus([localChapter()], [fresh]);
    expect(merged.map((c) => c.id)).toEqual(['ch_new']);
    expect(merged[0].topics[0].completed).toBe(false);
  });
});
