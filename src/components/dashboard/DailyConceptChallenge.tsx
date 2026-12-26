/**
 * DAILY CHALLENGE — the design's one-question quiz card.
 *
 * "⚡ Daily Challenge · +50 XP — Quick <exam> Concept Check — Live" with the
 * question of the day and four options; a correct answer turns the badge to
 * "Claimed ✓" and adds +50 XP to the student's daily-challenge balance, a
 * wrong one reveals the right option. The question is date-seeded from the
 * student's own question bank (same question all day, rotates at midnight,
 * filtered to the exam they are preparing for when the bank supports it), so
 * the card always carries a real question — the v4 preview showed one fixed
 * physics line, which this deliberately does not hard-code.
 */
import React from 'react';
import { useApp } from '../../context/AppContext';
import { conceptQuizState, claimConceptQuiz } from '../../lib/dailyChallenges';
import { localDayKey } from '../../lib/activity';
import { notificationService } from '../../services/notificationService';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { Button } from '../ui/Button';
import { MOBILE_TONES } from '../mobile/MobileLayout';

const seedOf = (day: string): number => {
  let hash = 2166136261;
  for (let i = 0; i < day.length; i += 1) {
    hash ^= day.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
};

export const DailyConceptChallenge: React.FC = () => {
  const { currentUser, questions } = useApp();
  const isMobile = useIsMobileViewport();
  const day = localDayKey(new Date());

  const question = React.useMemo(() => {
    const bank = (questions || []).filter(
      (q) =>
        q.questionType === 'single_correct' &&
        Array.isArray(q.options) &&
        q.options.length >= 2 &&
        q.options.length <= 4 &&
        Number.isInteger(q.correctOptionIndex) &&
        q.correctOptionIndex >= 0 &&
        q.correctOptionIndex < q.options.length,
    );
    if (!bank.length) return null;
    const exam = currentUser?.targetExam;
    const scoped = exam ? bank.filter((q) => q.examType === exam) : [];
    const pool = scoped.length >= 8 ? scoped : bank;
    return pool[seedOf(day) % pool.length];
  }, [questions, currentUser?.targetExam, day]);

  const [choice, setChoice] = React.useState<number | null>(null);
  const [claimed, setClaimed] = React.useState<boolean>(
    () => conceptQuizState(currentUser?.id).answered,
  );
  React.useEffect(() => {
    setChoice(null);
    setClaimed(conceptQuizState(currentUser?.id).answered);
  }, [currentUser?.id, day]);

  if (!currentUser || currentUser.role !== 'student' || !question) return null;

  const examName = currentUser.targetExam ? String(currentUser.targetExam) : 'today’s';
  const correct = question.correctOptionIndex;

  const answer = (index: number) => {
    if (claimed) return;
    setChoice(index);
    setClaimed(true);
    const correctPick = index === correct;
    const earned = claimConceptQuiz(currentUser.id, correctPick);
    if (correctPick && earned.xp > 0) {
      notificationService.notifyAchievement(`Daily Concept Quiz (+${earned.xp} XP)`);
    }
  };

  const letters = ['A', 'B', 'C', 'D'];
  return (
    <section
      className={
        isMobile
          ? `rounded-2xl border p-3.5 space-y-2 ${MOBILE_TONES.student.card}`
          : 'rounded-2xl border border-amber-400/30 bg-amber-500/5 p-3.5 space-y-2'
      }
      aria-label="Daily challenge"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="h-6 w-6 rounded-lg bg-amber-500/20 text-amber-500 flex items-center justify-center text-xs shrink-0" aria-hidden="true">⚡</span>
          <div className="min-w-0">
            <div className="text-xs font-bold truncate">Daily Challenge · +50 XP</div>
            <div className={`sc-text-10 truncate ${MOBILE_TONES.student.muted}`}>Quick {examName} Concept Check</div>
          </div>
        </div>
        <span
          className={`rounded-full px-2 py-0.5 sc-text-10 font-semibold shrink-0 ${
            claimed
              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
              : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
          }`}
        >
          {claimed ? 'Claimed ✓' : 'Live'}
        </span>
      </div>
      <p className="text-xs leading-snug">
        {question.questionText}
      </p>
      <div className="grid grid-cols-2 gap-1.5 sc-text-11">
        {question.options.slice(0, 4).map((option, index) => {
          const isPicked = choice === index;
          const isCorrect = index === correct;
          const stateClass = !claimed
            ? 'border-slate-300/70 dark:border-slate-600/70 hover:border-sky-400 cursor-pointer'
            : isCorrect
              ? 'bg-emerald-500/20 border-emerald-500 text-emerald-700 dark:text-emerald-400 font-bold'
              : isPicked
                ? 'bg-rose-500/20 border-rose-500 text-rose-600 dark:text-rose-400'
                : 'border-slate-300/50 dark:border-slate-700 opacity-60';
          return (
            <Button
              key={index}
              variant="ghost"
              disabled={claimed}
              onClick={() => answer(index)}
              className={`!min-h-0 !justify-start whitespace-normal rounded-xl border px-3 py-2 text-left sc-text-11 font-medium transition ${stateClass}`}
            >
              {letters[index]}. {option}
            </Button>
          );
        })}
      </div>
      {claimed && question.explanation && (
        <p className={`sc-text-10 leading-snug ${MOBILE_TONES.student.muted}`}>{question.explanation}</p>
      )}
    </section>
  );
};

export default DailyConceptChallenge;
