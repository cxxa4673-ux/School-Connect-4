import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { usePreparation } from '../../context/PreparationContext';
import { dailyActivity, ownAttempts } from '../../lib/preparation';
import { localDayKey } from '../../lib/dailyGoals';
import { PrepSyncNotice } from './PrepUI';
import { getStorageMode } from '../../lib/config';
import { Zap, Save, CircleCheck as CheckCircle2 } from 'lucide-react';
import { GoalRow, Pill } from '../goals/GoalUI';
import { Button } from '../ui/Button';

/**
 * "Automatic daily targets" — questions/day + tests/day, jinke progress app
 * KHUD ginta hai (checked questions + submitted tests). Manual goals wala
 * checkbox system alag hai, isliye dono ek hi page par ek hi design me dikhte
 * hain (dekho src/components/goals/GoalUI.tsx).
 *
 * Pehle ye ek plain blue panel tha (PrepUI ka `Panel`) aur uske neeche amber
 * wala goals tracker — do bilkul alag designs, user ko do page lagte the.
 * Ab ye wahi card chrome + wahi progress bar use karta hai, bas cyan tone me,
 * taaki pata rahe ki ginti app kar raha hai, tum nahi.
 */

const QUESTIONS_DEFAULT = 30;
const TESTS_DEFAULT = 1;

/** Supabase data plane on hai ya sirf device — hint ke liye. */
const cloudConnected = (): boolean => {
  try {
    return getStorageMode() === 'supabase';
  } catch {
    return false;
  }
};

export function AutomaticGoals() {
  const { currentExam, currentUser, testAttempts } = useApp();
  const { rows, events, put } = usePreparation();
  const [day, setDay] = useState(localDayKey());

  // Din badalte hi (raat 12 baje ke baad) "aaj" ka progress reset dikhe.
  useEffect(() => {
    const timer = window.setInterval(() => setDay(localDayKey()), 30000);
    return () => clearInterval(timer);
  }, []);

  const saved = rows.find((r) => r.kind === 'goal' && r.data.exam === currentExam);
  const [questions, setQuestions] = useState(QUESTIONS_DEFAULT);
  const [tests, setTests] = useState(TESTS_DEFAULT);
  const [message, setMessage] = useState('');

  useEffect(() => {
    setQuestions(Number(saved?.data.questions ?? QUESTIONS_DEFAULT));
    setTests(Number(saved?.data.tests ?? TESTS_DEFAULT));
    setMessage('');
  }, [saved?.updatedAt, currentExam]);

  const progress = dailyActivity(
    events,
    ownAttempts(testAttempts, currentUser.id),
    day,
    currentExam,
  );

  const targetFor = (key: 'questions' | 'tests') => Number(saved?.data[key] || 0);
  const rowsForTargets: Array<{
    key: 'questions' | 'tests';
    label: string;
    hint: string;
    value: number;
  }> = [
    {
      key: 'questions',
      label: 'Questions',
      hint: 'Practice aur test me check kiye gaye unique questions',
      value: progress.questions,
    },
    {
      key: 'tests',
      label: 'Tests',
      hint: 'Aaj submit kiye gaye mock/classroom tests',
      value: progress.tests,
    },
  ];

  const inputClass =
    'w-full sm:w-24 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)] text-center font-mono focus:outline-none focus:ring-2 focus:ring-cyan-500';

  return (
    <div className="space-y-4">
      <PrepSyncNotice />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (
            !Number.isInteger(questions) ||
            questions < 1 ||
            questions > 1000 ||
            !Number.isInteger(tests) ||
            tests < 1 ||
            tests > 20
          ) {
            setMessage('1–1000 questions aur 1–20 tests likho.');
            return;
          }
          put('goal', currentExam, { exam: currentExam, questions, tests });
          setMessage('Roz ka target save ho gaya.');
        }}
        className="space-y-4"
      >
        {rowsForTargets.map(({ key, label, hint, value }) => {
          const target = targetFor(key);
          return (
            <GoalRow
              key={key}
              testId={`auto-target-${key}`}
              tone="cyan"
              title={
                <span className="flex items-center gap-2">
                  {label}
                  <Pill tone="cyan">auto</Pill>
                </span>
              }
              meta={hint}
              progress={{ value, max: target }}
              right={
                <label className="flex items-center gap-2 text-xs text-[var(--muted)]">
                  <span className="hidden sm:inline">Roz</span>
                  <input
                    className={inputClass}
                    type="number"
                    min="1"
                    max={key === 'questions' ? 1000 : 20}
                    required
                    aria-label={key === 'questions' ? 'Questions per day' : 'Tests per day'}
                    value={key === 'questions' ? questions : tests}
                    onChange={(e) =>
                      key === 'questions'
                        ? setQuestions(Number(e.target.value))
                        : setTests(Number(e.target.value))
                    }
                  />
                </label>
              }
            />
          );
        })}

        <div className="flex flex-wrap items-center gap-3">
          <Button variant="ghost"
            type="submit"
            className="flex items-center gap-2 px-4 py-2 btn btn-primary btn-sm font-bold text-xs transition active:scale-95"
          >
            <Save className="w-3.5 h-3.5" aria-hidden="true" />
            Save automatic targets
          </Button>
          {targetFor('questions') > 0 && progress.questions >= targetFor('questions') && (
            <span
              role="status"
              className="flex items-center gap-1.5 text-xs font-bold text-[var(--brand-ink)]"
            >
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              Daily target achieved!
            </span>
          )}
          {targetFor('tests') > 0 && progress.tests >= targetFor('tests') && (
            <span className="flex items-center gap-1.5 text-xs font-bold text-[var(--brand-ink)]">
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              Tests ka target bhi pura!
            </span>
          )}
        </div>

        {message && (
          <p role="status" className="text-xs font-semibold text-[var(--brand-ink)]">
            {message}
          </p>
        )}
      </form>

      <p className="text-xs text-[var(--muted)] flex items-start gap-1.5">
        <Zap className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[var(--brand-ink)]" aria-hidden="true" />
        <span>
          Ek question din me ek baar ginta hai — practice ho ya test, sirf solution kholne se
          count nahi hota. {cloudConnected() ? 'Cloud par sync hai.' : 'Device par save hai (cloud sync off).'}
        </span>
      </p>
    </div>
  );
}
