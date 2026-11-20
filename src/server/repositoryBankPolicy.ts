/**
 * These community PYQ banks must not be bulk-installed into database tables.
 * Their versioned content lives in the repository; Supabase is reserved for
 * lightweight state and other application data. This is a transition guard:
 * it does not itself implement repository-backed student access or activation.
 * The legacy JEE Main, NEET and WBJEE paths are intentionally untouched.
 */
export const REPOSITORY_PYQ_BANK_IDS = [
  'jee-advanced-pyq-1978-2025',
  'bitsat-pyq-2009-2025',
  'mht-cet-pyq-2019-2025',
  'kcet-community-pyq',
  'kcet-biology-community-pyq',
  'ap-eapcet-community-pyq',
  'tg-eapcet-community-pyq',
  'gujcet-community-pyq',
  'comedk-community-pyq',
  'viteee-community-pyq',
] as const;

const ids: ReadonlySet<string> = new Set(REPOSITORY_PYQ_BANK_IDS);
export function usesRepositoryBankStorage(bankId: string): boolean {
  return ids.has(bankId.trim());
}
