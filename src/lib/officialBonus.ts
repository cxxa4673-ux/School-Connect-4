/** Official JEE Advanced 2025 Paper 2 Physics Q4: marks to all.
 * Source: https://jeeadv.ac.in/past_qps/2025_2_English.pdf
 * Keep server-side and guard the legacy key/type in case a row is replaced.
 */
export function isOfficialBonus(id: string, questionType: string | null | undefined, primary: unknown): boolean {
  return id === 'jee-adv-jee-advanced-2025-paper-2-online-006'
    && questionType === 'single_correct' && primary === 1;
}
