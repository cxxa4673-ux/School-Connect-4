/**
 * Alternative numerical keys explicitly recorded by the pinned ExamGOAL
 * community source (HostServer001/jee_mains_pyqs_data_base, da6d0b9).
 * Not independently certified against NTA final keys. The keys are tied to
 * immutable shipped question IDs and the expected primary value, so unrelated
 * numerical questions and edited/re-keyed questions cannot inherit them.
 * The existing database stores only one numeric key; this preserves the source's
 * discrete alternatives without widening the tolerance to accept values between.
 */
const JEE_NUMERICAL_ALTERNATIVES: Readonly<Record<string, readonly [number, number]>> = {
  'jee-eg-1l56yxdpa': [51, 103],
  'jee-eg-m6rp5ou4': [8, 6],
  'jee-eg-m9gxgbx3': [38, -38],
  'jee-eg-1ldu63yht': [6860, 3],
  'jee-eg-1l6p5woub': [15, 75],
  'jee-eg-m9ghxmzt': [4, 3.5],
  'jee-eg-1lgyfr0p4': [30, 60],
};

/** Server-side only: never embed the keys in questions_safe or browser bundles. */
export function jeeNumericalAlternatives(id: string, primary: unknown): readonly number[] {
  const values = JEE_NUMERICAL_ALTERNATIVES[id];
  return values && primary === values[0] ? [values[1]] : [];
}
