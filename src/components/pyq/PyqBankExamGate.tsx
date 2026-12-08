import { Button } from '../ui/Button';
import React, { useMemo } from 'react';
import { ArrowRight, BookOpen, Compass } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { StudentNavigationPortal } from '../layout/studentMobile/StudentNavigationPortal';
import { canSelectExam } from '../../lib/trackRules';
import { useIsMobilePortal } from '../layout/studentMobile/useIsMobilePortal';

/**
 * PYQ Bank, for an account that has no exam track yet.
 *
 * `trackRules.seesPYQ` refuses the PYQ view to a student with no prep exam
 * (school-only accounts, and Class 1–8 where there is no entrance track). The
 * route guard then sent them to `ROLE_HOME` — the dashboard — with no
 * explanation, so tapping "PYQ" looked like the button was wired to the
 * dashboard. On a phone that silent bounce is the whole complaint.
 *
 * This screen is the honest half: the phone design's frame, what the bank needs,
 * and the real way to get there — pick one of the catalogue's exams (the same
 * `enrollExam` the exam pill uses) or, for a junior account, open the board
 * material that actually exists for their class.
 *
 * Desktop behaviour is untouched: the desktop route still redirects, because
 * this screen is phone-only (`useIsMobilePortal`).
 */
export function PyqBankExamGate() {
  const { currentUser, availableExams, enrollExam, setCurrentExam, setCurrentView } = useApp();
  const isPhone = useIsMobilePortal();
  const canPickExam = canSelectExam(currentUser?.standardClass);
  const exams = useMemo(() => Array.from(new Set(availableExams || [])), [availableExams]);

  if (!isPhone) return null;

  return (
    <StudentNavigationPortal title="PYQ Bank" active="pyq">
      <div className="smp-page">
        <div className="smp-stack flex flex-col">
          <section className="smp-card smp-card--pad" aria-label="PYQ bank needs an exam">
            <p className="smp-eyebrow text-smp-brand">Previous year questions</p>
            <h1 className="mt-0.5 text-lg font-extrabold leading-tight text-smp-ink">
              {canPickExam ? 'Pick your exam to open the PYQ bank' : 'PYQ Bank is for Class 9–12 & dropper exams'}
            </h1>
            <p className="mt-1 text-xs text-smp-ink3">
              {canPickExam
                ? 'PYQs are exam papers — JEE Main, NEET UG, WBJEE, CBSE boards and the rest. Choose the exam you are preparing for and its papers, chapters and years appear here.'
                : 'Your class has no entrance-exam track, so there are no PYQs to show. Your NCERT books, chapter practice and board material are in Study.'}
            </p>
          </section>

          {canPickExam ? (
            <section className="smp-card smp-card--pad" aria-label="Choose an exam">
              <p className="smp-eyebrow text-smp-ink3">Your exam</p>
              <div className="mt-1.5 flex flex-col gap-2">
                {exams.map((exam) => (
                  <Button
                    key={exam}
                    type="button"
                    variant="secondary"
                    className="smp-btn smp-btn--outline smp-btn--block justify-between"
                    onClick={() => {
                      enrollExam(exam);
                      setCurrentExam(exam);
                      setCurrentView('pyq');
                    }}
                  >
                    <span>{exam}</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </Button>
                ))}
                {!exams.length && (
                  <p className="text-xs text-smp-ink3" role="status">
                    The exam catalogue is not available on this device yet.
                  </p>
                )}
              </div>
            </section>
          ) : (
            <Button
              type="button"
              variant="primary"
              className="smp-btn smp-btn--primary smp-btn--block"
              onClick={() => setCurrentView('study')}
            >
              <BookOpen size={15} aria-hidden="true" /> Open Study material
            </Button>
          )}

          <div className="flex flex-col gap-2">
            <Button
              type="button"
              variant="secondary"
              className="smp-btn smp-btn--outline smp-btn--block"
              onClick={() => setCurrentView('test-series')}
            >
              <Compass size={15} aria-hidden="true" /> Browse test series instead
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="smp-btn smp-btn--ghost smp-btn--block"
              onClick={() => setCurrentView('dashboard')}
            >
              Back to dashboard
            </Button>
          </div>
        </div>
      </div>
    </StudentNavigationPortal>
  );
}

export default PyqBankExamGate;
