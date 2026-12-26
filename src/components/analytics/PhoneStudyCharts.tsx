/** The phone design's study-time cards: today / average / longest, weekday bars, parts of the day, hour grid. */
import React from 'react';
import { MobileCard, MobileKpi, MobileSectionTitle, MOBILE_TONES } from '../mobile/MobileLayout';
import { dayKey } from '../../lib/studyKit';
import type { StudySession } from '../../types';

const muted = MOBILE_TONES.student.muted;
const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const PARTS = [
  { label: 'Morning (5–12)', has: (h: number) => h >= 5 && h < 12, cls: 'text-amber-600 dark:text-amber-400' },
  { label: 'Afternoon (12–5)', has: (h: number) => h >= 12 && h < 17, cls: 'text-sky-600 dark:text-sky-400' },
  { label: 'Evening (5–9)', has: (h: number) => h >= 17 && h < 21, cls: 'text-violet-600 dark:text-violet-400' },
  { label: 'Night (9–5)', has: (h: number) => h >= 21 || h < 5, cls: 'text-emerald-600 dark:text-emerald-400' },
];
const time = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`);

function inRange(sessions: StudySession[], days: number) {
  const start = new Date();
  start.setDate(start.getDate() - (days - 1));
  const since = dayKey(start), today = dayKey();
  return sessions.filter((s) => s.day >= since && s.day <= today && Number.isFinite(s.minutes) && s.minutes > 0);
}
const sum = (rows: StudySession[]) => rows.reduce((n, s) => n + s.minutes, 0);

export function PhoneTimeCharts({ sessions, days }: { sessions: StudySession[]; days: number }) {
  const rows = inRange(sessions, days);
  const total = sum(rows);
  const activeDays = new Set(rows.map((s) => s.day)).size;
  const byDay = DAYS.map((_, i) => sum(rows.filter((s) => (s.weekday + 6) % 7 === i)));
  const top = Math.max(1, ...byDay);
  const blocks = [0, 4, 8, 12, 16, 20].map((from) => ({ from, cells: DAYS.map((_, i) => sum(rows.filter((s) => (s.weekday + 6) % 7 === i && s.startHour >= from && s.startHour < from + 4))) }));
  const hot = Math.max(1, ...blocks.flatMap((b) => b.cells));
  return (
    <>
      <div className="grid grid-cols-3 gap-2 text-center">
        <MobileKpi tone="student" label="Today" value={time(sum(rows.filter((s) => s.day === dayKey())))} valueClass="!text-sm text-sky-600 dark:text-sky-400" />
        <MobileKpi tone="student" label="Avg / Active" value={activeDays ? time(Math.round(total / activeDays)) : '0m'} valueClass="!text-sm text-emerald-600 dark:text-emerald-400" />
        <MobileKpi tone="student" label="Longest" value={time(Math.max(0, ...rows.map((s) => s.minutes)))} valueClass="!text-sm text-amber-600 dark:text-amber-400" />
      </div>
      <MobileCard tone="student" className="space-y-2.5">
        <MobileSectionTitle tone="student" action={<span className="sc-text-11 font-bold text-sky-600 dark:text-sky-400">{time(total)} in {days} days</span>}>Minutes by Weekday</MobileSectionTitle>
        <div className="grid h-24 grid-cols-7 items-end gap-1.5 pt-2">
          {byDay.map((m, i) => (
            <div key={DAY_NAMES[i]} className="flex flex-col items-center gap-1" aria-label={`${DAY_NAMES[i]}: ${m} minutes`} role="img">
              <span className={`font-mono sc-text-10 ${muted}`}>{m}</span>
              <div className="w-full rounded-t-md bg-sky-500/85" style={{ height: `${m ? Math.max(3, Math.round((m / top) * 52)) : 0}px` }} />
              <span className="sc-text-10 font-bold">{DAYS[i]}</span>
            </div>
          ))}
        </div>
      </MobileCard>
      <MobileCard tone="student" className="space-y-2">
        <MobileSectionTitle tone="student">Study Time by Part of Day</MobileSectionTitle>
        <div className="grid grid-cols-2 gap-2">
          {PARTS.map((p) => {
            const m = sum(rows.filter((s) => p.has(s.startHour)));
            return (
              <div key={p.label} className={`p-2.5 ${MOBILE_TONES.student.cardSoft}`}>
                <div className={`sc-text-10 ${muted}`}>{p.label}</div>
                <div className={`mt-0.5 text-sm font-extrabold ${p.cls}`}>{time(m)} <span className={`sc-text-10 font-normal ${muted}`}>({total ? Math.round((m / total) * 100) : 0}%)</span></div>
              </div>
            );
          })}
        </div>
      </MobileCard>
      <MobileCard tone="student" className="space-y-1">
        <MobileSectionTitle tone="student">Minutes by Hour of Day (Heatmap)</MobileSectionTitle>
        <div className={`grid grid-cols-8 gap-1 pt-1 text-center sc-text-10 ${muted}`} aria-hidden="true"><span />{DAYS.map((d, i) => <span key={i}>{d}</span>)}</div>
        {blocks.map((b) => (
          <div key={b.from} className="grid grid-cols-8 items-center gap-1">
            <span className={`font-mono sc-text-10 ${muted}`}>{String(b.from).padStart(2, '0')}h</span>
            {b.cells.map((m, i) => <div key={i} title={`${DAY_NAMES[i]} ${b.from}:00–${b.from + 4}:00: ${m} min`} className="h-4 rounded-[4px]" style={{ background: m ? `rgba(56,189,248,${0.25 + (m / hot) * 0.7})` : 'rgba(148,163,184,0.12)' }} />)}
          </div>
        ))}
      </MobileCard>
    </>
  );
}

const BARS = ['bg-sky-400', 'bg-violet-400', 'bg-emerald-400', 'bg-amber-400', 'bg-rose-400'];
export function PhoneSubjectSplit({ sessions, days }: { sessions: StudySession[]; days: number }) {
  const rows = inRange(sessions, days);
  const total = sum(rows);
  const bySubject = new Map<string, number>();
  rows.forEach((s) => bySubject.set(s.subject || 'General', (bySubject.get(s.subject || 'General') || 0) + s.minutes));
  if (!total) return null;
  return (
    <MobileCard tone="student" className="space-y-2">
      <MobileSectionTitle tone="student">Subject Mix</MobileSectionTitle>
      {[...bySubject].sort((a, b) => b[1] - a[1]).map(([name, m], i) => {
        const share = Math.round((m / total) * 100);
        return (
          <div key={name} className="flex items-center justify-between gap-2 text-xs">
            <span className="min-w-0 truncate">{name} · {time(m)}</span>
            <span className="flex w-1/2 shrink-0 items-center gap-2">
              <span className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-[#172135]"><span className={`block h-full ${BARS[i % BARS.length]}`} style={{ width: `${share}%` }} /></span>
              <span className="w-8 text-right font-mono sc-text-10 font-bold">{share}%</span>
            </span>
          </div>
        );
      })}
    </MobileCard>
  );
}
