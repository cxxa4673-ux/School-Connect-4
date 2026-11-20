/**
 * Known community PYQs whose stored answer cannot safely be scored.
 * IDs are public, not answer keys. Remove an ID only after reviewing the full
 * question, options and key against an authoritative source and updating tests.
 * See reports/pyq-migration/other-exams-progress.md for evidence and limits.
 */
export const DISPUTED_PYQ_IDS = [
  // Mutually contradictory selected statements; reproductions disagree.
  'jee-adv-iit-jee-2006-039',
  // Duplicated, malformed choices and a mathematically incorrect solution.
  'bitsat-2017-114',
  // Key is for signed temperature change although the stem asks for a drop.
  'bitsat-2018-019',
] as const;

const disputedIds: ReadonlySet<string> = new Set(DISPUTED_PYQ_IDS);
export function isDisputedPyq(id: string): boolean {
  return disputedIds.has(id);
}

export function containsDisputedPyq(questions: readonly { id: string }[]): boolean {
  return questions.some(q => isDisputedPyq(q.id));
}
