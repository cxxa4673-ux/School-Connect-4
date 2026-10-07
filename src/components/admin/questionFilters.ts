/**
 * Shared filter brain for the two Admin Console screens that browse the same
 * question bank (📚 Question Bank and 🧪 Test Composer).
 *
 * Why this exists: both screens used to filter with FREE-TEXT boxes — you had
 * to know, and spell, the exact subject / chapter / topic a row was tagged
 * with. One typo (or "Phy" instead of "Physics") silently returned nothing,
 * and nothing on screen told you which values the bank even holds. Uploading a
 * question offers fixed choices, so filtering must offer the same choices.
 *
 * The server hands over the bank's distinct tag tuples
 * (`/api/platform-content/question-facets`) and everything below is derived
 * locally — no round trip per keystroke, and every option shown is guaranteed
 * to return at least one row.
 *
 * ONE exception, at the top of the cascade: the Exam list also carries the
 * exams the platform ships banks for (`platformExams`), with 0 rows until that
 * bank is installed. Without them this screen listed only the exams someone had
 * already banked while the "Question banks" panel on the same screen listed
 * three — two lists, same question, different answers.
 *
 * Cascade rule: the fields form one top-down chain —
 *   exam → difficulty → subject → chapter → topic → year
 * and a field's options are computed from the fields ABOVE it only. So Exam
 * always lists the whole bank (you can switch exam at any time), Subject lists
 * only the subjects that exam has, Chapter only that subject's chapters, and
 * so on. Every option on screen is therefore guaranteed to return rows — a
 * dead end is impossible. When an upstream change makes a lower selection
 * impossible (switch exam, and the chosen chapter does not exist there) the
 * stale value is pruned instead of quietly filtering the bank down to nothing.
 */
import React from 'react';
import { fetchQuestionFacets, type QuestionFacetCombo } from '../../services/platformContentService';

export type QuestionFilterKey = 'exam' | 'difficulty' | 'subject' | 'chapter' | 'topic' | 'year';

export type QuestionFilterState = Record<QuestionFilterKey, string>;

export interface FacetOption {
  value: string;
  /** How many questions in the bank match this value under the other filters. */
  count: number;
}

export type FacetOptions = Record<QuestionFilterKey, FacetOption[]>;

/** The order the admin reads them in: exam → difficulty → subject → chapter → topic → year. */
export const FILTER_ORDER: QuestionFilterKey[] = ['exam', 'difficulty', 'subject', 'chapter', 'topic', 'year'];

export const EMPTY_FILTERS: QuestionFilterState = {
  exam: '',
  difficulty: '',
  subject: '',
  chapter: '',
  topic: '',
  year: '',
};

const comboValue = (combo: QuestionFacetCombo, key: QuestionFilterKey): string => {
  switch (key) {
    case 'exam':
      return combo.exam;
    case 'difficulty':
      return combo.difficulty;
    case 'subject':
      return combo.subject;
    case 'chapter':
      return combo.chapter;
    case 'topic':
      return combo.topic;
    case 'year':
      return combo.year ? String(combo.year) : '';
    default:
      return '';
  }
};

/** The fields above `key` in the cascade — the only ones that narrow it. */
const upstreamOf = (key: QuestionFilterKey): QuestionFilterKey[] => FILTER_ORDER.slice(0, FILTER_ORDER.indexOf(key));

/** A combo survives when every active filter ABOVE `key` agrees with it. */
const matchesUpstream = (combo: QuestionFacetCombo, filters: QuestionFilterState, key: QuestionFilterKey): boolean =>
  upstreamOf(key).every((k) => !filters[k] || comboValue(combo, k) === filters[k]);

/** Years read newest-first; everything else reads alphabetically (natural for a dropdown). */
const sortOptions = (key: QuestionFilterKey, options: FacetOption[]): FacetOption[] =>
  key === 'year'
    ? [...options].sort((a, b) => Number(b.value) - Number(a.value))
    : [...options].sort((a, b) => a.value.localeCompare(b.value, 'en', { sensitivity: 'base' }));

/**
 * Options for one field, given only the fields above it in the cascade.
 *
 * `platformExams` are the exams the platform SHIPS banks for (installed or
 * not). They join the Exam list with a 0 count instead of being hidden — on a
 * fresh deploy the bank has no rows, so the Exam dropdown used to sit empty
 * while the "Question banks" panel two rows above listed JEE Main, NEET UG and
 * WBJEE. Zero-count options are only ever added at the TOP of the cascade, so
 * the "every option returns rows" promise still holds for subject/chapter/…
 */
export function optionsFor(
  combos: QuestionFacetCombo[],
  filters: QuestionFilterState,
  key: QuestionFilterKey,
  platformExams: readonly string[] = []
): FacetOption[] {
  const tally = new Map<string, number>();
  for (const combo of combos) {
    const value = comboValue(combo, key);
    // An untagged field (no topic, no year) is an absence, not an option.
    if (!value) continue;
    if (!matchesUpstream(combo, filters, key)) continue;
    tally.set(value, (tally.get(value) || 0) + (combo.n || 1));
  }
  if (key === 'exam') {
    for (const exam of platformExams) {
      const value = String(exam || '').trim();
      if (value && !tally.has(value)) tally.set(value, 0);
    }
  }
  return sortOptions(key, Array.from(tally, ([value, count]) => ({ value, count })));
}

export function buildFacetOptions(
  combos: QuestionFacetCombo[],
  filters: QuestionFilterState,
  platformExams: readonly string[] = []
): FacetOptions {
  return FILTER_ORDER.reduce((acc, key) => {
    acc[key] = optionsFor(combos, filters, key, platformExams);
    return acc;
  }, {} as FacetOptions);
}

/**
 * Drop selections the bank can no longer satisfy (exam switched, chapter gone).
 *
 * Walks the cascade top-down, so an upstream choice always wins: switching to
 * JEE Main keeps JEE Main and clears the NEET-only subject/chapter under it,
 * never the other way round. One pass is enough — each field is checked
 * against fields that have already been validated.
 *
 * A taxonomy we do not have yet prunes nothing: an unloaded list must never
 * look like "this value does not exist".
 */
export function pruneFilters(
  combos: QuestionFacetCombo[],
  filters: QuestionFilterState,
  platformExams: readonly string[] = []
): QuestionFilterState {
  // Nothing loaded yet (facets still in flight, or a genuinely empty bank):
  // prune nothing — an unloaded list must never look like "this value does not
  // exist", and a catalogue exam is a legal choice all by itself.
  if (!combos.length) return filters;
  let next = filters;
  for (const key of FILTER_ORDER) {
    const value = next[key];
    if (!value) continue;
    // A catalogue exam the bank has no rows for yet is a legal choice — the
    // admin picked it to see "install this bank", not to filter anything away.
    if (!optionsFor(combos, next, key, platformExams).some((o) => o.value === value)) next = { ...next, [key]: '' };
  }
  return next;
}

/** Fallback taxonomy built from rows already on screen, used when the facets
 *  endpoint is missing (older deploy) or errored — the dropdowns stay usable
 *  with whatever the current page proves exists. */
export function combosFromQuestions(
  rows: Array<{ examType?: string; subject?: string; chapter?: string; topic?: string; year?: number; difficulty?: string }>
): QuestionFacetCombo[] {
  const byKey = new Map<string, QuestionFacetCombo>();
  for (const row of rows) {
    const combo: QuestionFacetCombo = {
      exam: (row.examType || '').trim(),
      subject: (row.subject || '').trim(),
      chapter: (row.chapter || '').trim(),
      topic: (row.topic || '').trim(),
      year: Number(row.year) || 0,
      difficulty: (row.difficulty || '').trim(),
      n: 1,
    };
    const key = `${combo.exam}|${combo.subject}|${combo.chapter}|${combo.topic}|${combo.year}|${combo.difficulty}`;
    const hit = byKey.get(key);
    if (hit) hit.n += 1;
    else byKey.set(key, combo);
  }
  return Array.from(byKey.values());
}

export interface UseQuestionFiltersResult {
  filters: QuestionFilterState;
  setFilter: (key: QuestionFilterKey, value: string) => void;
  options: FacetOptions;
  search: string;
  setSearch: (value: string) => void;
  debouncedSearch: string;
  onlyMine: boolean;
  toggleOnlyMine: () => void;
  clearAll: () => void;
  activeCount: number;
  /** True once a taxonomy (server facets or on-screen fallback) is available. */
  facetsReady: boolean;
  /** True while the first taxonomy fetch is in flight — an empty dropdown then
   *  means "still loading", not "the bank has none of these". */
  facetsLoading: boolean;
  facetsTruncated: boolean;
  /** Feed the rows a panel just rendered — keeps the dropdowns alive when the
   *  facets endpoint is unavailable. */
  ingestQuestions: (
    rows: Array<{ examType?: string; subject?: string; chapter?: string; topic?: string; year?: number; difficulty?: string }>
  ) => void;
  reloadFacets: () => void;
  /** Ready to spread into `listPlatformQuestions`. */
  apiFilters: {
    exam?: string;
    subject?: string;
    chapter?: string;
    topic?: string;
    year?: number;
    difficulty?: string;
    search?: string;
  };
  /** Every subject/chapter/topic the bank knows — powers the add-form datalists. */
  knownValues: Record<'exam' | 'subject' | 'chapter' | 'topic', string[]>;
  /**
   * Exams the platform ships banks for (installed or not) — the Exam dropdown
   * lists them even with 0 banked rows, so this screen's exam list matches the
   * "Question banks" installer panel above it.
   */
  platformExams: string[];
}

/**
 * One hook both panels share: filter state, the bank's taxonomy, the derived
 * dropdown options, and the object the list API wants.
 *
 * @param profile  the signed-in admin (`{ id, email, role }`), forwarded to the API
 * @param onChange fired whenever a filter/search/scope changes — panels use it
 *                 to jump back to page 1, since page 3 of the old filter is
 *                 meaningless under the new one.
 */
export function useQuestionFilters(
  profile: { id: string; email?: string; role?: string },
  options?: { onChange?: () => void }
): UseQuestionFiltersResult {
  const onChange = options?.onChange;
  const [filters, setFilters] = React.useState<QuestionFilterState>(EMPTY_FILTERS);
  const [search, setSearchValue] = React.useState('');
  const [debouncedSearch, setDebouncedSearch] = React.useState('');
  const [onlyMine, setOnlyMine] = React.useState(false);
  const [serverCombos, setServerCombos] = React.useState<QuestionFacetCombo[] | null>(null);
  const [platformExams, setPlatformExams] = React.useState<string[]>([]);
  const [facetsLoading, setFacetsLoading] = React.useState(true);
  const [fallbackCombos, setFallbackCombos] = React.useState<QuestionFacetCombo[]>([]);
  const [truncated, setTruncated] = React.useState(false);
  const [reloadToken, setReloadToken] = React.useState(0);
  const authorId = onlyMine ? profile.id : '';

  React.useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  // The taxonomy is scoped the same way the list is: with "My uploads" on, the
  // dropdowns must only offer values that appear in YOUR rows.
  React.useEffect(() => {
    let alive = true;
    setFacetsLoading(true);
    // Older clients/tests can provide only the listing API. The rows loaded on
    // screen still feed fallbackCombos, so a missing facets endpoint/export
    // must degrade to those values instead of crashing the entire console.
    let facetsFn: typeof fetchQuestionFacets | undefined;
    try {
      facetsFn = fetchQuestionFacets;
    } catch {
      // Some module proxies throw while an absent named export is read.
      facetsFn = undefined;
    }
    if (typeof facetsFn !== 'function') {
      setFacetsLoading(false);
      setServerCombos(null);
      return () => { alive = false; };
    }
    facetsFn({ authorId: authorId || undefined }, profile).then((res) => {
      if (!alive) return;
      setFacetsLoading(false);
      if (res.ok && res.data) {
        setServerCombos(Array.isArray(res.data.combos) ? res.data.combos : []);
        setPlatformExams(Array.isArray(res.data.platformExams) ? res.data.platformExams.filter(Boolean) : []);
        setTruncated(Boolean(res.data.truncated));
      } else {
        // Keep whatever we had; the on-screen fallback takes over.
        setServerCombos(null);
      }
    });
    return () => {
      alive = false;
    };
  }, [authorId, profile, reloadToken]);

  const combos = React.useMemo(
    () => (serverCombos && serverCombos.length ? serverCombos : fallbackCombos),
    [serverCombos, fallbackCombos]
  );

  const facetOptions = React.useMemo(
    () => buildFacetOptions(combos, filters, platformExams),
    [combos, filters, platformExams]
  );

  const setFilter = React.useCallback(
    (key: QuestionFilterKey, value: string) => {
      setFilters((prev) => pruneFilters(combos, { ...prev, [key]: value }, platformExams));
      onChange?.();
    },
    [combos, platformExams, onChange]
  );

  const setSearch = React.useCallback(
    (value: string) => {
      setSearchValue(value);
      onChange?.();
    },
    [onChange]
  );

  const toggleOnlyMine = React.useCallback(() => {
    setOnlyMine((v) => !v);
    onChange?.();
  }, [onChange]);

  const clearAll = React.useCallback(() => {
    setFilters(EMPTY_FILTERS);
    setSearchValue('');
    setOnlyMine(false);
    onChange?.();
  }, [onChange]);

  const ingestQuestions = React.useCallback<UseQuestionFiltersResult['ingestQuestions']>((rows) => {
    if (!rows.length) return;
    setFallbackCombos((prev) => {
      const merged = new Map(prev.map((c) => [`${c.exam}|${c.subject}|${c.chapter}|${c.topic}|${c.year}|${c.difficulty}`, c]));
      for (const combo of combosFromQuestions(rows)) {
        const key = `${combo.exam}|${combo.subject}|${combo.chapter}|${combo.topic}|${combo.year}|${combo.difficulty}`;
        if (!merged.has(key)) merged.set(key, combo);
      }
      return merged.size === prev.length ? prev : Array.from(merged.values());
    });
  }, []);

  const reloadFacets = React.useCallback(() => setReloadToken((t) => t + 1), []);

  const apiFilters = React.useMemo(
    () => ({
      exam: filters.exam || undefined,
      subject: filters.subject || undefined,
      chapter: filters.chapter || undefined,
      topic: filters.topic || undefined,
      year: filters.year ? Number(filters.year) : undefined,
      difficulty: filters.difficulty || undefined,
      search: debouncedSearch.trim() || undefined,
    }),
    [filters, debouncedSearch]
  );

  const knownValues = React.useMemo(
    () => ({
      // `exam` is here so the ADD/EDIT forms can offer every exam the bank
      // really contains — a CSV-imported exam used to be invisible to them.
      // The platform's own catalogue is folded in too, so a question can be
      // filed under an exam whose bank has not been installed yet.
      exam: Array.from(new Set([...combos.map((c) => c.exam), ...platformExams].filter(Boolean))).sort((a, b) => a.localeCompare(b)),
      subject: Array.from(new Set(combos.map((c) => c.subject).filter(Boolean))).sort((a, b) => a.localeCompare(b)),
      chapter: Array.from(new Set(combos.map((c) => c.chapter).filter(Boolean))).sort((a, b) => a.localeCompare(b)),
      topic: Array.from(new Set(combos.map((c) => c.topic).filter(Boolean))).sort((a, b) => a.localeCompare(b)),
    }),
    [combos, platformExams]
  );

  const activeCount =
    FILTER_ORDER.filter((key) => Boolean(filters[key])).length + (search.trim() ? 1 : 0) + (onlyMine ? 1 : 0);

  return {
    filters,
    setFilter,
    options: facetOptions,
    search,
    setSearch,
    debouncedSearch,
    onlyMine,
    toggleOnlyMine,
    clearAll,
    activeCount,
    facetsReady: combos.length > 0,
    facetsLoading: facetsLoading && combos.length === 0,
    facetsTruncated: truncated,
    ingestQuestions,
    reloadFacets,
    apiFilters,
    knownValues,
    platformExams,
  };
}
