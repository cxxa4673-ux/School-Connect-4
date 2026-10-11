/**
 * PYQ exam-label matching — tolerant by design.
 *
 * Admin panel me exam_type free-text hai (platformContent add/import se aata
 * hai), aur student ka PYQ Explorer uske PROFILE wale exam par lock hota hai.
 * Pehle filter EXACT string compare tha (`q.examType !== selectedExam`), to
 * admin ke 'NEET' vs profile ke 'NEET UG', ya 'JEE Mains' vs 'JEE Main' —
 * kuch bhi alag likha to student ko us exam ka EK bhi question nahi dikhta
 * tha, jabki admin panel sab dikhata tha. Yahi "admin me hai, user me nahi"
 * wala gap tha.
 *
 * Rule: normalise karke compare — case, spaces, dashes sab barabar; aur do
 * jaane-maane alias jod: NEET/AIPMT family ek hai, JEE Main/Mains family ek.
 */

const ALIASES: Record<string, string> = {
  neet: 'neetug',
  aipmt: 'neetug',
  jee: 'jeemain',
  jeemains: 'jeemain',
  mains: 'jeemain',
  advance: 'jeeadvance',
  jeeadvance: 'jeeadvance',
  jeeadvanced: 'jeeadvance',
  advanced: 'jeeadvance',
  // Board exams are one family (see examCatalog.BOARDS_FAMILY): the single
  // "Boards" option must still surface papers/chapters authored against the
  // older per-class CBSE labels, and vice versa.
  boards: 'boards',
  board: 'boards',
  cbse: 'boards',
  cbseclass10: 'boards',
  cbseclass11: 'boards',
  cbseclass12: 'boards',
  cbseboards: 'boards',
};

export function normExamKey(raw: string | null | undefined): string {
  const n = String(raw ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  return ALIASES[n] ?? n;
}

/** True jab question ka exam label chune hue exam ke barabar (tolerant) ho. */
export function examMatches(qExam: string | null | undefined, wanted: string | null | undefined): boolean {
  if (!wanted || wanted === 'All') return true;
  if (!qExam) return false;
  return normExamKey(qExam) === normExamKey(wanted);
}

/**
 * Bank me chune hue exam ka exact label dhundo (tolerant match se) — null agar
 * kuch na mile. PYQ Explorer isse `selectedExam` ko bank ki label par snap
 * karta hai taaki student ko dikhe, chahe admin ne thoda alag likha ho.
 */
export function findBankExamLabel(bankExams: string[], wanted: string | null | undefined): string | null {
  if (!wanted || wanted === 'All') return null;
  const want = normExamKey(wanted);
  return bankExams.find((e) => normExamKey(e) === want) ?? null;
}
