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
import { Button } from './Button';
import { useApp } from '../../context/AppContext';
import { buildActivitySummary } from '../../lib/activity';
import { latestAttempt } from '../../lib/preparation';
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
        // Newest by `completedAt`, not by array position: a restored local
        // bucket is not guaranteed newest-first, and exporting someone's first
        // mock as "test result" is the wrong paper.
        const attempt = latestAttempt(testAttempts);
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
        // `undefined`, not 0: with no attempts there is no average, and the PDF
        // says so instead of printing a 0 the student never scored.
        const avgScore = testAttempts.length
          ? Math.round(testAttempts.reduce((s, a) => s + a.score, 0) / testAttempts.length)
          : undefined;
        const avgAccuracy = testAttempts.length
          ? Math.round(testAttempts.reduce((s, a) => s + a.accuracy, 0) / testAttempts.length)
          : undefined;
        const bestPercentile = testAttempts.reduce((m, a) => Math.max(m, a.percentile || 0), 0);
        // `testAttempts` arrives NEWEST first (AppContext sorts by
        // `completedAt` descending and prepends each new attempt), so `[0]` is
        // the latest paper, not the first one. Reading the ends in that order
        // inverted the sign: a student who went 100 → 150 was exported as
        // "−50%" growth. Sort a chronological copy, then compare first → last.
        const chronological = [...testAttempts].sort((a, b) =>
          String(a.completedAt || '').localeCompare(String(b.completedAt || '')),
        );
        const firstAttempt = chronological[0];
        const lastAttempt = chronological[chronological.length - 1];
        const growth =
          chronological.length >= 2
            ? firstAttempt.score > 0
              ? Math.round(((lastAttempt.score - firstAttempt.score) / firstAttempt.score) * 100)
              : lastAttempt.score > 0
                ? 100
                : 0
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
      <Button
        variant="secondary"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        title="Download PDF report"
      >
        {busy ? <Loader2 className="w-4 h-4 animate-spin text-cyan-400" aria-hidden="true" /> : <Download className="w-4 h-4" aria-hidden="true" />}
        <span className="hidden sm:inline">{busy ? 'Exporting…' : label}</span>
        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </Button>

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
            <Button
              variant="ghost"
              fullWidth
              align="left"
              onClick={() => run('test')}
              disabled={busy !== null || testAttempts.length === 0}
              role="menuitem"
            >
              <FileText className="w-4 h-4 text-cyan-400" aria-hidden="true" />
              <span className="flex-1">
                Test Result PDF
                <span className="block text-xs text-slate-400 font-normal">Latest attempt scorecard</span>
              </span>
            </Button>
            <Button
              variant="ghost"
              fullWidth
              align="left"
              onClick={() => run('progress')}
              disabled={busy !== null}
              role="menuitem"
            >
              <BarChart3 className="w-4 h-4 text-emerald-400" aria-hidden="true" />
              <span className="flex-1">
                Progress Report PDF
                <span className="block text-xs text-slate-400 font-normal">Scores, syllabus, streaks</span>
              </span>
            </Button>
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
            className="absolute right-0 top-full mt-2 whitespace-nowrap flex items-center gap-1.5 bg-slate-900 border border-emerald-500/40 text-emerald-300 text-xs font-semibold px-3 py-2 rounded-lg shadow-xl z-50"
          >
            <Check className="w-3.5 h-3.5" />
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
