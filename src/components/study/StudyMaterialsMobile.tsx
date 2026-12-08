import { Button } from '../ui/Button';
import React from 'react';
import { ArrowRight, ChevronRight, Clock3, Menu, PlayCircle, Search } from 'lucide-react';
import { StudentNavigationPortal } from '../layout/studentMobile/StudentNavigationPortal';
import type { AppView } from '../../context/AppContext';
import type { SubjectName } from '../../types';

/**
 * Study Materials — the supplied phone design (student/mobile/StudyMaterials.tsx).
 *
 * The mockup is:
 *   "PICK UP WHERE YOU LEFT OFF" card  →  Electrostatics / Page 6 of 9 → Continue Reading
 *   2×2 grid of resource cards         →  badge (38 Chapters) · title · sub-line
 *
 * In the app both halves already exist as data: the resource cards are
 * `StudentStudy`'s own `resources` list (NCERT Books, Reference Books, Formula
 * Sheets, Revision Notes, Video Lectures, Practice Worksheets) with the live
 * per-card counts, and "pick up where you left off" is the most recent study
 * session. The phone layout re-flows them; `openResource` and `setCurrentView`
 * are the SAME handlers, so every card lands on the same desktop destination.
 */

const sessionLabel: Record<string, string> = {
  'focus-timer': 'Focus session', manual: 'Study session', 'cbt-test': 'Test session', revision: 'Flashcard revision',
};

export interface StudyMaterialCard {
  name: string;
  description: string;
  icon: React.ComponentType<{ size?: number | string; className?: string }>;
  /** Live count, or null when the shelf has nothing to count. */
  amount: number | null;
  loading: boolean;
  kind: 'ncert' | 'shelf' | 'videos' | 'unavailable';
  /** The design's short badge, e.g. "38 Chapters". */
  badge: string;
}

export interface StudyResumeCard {
  title: string;
  subtitle: string;
}

interface StudyMaterialsMobileProps {
  resume: StudyResumeCard | null;
  onResume: () => void;
  cards: StudyMaterialCard[];
  onOpenCard: (name: string) => void;
  subjects: SubjectName[];
  subject: SubjectName | 'All';
  setSubject: (subject: SubjectName | 'All') => void;
  query: string;
  setQuery: (value: string) => void;
  sessions: { id: string; title: string; sub: string; when: string }[];
  quickLinks: { name: string; view: AppView; icon: React.ComponentType<{ size?: number | string; className?: string }> }[];
  onNavigate: (view: AppView) => void;
  scopeNotice: React.ReactNode;
  onBrowseAll: () => void;
}

export function StudyMaterialsMobile({
  resume, onResume, cards, onOpenCard, subjects, subject, setSubject, query, setQuery,
  sessions, quickLinks, onNavigate, scopeNotice, onBrowseAll,
}: StudyMaterialsMobileProps) {
  return (
    <StudentNavigationPortal title="Study Materials" active="study">
      <div className="smp-page">
        <div className="smp-stack flex flex-col">
          <div>
            <p className="smp-eyebrow text-smp-brand">Study materials</p>
            <h1 className="mt-0.5 text-lg font-extrabold text-smp-ink">Study</h1>
            <p className="text-xs text-smp-ink3">Your notes, worksheets, lectures and textbooks.</p>
          </div>

          <label className="smp-card smp-card--tight flex items-center gap-2">
            <Search size={16} className="shrink-0 text-smp-ink3" aria-hidden="true" />
            <input
              aria-label="Search study materials"
              placeholder="Search study materials…"
              className="min-w-0 flex-1 bg-transparent text-xs text-smp-ink outline-none"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>

          {resume && (
            <section className="smp-card smp-card--pad" aria-label="Pick up where you left off">
              <p className="text-xs font-extrabold uppercase tracking-wide text-smp-brand">
                Pick up where you left off
              </p>
              <h2 className="mt-1 text-sm font-bold leading-snug text-smp-ink">{resume.title}</h2>
              <p className="mt-0.5 text-xs text-smp-ink3">{resume.subtitle}</p>
              <Button type="button" variant="primary" className="smp-btn smp-btn--primary smp-btn--block mt-2.5" onClick={onResume}>
                <ArrowRight size={14} aria-hidden="true" /> Continue
              </Button>
            </section>
          )}

          {scopeNotice}

          <div className="smp-tabs overflow-x-auto" aria-label="Filter by subject">
            <Button
              type="button" variant="ghost" className="smp-tab shrink-0"
              aria-pressed={subject === 'All'} onClick={() => setSubject('All')}
            >
              All
            </Button>
            {subjects.map((option) => (
              <Button
                key={option} type="button" variant="ghost" className="smp-tab shrink-0"
                aria-pressed={subject === option} onClick={() => setSubject(option)}
              >
                {option}
              </Button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2.5" aria-label="Study resources">
            {cards.map((card) => {
              const Icon = card.icon;
              return (
                <Button
                  key={card.name}
                  type="button"
                  variant="ghost"
                  disabled={card.kind === 'unavailable'}
                  className="smp-card smp-card--tight flex min-w-0 flex-col items-stretch gap-1.5 text-left"
                  aria-label={`Open ${card.name}`}
                  onClick={() => onOpenCard(card.name)}
                >
                  <span className="self-start rounded bg-smp-brand-tint px-2 py-0.5 text-xs font-bold text-smp-brand">
                    {card.loading ? 'Loading…' : card.amount === null ? 'Not available' : card.badge}
                  </span>
                  <span className="flex items-center gap-1.5 text-xs font-bold text-smp-ink">
                    <Icon size={13} className="shrink-0 text-smp-brand" />
                    {card.name}
                  </span>
                  <span className="line-clamp-2 text-xs text-smp-ink3">{card.description}</span>
                </Button>
              );
            })}
          </div>

          <section aria-label="Recent activity">
            <div className="mb-1.5 flex items-center justify-between">
              <h2 className="text-xs font-bold text-smp-ink">Recent activity</h2>
              <Button type="button" variant="ghost" className="text-xs font-bold text-smp-brand" onClick={onBrowseAll}>
                Explore all <ChevronRight size={12} aria-hidden="true" />
              </Button>
            </div>
            {sessions.length === 0 ? (
              <div className="smp-card smp-card--pad smp-empty">
                <PlayCircle size={24} className="mx-auto text-smp-ink4" aria-hidden="true" />
                <p className="mt-1">No study sessions yet. Start a focus session to see it here.</p>
              </div>
            ) : (
              <ul className="space-y-1.5">
                {sessions.slice(0, 4).map((session) => (
                  <li key={session.id} className="smp-card smp-card--tight flex items-center gap-2">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-smp-brand-tint text-smp-brand" aria-hidden="true">
                      <Clock3 size={14} />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-semibold text-smp-ink">{session.title}</span>
                      <span className="block truncate text-xs text-smp-ink4">{session.sub} · {session.when}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-label="Quick links">
            <h2 className="mb-1.5 text-xs font-bold text-smp-ink">Quick links</h2>
            <div className="space-y-1.5">
              {quickLinks.map(({ name, view, icon: Icon }) => (
                <Button
                  key={`${view}-${name}`}
                  type="button"
                  variant="ghost"
                  className="smp-card smp-card--tight flex w-full items-center gap-2"
                  onClick={() => onNavigate(view)}
                >
                  <Icon size={15} className="shrink-0 text-smp-brand" />
                  <span className="min-w-0 flex-1 text-left text-xs font-semibold text-smp-ink">{name}</span>
                  <ChevronRight size={14} className="shrink-0 text-smp-ink4" aria-hidden="true" />
                </Button>
              ))}
            </div>
          </section>

          <p className="flex items-center justify-center gap-1 text-xs text-smp-ink4">
            <Menu size={11} aria-hidden="true" /> More tools in the menu
          </p>
        </div>
      </div>
    </StudentNavigationPortal>
  );
}

export function studySessionLabel(source: string): string {
  return sessionLabel[source] || 'Study session';
}

export default StudyMaterialsMobile;
