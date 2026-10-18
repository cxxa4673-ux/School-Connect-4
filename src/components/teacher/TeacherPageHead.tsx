import React from 'react';
import type { TeacherTab } from './TeacherPortalShell';

interface Counts {
  batches: number;
  students: number;
  questions: number;
  tests: number;
  doubts: number;
  listings: number;
}

interface TeacherPageHeadProps {
  tab: TeacherTab;
  institutionName: string;
  counts: Counts;
  /**
   * The template's page-head action (its Assignments page carries a "Create
   * assignment" button beside the title). Optional, because only the screens
   * with a single obvious next action have one.
   */
  actions?: React.ReactNode;
}

const copy = (
  tab: TeacherTab,
  institutionName: string,
  counts: Counts,
): { eyebrow: string; title: React.ReactNode; lede: string } => {
  const campus = institutionName || 'Independent faculty';
  switch (tab) {
    case 'batches':
      return {
        // The template's classes.html opens with a factual eyebrow
        // ("Autumn term · 7 classes · 158 students"), not a section label.
        eyebrow:
          counts.batches === 0
            ? `Teaching · ${campus}`
            : `${campus} · ${counts.batches} batch${
                counts.batches === 1 ? '' : 'es'
              } · ${counts.students} student${counts.students === 1 ? '' : 's'}`,
        title: (
          <>
            My <em>batches</em>.
          </>
        ),
        lede:
          counts.batches === 0
            ? 'No batch is assigned to you yet. When an institution admin adds your School-Connect ID to a batch, it lands here with its students.'
            : `${counts.batches} batch${counts.batches === 1 ? '' : 'es'} and ${counts.students} student${
                counts.students === 1 ? '' : 's'
              }. Averages come straight from the gradebook — every card opens its own gradebook, plans and report.`,
      };
    case 'performance':
      return {
        eyebrow: 'Reports · Term to date',
        title: (
          <>
            Class <em>performance</em>.
          </>
        ),
        lede:
          counts.batches === 0
            ? 'No batch is assigned to you yet, so there is nothing to report on. Marks appear here as soon as your students sit a paper.'
            : `How ${counts.students} student${counts.students === 1 ? '' : 's'} across ${
                counts.batches
              } batch${counts.batches === 1 ? '' : 'es'} are spread, who is flying and who needs a conversation. Figures come straight from the gradebook.`,
      };
    case 'create-test':
      return {
        eyebrow: 'Classroom tests · Compose',
        title: (
          <>
            Create a <em>test</em>.
          </>
        ),
        lede:
          counts.tests === 0
            ? 'Pick questions from your own bank, set the duration and marks, and publish the first paper to Test Series.'
            : `${counts.tests} test${counts.tests === 1 ? '' : 's'} published. Compose a new paper or manage the ones already live.`,
      };
    case 'gradebook':
      return {
        eyebrow: `Marks · ${campus}`,
        title: (
          <>
            The <em>gradebook</em>.
          </>
        ),
        lede:
          counts.tests === 0
            ? 'Marks appear once your students submit one of your tests. Every cell is a real recorded attempt — nothing is typed in by hand.'
            : 'Every column is one of your tests, every row a student on the batch. A dash means that test was not attempted; it is not a zero.',
      };
    case 'attendance':
      return {
        eyebrow: `Register · ${campus}`,
        title: (
          <>
            Attendance <em>register</em>.
          </>
        ),
        lede: 'Pick a batch and a date, then mark the room. The register is kept against your account on this device; nothing is pre-filled.',
      };
    case 'assignments':
      return {
        eyebrow: `Coursework · ${campus}`,
        title: (
          <>
            <em>Assignments</em> &amp; rubric.
          </>
        ),
        lede: 'Set coursework for a batch, give it a rubric, and mark each student. Progress is counted from the marking sheet, never assumed.',
      };
    case 'doubts':
      return {
        eyebrow: 'Student doubts · Reply queue',
        title: (
          <>
            Student <em>doubts</em>.
          </>
        ),
        lede:
          counts.doubts === 0
            ? 'Nothing waiting. When a student sends a doubt it appears here with their latest message, oldest first.'
            : `${counts.doubts} open thread${counts.doubts === 1 ? '' : 's'}. Every reply is one less student stuck on a question.`,
      };
    case 'marketplace':
      return {
        eyebrow: 'Content marketplace · Your listings',
        title: (
          <>
            Your <em>marketplace</em>.
          </>
        ),
        lede:
          counts.listings === 0
            ? 'Publish notes, books or previous-year papers and sell them to students across School-Connect.'
            : `${counts.listings} listing${counts.listings === 1 ? '' : 's'} live. Edit the price, withdraw a resource or publish something new.`,
      };
    default:
      return { eyebrow: campus, title: 'Teaching desk.', lede: '' };
  }
};

const TeacherPageHead: React.FC<TeacherPageHeadProps> = ({ tab, institutionName, counts, actions }) => {
  const { eyebrow, title, lede } = copy(tab, institutionName, counts);
  return (
    <section className="page-head" aria-labelledby="page-title">
      <div className="page-head-text">
        <p className="eyebrow">{eyebrow}</p>
        <h1 id="page-title">{title}</h1>
        <p className="lede">{lede}</p>
      </div>
      {actions && <div className="page-head-actions">{actions}</div>}
    </section>
  );
};

export default TeacherPageHead;
