/** Links point to NCERT's official English textbook PDFs, never republished files.
 * Editions/rationalisation may change; the official catalog is always available as fallback. */
export const NCERT_BOOKS = [
  {
    id: "keph1",
    name: "Physics XI · Part I",
    subject: "Physics",
    classLevel: 11,
    chapters: 7,
  },
  {
    id: "keph2",
    name: "Physics XI · Part II",
    subject: "Physics",
    classLevel: 11,
    chapters: 7,
  },
  {
    id: "kech1",
    name: "Chemistry XI · Part I",
    subject: "Chemistry",
    classLevel: 11,
    chapters: 6,
  },
  {
    id: "kech2",
    name: "Chemistry XI · Part II",
    subject: "Chemistry",
    classLevel: 11,
    chapters: 3,
  },
  {
    id: "kemh1",
    name: "Mathematics XI",
    subject: "Mathematics",
    classLevel: 11,
    chapters: 14,
  },
  {
    id: "kebo1",
    name: "Biology XI",
    subject: "Biology",
    classLevel: 11,
    chapters: 19,
  },
  {
    id: "leph1",
    name: "Physics XII · Part I",
    subject: "Physics",
    classLevel: 12,
    chapters: 8,
  },
  {
    id: "leph2",
    name: "Physics XII · Part II",
    subject: "Physics",
    classLevel: 12,
    chapters: 6,
  },
  {
    id: "lech1",
    name: "Chemistry XII · Part I",
    subject: "Chemistry",
    classLevel: 12,
    chapters: 5,
  },
  {
    id: "lech2",
    name: "Chemistry XII · Part II",
    subject: "Chemistry",
    classLevel: 12,
    chapters: 5,
  },
  {
    id: "lemh1",
    name: "Mathematics XII · Part I",
    subject: "Mathematics",
    classLevel: 12,
    chapters: 6,
  },
  {
    id: "lemh2",
    name: "Mathematics XII · Part II",
    subject: "Mathematics",
    classLevel: 12,
    chapters: 7,
  },
  {
    id: "lebo1",
    name: "Biology XII",
    subject: "Biology",
    classLevel: 12,
    chapters: 13,
  },
] as const;
export function ncertPdf(book: string, chapter: number) {
  const entry = NCERT_BOOKS.find((b) => b.id === book);
  if (
    !entry ||
    !Number.isInteger(chapter) ||
    chapter < 1 ||
    chapter > entry.chapters
  )
    return null;
  return `https://ncert.nic.in/textbook/pdf/${book}${String(chapter).padStart(2, "0")}.pdf`;
}
