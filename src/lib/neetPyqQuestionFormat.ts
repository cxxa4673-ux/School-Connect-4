/**
 * Additional integrity checks for date-wise NEET-UG/AIPMT paper uploads. Other
 * Question Bank (practice/JEE/etc.) rows retain their existing flexible format.
 * A catalog-style sitting label opts a question into the richer PYQ contract.
 */
export interface DatedNeetPyqFields {
  examType: unknown;
  year?: unknown;
  shiftOrSet?: unknown;
  subject?: unknown;
  chapter?: unknown;
  topic?: unknown;
  explanation?: unknown;
  options?: unknown;
  correctOptionIndex?: unknown;
}

const DATED_NEET_SITTING = /^(\d{4})-\d{2}-\d{2} \| (?:NEET-UG|AIPMT) \| /;

export function isDatedNeetPaperLabel(examType: unknown, label: unknown): boolean {
  return String(examType || '').trim() === 'NEET UG' && DATED_NEET_SITTING.test(String(label || '').trim());
}

export function datedNeetPyqError(fields: DatedNeetPyqFields): string | null {
  if (String(fields.examType || '').trim() !== 'NEET UG') return null;
  const match = DATED_NEET_SITTING.exec(String(fields.shiftOrSet || '').trim());
  if (!match) return null; // ordinary NEET practice question, not a catalog paper

  if (Number(fields.year) !== Number(match[1]) || !Number.isInteger(Number(fields.year))) {
    return 'year paper ki date se match hona chahiye';
  }
  if (!['Physics', 'Chemistry', 'Biology'].includes(String(fields.subject || '').trim())) {
    return 'NEET PYQ subject Physics, Chemistry ya Biology hona chahiye';
  }
  if (!String(fields.chapter || '').trim()) return 'NEET PYQ ka chapter zaroori hai';
  if (!String(fields.topic || '').trim()) return 'NEET PYQ ka topic zaroori hai (students isi se filter karenge)';
  if (!Array.isArray(fields.options) || fields.options.length !== 4 || fields.options.some((o) => !String(o || '').trim())) {
    return 'NEET PYQ mein A–D ke chaaron options zaroori hain';
  }
  if (!Number.isInteger(fields.correctOptionIndex) || (fields.correctOptionIndex as number) < 0 || (fields.correctOptionIndex as number) >= fields.options.length) {
    return 'NEET PYQ ka verified correctOption A–D zaroori hai';
  }
  if (typeof fields.explanation !== 'string' || !fields.explanation.trim()) return 'NEET PYQ ka verified detailed explanation zaroori hai';
  if (fields.explanation.length > 10000) return 'NEET PYQ explanation 10000 characters se chhota rakhein';
  return null;
}
