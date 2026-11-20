/** Alternative answers for particular single-choice community PYQs.
 * These are not independently verified official keys. Keep this module on the
 * server: answer keys must not enter questions_safe or browser bundles.
 * Apply only while the stored primary key is the one against which the source
 * was checked; a re-keyed question must be reviewed again.
 */
const OPTION_ALTERNATIVES: Readonly<Record<string, readonly [number, ...number[]]>> = {
  'bitsat-2021-013': [2, 3],
  // The source keys A using both initial droplets' combined energy; the
  // printed stem can instead mean one smaller droplet, which yields B.
  'bitsat-2021-125': [0, 1],
  'mht-cet-2019-2nd-may-evening-shift-068': [1, 3],
  'mht-cet-2023-10th-may-morning-shift-069': [1, 3],
  'mht-cet-2025-21st-april-morning-shift-116': [1, 2],
};

/** Source: vaibhav25bcs10507-pixel/prj3 at 6a10c55ca0e1d2048e507af01d1849c857a194ef. */
const ADVANCED_NUMERICAL_ALTERNATIVES: Readonly<Record<string, readonly [number, ...number[]]>> = {
  'jee-adv-jee-advanced-2014-paper-1-offline-011': [2, 8],
  'jee-adv-jee-advanced-2021-paper-1-online-020': [8, 12],
  'jee-adv-jee-advanced-2023-paper-1-online-008': [80, 150, 220],
  'jee-adv-jee-advanced-2024-paper-2-online-019': [2, 6, 12],
  'jee-adv-jee-advanced-2024-paper-2-online-025': [4, 5],
  'jee-adv-jee-advanced-2024-paper-2-online-030': [3, 2],
  'jee-adv-jee-advanced-2025-paper-1-online-008': [0.5, 0.75],
  // Source accepts both ranges -29.95..-29.8 and 29.8..29.95; the stored
  // primary tolerance 0.075 applies equally to the alternate midpoint.
  'jee-adv-jee-advanced-2025-paper-1-online-032': [-29.875, 29.875],
};

/** IDs only, for checking that the client knows when local scoring is unsafe. */
export const communityAlternativeQuestionIds = [
  ...Object.keys(OPTION_ALTERNATIVES),
  ...Object.keys(ADVANCED_NUMERICAL_ALTERNATIVES),
  'jee-adv-jee-advanced-2025-paper-1-online-015',
];

export function communityOptionAlternatives(id: string, primary: unknown): readonly number[] {
  const values = OPTION_ALTERNATIVES[id];
  return values && primary === values[0] ? values : [];
}

/** Official JEE Advanced 2025 Paper 1 Physics Q12 has unequal disjoint ranges.
 * https://jeeadv.ac.in/past_qps/2025_1_English.pdf
 * Guard the stored first interval as well as the ID before adding the second. */
export function advancedNumericalAlternativeRanges(id: string, primary: unknown, tolerance: unknown): readonly (readonly [number, number])[] {
  return id === 'jee-adv-jee-advanced-2025-paper-1-online-015' && primary === 77 && tolerance === 2
    ? [[94, 95]] : [];
}

export function advancedNumericalAlternatives(id: string, primary: unknown): readonly number[] {
  const values = ADVANCED_NUMERICAL_ALTERNATIVES[id];
  return values && primary === values[0] ? values.slice(1) : [];
}
