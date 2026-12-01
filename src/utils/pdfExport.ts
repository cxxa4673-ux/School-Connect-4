/**
 * PDF report export for School-Connect.
 *
 * Uses jsPDF to draw branded, formatted reports directly (no DOM rasterisation,
 * so it works regardless of CSS color format and produces crisp vector text).
 *
 * Public API:
 *   - exportTestResults(attempt, studentName)  — a single test scorecard
 *   - exportProgressReport(summary, studentName) — an aggregate progress report
 *   - exportToPDF(...) is intentionally simple: these helpers call save() directly.
 */
import { logger } from '../lib/logger';
import { jsPDF } from 'jspdf';
import { getAppHost } from '../lib/appUrl';

const BRAND = {
  blue: [37, 99, 235] as [number, number, number],
  indigo: [79, 70, 229] as [number, number, number],
  slate: [30, 41, 59] as [number, number, number],
  muted: [100, 116, 139] as [number, number, number],
  green: [16, 185, 129] as [number, number, number],
  red: [225, 29, 72] as [number, number, number],
  amber: [217, 119, 6] as [number, number, number],
  light: [241, 245, 249] as [number, number, number],
  white: [255, 255, 255] as [number, number, number],
};

const PAGE = { width: 210, margin: 16, usable: 210 - 32 };

function safeFileName(s: string): string {
  return (s || 'report').replace(/[^a-z0-9-_]+/gi, '_').slice(0, 60);
}

function dateStr(): string {
  return new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/** Draw the branded header band on a doc. Returns the y to continue from. */
function drawHeader(doc: jsPDF, subtitle: string, studentName: string): number {
  const { width } = doc.internal.pageSize;
  doc.setFillColor(...BRAND.blue);
  doc.rect(0, 0, width, 34, 'F');
  doc.setFillColor(...BRAND.indigo);
  doc.rect(width - 60, 0, 60, 34, 'F');

  doc.setTextColor(...BRAND.white);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('School-Connect', PAGE.margin, 16);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('CBT & AI Academic Ecosystem', PAGE.margin, 23);
  doc.setFontSize(11);
  doc.text(subtitle, PAGE.margin, 30);

  doc.setFontSize(9);
  doc.text(`Student: ${studentName}`, width - PAGE.margin, 16, { align: 'right' });
  doc.text(`Generated: ${dateStr()}`, width - PAGE.margin, 23, { align: 'right' });
  return 46;
}

function drawKV(doc: jsPDF, y: number, label: string, value: string, color?: [number, number, number]): number {
  doc.setFillColor(...BRAND.light);
  doc.roundedRect(PAGE.margin, y, PAGE.usable, 13, 2, 2, 'F');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(...BRAND.muted);
  doc.text(label, PAGE.margin + 4, y + 8.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...(color || BRAND.slate));
  doc.text(value, PAGE.margin + PAGE.usable - 4, y + 8.5, { align: 'right' });
  return y + 17;
}

export interface TestResultInput {
  testTitle?: string;
  score?: number;
  maxScore?: number;
  accuracy?: number;
  percentile?: number | null;
  correctAnswers?: number;
  incorrectAnswers?: number;
  unattempted?: number;
  totalQuestions?: number;
  timeSpentSeconds?: number;
  targetExam?: string;
  completedAt?: string;
  subjectScores?: Record<string, { attempted?: number; correct?: number; score?: number; total?: number }>;
}

/** Export a single test attempt as a branded scorecard PDF. */
export function exportTestResults(test: TestResultInput, studentName: string): void {
  try {
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    let y = drawHeader(doc, 'Test Result Scorecard', studentName);

    y = drawKV(doc, y, 'Test', test.testTitle || 'Mock Test');
    if (test.targetExam) y = drawKV(doc, y, 'Target Exam', test.targetExam);
    if (test.completedAt) {
      const d = new Date(test.completedAt);
      y = drawKV(doc, y, 'Date', isNaN(d.getTime()) ? 'Recent' : d.toLocaleDateString('en-IN'));
    }

    // Highlight score box
    const pct = test.maxScore ? Math.round(((test.score || 0) / test.maxScore) * 100) : (test.accuracy || 0);
    doc.setFillColor(...BRAND.slate);
    doc.roundedRect(PAGE.margin, y, PAGE.usable, 26, 3, 3, 'F');
    doc.setTextColor(...BRAND.white);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(26);
    doc.text(`${test.score ?? 0}`, PAGE.margin + 8, y + 17);
    doc.setFontSize(12);
    doc.text(`/ ${test.maxScore ?? '--'}`, PAGE.margin + 8 + doc.getTextWidth(`${test.score ?? 0}`) + 2, y + 17);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text(`${pct}% score`, PAGE.margin + 8, y + 23);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text(`Accuracy ${test.accuracy ?? 0}%`, PAGE.margin + PAGE.usable - 8, y + 13, { align: 'right' });
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text(test.percentile ? `Percentile ${test.percentile}` : 'Percentile N/A', PAGE.margin + PAGE.usable - 8, y + 20, { align: 'right' });
    y += 34;

    y = drawKV(doc, y, 'Correct', `${test.correctAnswers ?? 0}`, BRAND.green);
    y = drawKV(doc, y, 'Incorrect', `${test.incorrectAnswers ?? 0}`, BRAND.red);
    y = drawKV(doc, y, 'Unattempted', `${test.unattempted ?? 0}`, BRAND.amber);
    if (test.totalQuestions) y = drawKV(doc, y, 'Total Questions', `${test.totalQuestions}`);
    if (test.timeSpentSeconds) {
      const mins = Math.round(test.timeSpentSeconds / 60);
      y = drawKV(doc, y, 'Time Spent', `${mins} min`);
    }

    // Subject breakdown
    if (test.subjectScores && Object.keys(test.subjectScores).length) {
      y += 4;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(...BRAND.slate);
      doc.text('Subject Breakdown', PAGE.margin, y);
      y += 8;
      Object.entries(test.subjectScores).forEach(([subject, s]) => {
        const attempted = s.attempted || 0;
        const correct = s.correct || 0;
        const acc = attempted ? Math.round((correct / attempted) * 100) : 0;
        const col = acc >= 75 ? BRAND.green : acc >= 50 ? BRAND.amber : BRAND.red;
        y = drawKV(doc, y, subject, `${correct}/${attempted} correct · ${acc}%`, col);
      });
    }

    drawFooter(doc);
    doc.save(`${safeFileName(studentName)}_test_result_${Date.now()}.pdf`);
  } catch (err) {
    logger.error('[pdfExport] test results failed:', err);
    throw err;
  }
}

export interface ProgressReportInput {
  targetExam?: string;
  totalTests?: number;
  avgScore?: number;
  avgAccuracy?: number;
  bestPercentile?: number;
  growthRate?: number;
  syllabusPercent?: number;
  completedTopics?: number;
  totalTopics?: number;
  streakDays?: number;
  activeDays?: number;
  subjects?: { subject: string; accuracy: number }[];
}

/** Export an aggregate progress report as a branded PDF. */
export function exportProgressReport(report: ProgressReportInput, studentName: string): void {
  try {
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    let y = drawHeader(doc, 'Progress Report', studentName);

    if (report.targetExam) y = drawKV(doc, y, 'Target Exam', report.targetExam);
    /**
     * With zero attempts there is no average: printing "0 pts / 0%" reads as
     * "you scored nothing" instead of "not measured yet", on a report the
     * student may hand to a parent.
     */
    const hasTests = (report.totalTests ?? 0) > 0;
    y = drawKV(doc, y, 'Tests Completed', `${report.totalTests ?? 0}`);
    y = drawKV(
      doc,
      y,
      'Average Score',
      hasTests ? `${report.avgScore ?? 0} pts` : 'not measured yet (no test attempts)',
      hasTests ? BRAND.blue : BRAND.muted,
    );
    y = drawKV(
      doc,
      y,
      'Average Accuracy',
      hasTests ? `${report.avgAccuracy ?? 0}%` : 'not measured yet (no test attempts)',
      hasTests ? BRAND.green : BRAND.muted,
    );
    if (report.bestPercentile) y = drawKV(doc, y, 'Best Percentile', `${report.bestPercentile}`, BRAND.indigo);
    if (typeof report.growthRate === 'number') {
      y = drawKV(
        doc,
        y,
        'Growth',
        `${report.growthRate >= 0 ? '+' : ''}${report.growthRate}%`,
        report.growthRate >= 0 ? BRAND.green : BRAND.red
      );
    }
    y = drawKV(doc, y, 'Syllabus Completion', report.syllabusPercent == null ? 'not tracked yet' : `${report.syllabusPercent}% (${report.completedTopics ?? 0}/${report.totalTopics ?? 0} topics)`);
    if (report.streakDays != null) y = drawKV(doc, y, 'Current Streak', `${report.streakDays} days`, BRAND.amber);
    if (report.activeDays != null) y = drawKV(doc, y, 'Active Days', `${report.activeDays}`);

    if (report.subjects && report.subjects.length) {
      y += 4;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(...BRAND.slate);
      doc.text('Subject Mastery', PAGE.margin, y);
      y += 8;
      report.subjects.forEach((s) => {
        const col = s.accuracy >= 75 ? BRAND.green : s.accuracy >= 50 ? BRAND.amber : BRAND.red;
        y = drawKV(doc, y, s.subject, `${s.accuracy}%`, col);
      });
    }

    // Simple bar visualisation for subject mastery
    if (report.subjects && report.subjects.length) {
      y += 6;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(...BRAND.slate);
      doc.text('Accuracy at a glance', PAGE.margin, y);
      y += 6;
      report.subjects.forEach((s) => {
        const barX = PAGE.margin + 40;
        const barW = PAGE.usable - 44;
        doc.setFillColor(...BRAND.light);
        doc.roundedRect(barX, y - 3.5, barW, 5, 2, 2, 'F');
        const col = s.accuracy >= 75 ? BRAND.green : s.accuracy >= 50 ? BRAND.amber : BRAND.red;
        doc.setFillColor(...col);
        doc.roundedRect(barX, y - 3.5, Math.max(1, (barW * s.accuracy) / 100), 5, 2, 2, 'F');
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(...BRAND.muted);
        doc.text(s.subject, PAGE.margin, y);
        y += 9;
      });
    }

    drawFooter(doc);
    doc.save(`${safeFileName(studentName)}_progress_report_${Date.now()}.pdf`);
  } catch (err) {
    logger.error('[pdfExport] progress report failed:', err);
    throw err;
  }
}

function drawFooter(doc: jsPDF): void {
  const { height, width } = doc.internal.pageSize;
  doc.setDrawColor(226, 232, 240);
  doc.line(PAGE.margin, height - 16, width - PAGE.margin, height - 16);
  doc.setFontSize(8);
  doc.setTextColor(...BRAND.muted);
  doc.text(
    // Domain runtime par banta hai — hardcoded vercel.app har exported PDF ke
    // footer me print ho jaata tha, custom domain par deploy karne ke baad bhi.
    `Generated by School-Connect · CBT & AI Academic Ecosystem · ${getAppHost()}`,
    PAGE.margin,
    height - 10
  );
}
