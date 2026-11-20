/** IDs whose alternate answers are held only by the scoring server.
 * No answers belong in this client-safe list. Keep in sync with the server's
 * community alternative registry, as checked by its regression test.
 * A local primary key alone is not sufficient to grade these questions.
 */
export const SERVER_CHECK_COMMUNITY_IDS = [
  'bitsat-2021-013',
  'bitsat-2021-125',
  'mht-cet-2019-2nd-may-evening-shift-068',
  'mht-cet-2023-10th-may-morning-shift-069',
  'mht-cet-2025-21st-april-morning-shift-116',
  'jee-adv-jee-advanced-2014-paper-1-offline-011',
  'jee-adv-jee-advanced-2021-paper-1-online-020',
  'jee-adv-jee-advanced-2023-paper-1-online-008',
  'jee-adv-jee-advanced-2024-paper-2-online-019',
  'jee-adv-jee-advanced-2024-paper-2-online-025',
  'jee-adv-jee-advanced-2024-paper-2-online-030',
  'jee-adv-jee-advanced-2025-paper-1-online-008',
  'jee-adv-jee-advanced-2025-paper-1-online-032',
  'jee-adv-jee-advanced-2025-paper-1-online-015',
] as const;

const ids: ReadonlySet<string> = new Set(SERVER_CHECK_COMMUNITY_IDS);
export function requiresServerAnswerCheck(id: string): boolean {
  return ids.has(id);
}
