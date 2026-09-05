/**
 * Export dropdown — downloads branded PDF reports from the student's real data.
 *
 * Options:
 *   - Test Result  → latest attempt scorecard (pdfExport.exportTestResults)
 *   - Progress Report → aggregate report with subject mastery (exportProgressReport)
 *
 * Self-contained: reads the app context directly, shows a loading state and an
 * inline success toast. Place it in the dashboard / results / analytics headers.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Download, FileText, BarChart3, Loader2, Check, ChevronDown } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useApp } from '../../context/AppContext';
import { buildActivitySummary } from '../../lib/activity';
import { exportTestResults, exportProgressReport } from '../../utils/pdfExport';

type ExportKind = 'test' | 'progress';

export const ExportButton: React.FC<{ className?: string; label?: string }> = ({
  className = '',
  label = 'Export',
}) => {
  const { testAttempts, currentUser, currentExam, syllabus, dailyGoals } = useApp();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<ExportKind | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(id);
  }, [toast]);

  const studentName = currentUser?.name || 'Student';

  const run = async (kind: ExportKind) => {
    setBusy(kind);
    setOpen(false);
    // Let the spinner paint before the (synchronous) PDF work.
    await new Promise((r) => setTimeout(r, 60));
    try {
      if (kind === 'test') {
        const attempt = testAttempts[0];
        if (!attempt) {
          setToast('No test attempts to export yet');
          return;
        }
        exportTestResults(attempt, studentName);
        setToast('Test result PDF downloaded ✓');
      } else {
        const totalTopics = syllabus.reduce((a, ch) => a + ch.topics.length, 0);
        const completedTopics = syllabus.reduce(
          (a, ch) => a + ch.topics.filter((t) => t.completed).length,
          0
        );
        const activity = buildActivitySummary(dailyGoals, testAttempts, 20);
        const avgScore = testAttempts.length
          ? Math.round(testAttempts.reduce((s, a) => s + a.score, 0) / testAttempts.length)
          : 0;
        const avgAccuracy = testAttempts.length
          ? Math.round(testAttempts.reduce((s, a) => s + a.accuracy, 0) / testAttempts.length)
          : 0;
        const bestPercentile = testAttempts.reduce((m, a) => Math.max(m, a.percentile || 0), 0);
        const growth =
          testAttempts.length >= 2
            ? Math.round(
                ((testAttempts[testAttempts.length - 1].score - testAttempts[0].score) /
                  Math.max(1, testAttempts[0].score)) *
                  100
              )
            : 0;

        // Subject mastery from real subjectScores
        const subjects = ['Physics', 'Chemistry', 'Mathematics', 'Biology']
          .map((subject) => {
            let correct = 0;
            let attempted = 0;
            for (const att of testAttempts) {
              const s = att.subjectScores?.[subject as keyof typeof att.subjectScores];
              if (s && (s.attempted || 0) > 0) {
                correct += s.correct || 0;
                attempted += s.attempted || 0;
              }
            }
            return { subject, accuracy: attempted ? Math.round((correct / attempted) * 100) : 0 };
          })
          .filter((s) => s.accuracy > 0);

        exportProgressReport(
          {
            targetExam: currentExam,
            totalTests: testAttempts.length,
            avgScore,
            avgAccuracy,
            bestPercentile: bestPercentile || undefined,
            growthRate: growth,
            syllabusPercent: totalTopics ? Math.round((completedTopics / totalTopics) * 100) : 0,
            completedTopics,
            totalTopics,
            streakDays: activity.currentStreak,
            activeDays: activity.activeDays,
            subjects,
          },
          studentName
        );
        setToast('Progress report PDF downloaded ✓');
      }
    } catch {
      setToast('Export failed — please try again');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className={`relative ${className}`} ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold transition min-h-[38px]"
        aria-haspopup="menu"
        aria-expanded={open}
        title="Download PDF report"
      >
        {busy ? <Loader2 className="w-4 h-4 animate-spin text-blue-400" /> : <Download className="w-4 h-4" />}
        <span className="hidden sm:inline">{busy ? 'Exporting…' : label}</span>
        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 mt-2 w-56 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl py-1.5 z-50"
            role="menu"
          >
            <button
              type="button"
              onClick={() => run('test')}
              disabled={busy !== null || testAttempts.length === 0}
              className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-left text-xs text-slate-200 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed"
              role="menuitem"
            >
              <FileText className="w-4 h-4 text-blue-400" />
              <span>
                Test Result PDF
                <span className="block text-[10px] text-slate-500">Latest attempt scorecard</span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => run('progress')}
              disabled={busy !== null}
              className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-left text-xs text-slate-200 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed"
              role="menuitem"
            >
              <BarChart3 className="w-4 h-4 text-emerald-400" />
              <span>
                Progress Report PDF
                <span className="block text-[10px] text-slate-500">Scores, syllabus, streaks</span>
              </span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Success / info toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className="absolute right-0 top-full mt-2 whitespace-nowrap flex items-center gap-1.5 bg-slate-900 border border-emerald-500/40 text-emerald-300 text-[11px] font-semibold px-3 py-2 rounded-lg shadow-xl z-50"
          >
            <Check className="w-3.5 h-3.5" />
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
