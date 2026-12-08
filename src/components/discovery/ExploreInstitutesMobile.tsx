import { Button } from '../ui/Button';
import React from 'react';
import { ChevronRight, MapPin, RefreshCw, Search, ShieldCheck, Star } from 'lucide-react';
import { StudentNavigationPortal } from '../layout/studentMobile/StudentNavigationPortal';

/**
 * Explore Institutes — the supplied phone design (student/mobile/ExploreInstitutes.tsx).
 *
 * Design rows: a bold institute name, a pin-line "Verified Coaching · Kalu Sarai,
 * New Delhi", a rating with a filled star, and a "View Profile ›" link.
 *
 * That is one `PublicInstitutionListing`. This screen keeps the directory query,
 * the demo-vs-server load path, the exam filter, featured-first ordering and the
 * `openInstituteProfile` hand-off — the design only changes the card layout and
 * turns the exam chips into the design's pill row.
 */

export interface InstituteCard {
  id: string;
  name: string;
  sub: string;
  examTags: string[];
  extraExams: number;
  ratingLine: string | null;
  fees: string;
  phone: string | null;
  featured: boolean;
  logo?: string;
}

interface ExploreInstitutesMobileProps {
  cards: InstituteCard[];
  total: number;
  loading: boolean;
  error: string;
  query: string;
  setQuery: (value: string) => void;
  exams: string[];
  examFilter: string;
  setExamFilter: (value: string) => void;
  onReload: () => void;
  onOpen: (id: string) => void;
  isAuthenticated: boolean;
  onSignIn: () => void;
}

export function ExploreInstitutesMobile({
  cards, total, loading, error, query, setQuery, exams, examFilter, setExamFilter,
  onReload, onOpen, isAuthenticated, onSignIn,
}: ExploreInstitutesMobileProps) {
  return (
    <StudentNavigationPortal title="Explore Institutes" active="institutes">
      <div className="smp-page">
        <div className="smp-stack flex flex-col">
          <div>
            <p className="smp-eyebrow text-smp-brand">Institute directory</p>
            <h1 className="mt-0.5 text-lg font-extrabold text-smp-ink">Explore institutes</h1>
            <p className="mt-0.5 text-xs text-smp-ink3">
              Verified coaching, schools and tuition centres — city aur exam ke hisaab se.
            </p>
          </div>

          {!isAuthenticated && (
            <Button type="button" variant="primary" className="smp-btn smp-btn--primary smp-btn--block" onClick={onSignIn}>
              Sign in / Register to send join requests
            </Button>
          )}

          <label className="smp-card smp-card--tight flex items-center gap-2">
            <Search size={15} className="shrink-0 text-smp-ink3" aria-hidden="true" />
            <input
              aria-label="Search institutes"
              placeholder="Search schools, coaching, city…"
              className="min-w-0 flex-1 bg-transparent text-xs text-smp-ink outline-none"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>

          <div className="smp-tabs overflow-x-auto" aria-label="Filter by exam">
            <Button
              type="button" variant="ghost" className="smp-tab shrink-0"
              aria-pressed={!examFilter} onClick={() => setExamFilter('')}
            >
              All ({total})
            </Button>
            {exams.map((exam) => (
              <Button
                key={exam} type="button" variant="ghost" className="smp-tab shrink-0"
                aria-pressed={examFilter === exam} onClick={() => setExamFilter(exam)}
              >
                {exam}
              </Button>
            ))}
          </div>

          {loading ? (
            <div className="space-y-2" aria-busy="true">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-24 animate-pulse rounded-2xl border border-smp-line bg-smp-card2" />
              ))}
            </div>
          ) : error ? (
            <div className="smp-card smp-card--pad">
              <p className="text-sm font-semibold text-smp-amber">Directory abhi available nahi hai</p>
              <p className="mt-0.5 text-xs text-smp-ink3">{error}</p>
              <Button type="button" variant="secondary" className="smp-btn smp-btn--outline smp-btn--block mt-2" onClick={onReload}>
                <RefreshCw size={12} aria-hidden="true" /> Dobara try karein
              </Button>
            </div>
          ) : cards.length === 0 ? (
            <div className="smp-card smp-card--pad smp-empty">
              <strong className="block text-sm font-bold text-smp-ink">
                {total === 0 ? 'Abhi koi institute listed nahi hai' : 'Is search se koi institute nahi mila'}
              </strong>
              <p className="mt-1">
                {total === 0
                  ? 'Jaise hi koi institute Go-Live approval legi, wo yahan dikhegi.'
                  : 'Search ya exam filter badal kar dekhein.'}
              </p>
              <Button type="button" variant="secondary" className="smp-btn smp-btn--outline smp-btn--block mt-3" onClick={onReload}>
                <RefreshCw size={12} aria-hidden="true" /> Refresh
              </Button>
            </div>
          ) : (
            <ul className="space-y-2">
              {cards.map((institute) => (
                <li key={institute.id}>
                  <Button
                    type="button" variant="ghost"
                    className="smp-card smp-card--pad flex w-full flex-col items-stretch gap-1.5 text-left"
                    aria-label={`Open profile: ${institute.name}`}
                    onClick={() => onOpen(institute.id)}
                  >
                    <span className="flex items-start justify-between gap-2">
                      <span className="min-w-0">
                        <span className="flex items-center gap-1 text-sm font-bold text-smp-ink">
                          <span className="truncate">{institute.name}</span>
                          <ShieldCheck size={12} className="shrink-0 text-smp-emerald" aria-hidden="true" />
                        </span>
                        <span className="mt-0.5 flex items-center gap-1 text-xs text-smp-ink3">
                          <MapPin size={10} className="shrink-0" aria-hidden="true" />
                          <span className="truncate">{institute.sub}</span>
                        </span>
                      </span>
                      {institute.featured && (
                        <span className="smp-pill smp-pill--amber shrink-0">Featured</span>
                      )}
                    </span>

                    {institute.examTags.length > 0 && (
                      <span className="flex flex-wrap gap-1">
                        {institute.examTags.map((tag) => (
                          <span key={tag} className="rounded bg-smp-card2 px-1.5 py-0.5 text-xs font-semibold text-smp-ink3">{tag}</span>
                        ))}
                        {institute.extraExams > 0 && (
                          <span className="rounded bg-smp-card2 px-1.5 py-0.5 text-xs text-smp-ink4">+{institute.extraExams}</span>
                        )}
                      </span>
                    )}

                    <span className="flex items-center justify-between pt-1">
                      <span className="text-xs font-bold text-smp-ink">
                        {institute.ratingLine ? (
                          <span className="inline-flex items-center gap-1">
                            <Star size={11} className="fill-smp-amber text-smp-amber" aria-hidden="true" />
                            {institute.ratingLine}
                          </span>
                        ) : (
                          <span className="text-smp-ink4">{institute.fees || 'Fees on enquiry'}</span>
                        )}
                      </span>
                      <span className="inline-flex items-center text-xs font-bold text-smp-brand">
                        View profile <ChevronRight size={12} aria-hidden="true" />
                      </span>
                    </span>
                  </Button>
                </li>
              ))}
            </ul>
          )}

          {!loading && !error && cards.length > 0 && (
            <p className="text-center text-xs text-smp-ink4">
              {cards.length} of {total} institute{total === 1 ? '' : 's'} · platform-verified + self-listed
            </p>
          )}
        </div>
      </div>
    </StudentNavigationPortal>
  );
}

export default ExploreInstitutesMobile;
