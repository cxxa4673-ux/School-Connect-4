import type { SubjectName, SyllabusChapter, SyllabusTopic } from '../types';

export interface ExtractedTopic {
  id: string;
  name: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  syllabusStatus: 'in' | 'reduced' | 'out';
  isMatched?: boolean;
  matchedFromExam?: string;
  depthNotes?: string;
}

export interface ExtractedChapter {
  id: string;
  name: string;
  subject: SubjectName;
  standardClass: string;
  targetExam: string;
  exams: string[];
  weightagePercent: number;
  expectedQuestions: number;
  isHighYield: boolean;
  topics: ExtractedTopic[];
}

export interface ExtractionMetrics {
  totalChapters: number;
  totalTopics: number;
  matchedTopics: number;
  newTopics: number;
  reducedTopics: number;
}

export interface ExtractionResult {
  chapters: ExtractedChapter[];
  metrics: ExtractionMetrics;
  warnings: string[];
  verifiedOfficialUpdates: string[];
}

/** Normalize strings for fuzzy similarity comparison (e.g. "Laws of Motion" -> "laws motion") */
function normalizeForComparison(str: string): string {
  return str
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .replace(/\b(and|of|the|in|to|for|a|an|with|at|by|on|its|their|application|introduction)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Check if two topic names share significant keyword similarity (>= 60% overlap) */
function areTopicsSimilar(topicA: string, topicB: string): boolean {
  const normA = normalizeForComparison(topicA);
  const normB = normalizeForComparison(topicB);

  if (normA === normB || normA.includes(normB) || normB.includes(normA)) {
    return true;
  }

  const wordsA = new Set(normA.split(' ').filter((w) => w.length > 2));
  const wordsB = new Set(normB.split(' ').filter((w) => w.length > 2));

  if (wordsA.size === 0 || wordsB.size === 0) return false;

  let common = 0;
  for (const w of wordsA) {
    if (wordsB.has(w)) common++;
  }

  const overlap = common / Math.min(wordsA.size, wordsB.size);
  return overlap >= 0.6;
}

/** Clean up line numbers, roman numerals, bullets from topic string */
export function cleanTopicLine(line: string): string {
  return line
    .replace(/^(\d+[\.\)\-:]|\([a-z0-9]+\)|[ivxIVX]+[\.\)\-:]|[•\*\-\–\—\>])\s*/i, '')
    .trim();
}

/** Detect if a topic is marked as reduced, deleted, or out of syllabus */
export function detectReducedStatus(text: string): 'reduced' | 'out' | 'in' {
  const lower = text.toLowerCase();
  if (
    lower.includes('deleted') ||
    lower.includes('removed') ||
    lower.includes('out of syllabus') ||
    lower.includes('not in syllabus') ||
    lower.includes('dropped')
  ) {
    return 'out';
  }
  if (
    lower.includes('reduced') ||
    lower.includes('qualitative only') ||
    lower.includes('no mathematical derivation') ||
    lower.includes('experimental only') ||
    lower.includes('no numericals')
  ) {
    return 'reduced';
  }
  return 'in';
}

/**
 * Intelligent AI Syllabus Extractor & Cross-Exam Matcher.
 *
 * 1. Parses raw text (from official board PDFs, NTA syllabus docs, textbook indices, or prompt).
 * 2. Compares extracted topics against existing master catalog (`existingChapters`).
 * 3. If a topic matches an existing topic (e.g. "Work Energy Theorem" in JEE & NEET),
 *    it reuses the stable `topic.id` and merges the exam tag to prevent duplication!
 * 4. If a topic is new, creates a stable ID and tags it.
 * 5. Returns a structured diff and metrics for Admin review before final publish.
 */
export function extractAndMatchSyllabus(params: {
  rawText: string;
  subject: SubjectName;
  standardClass: string;
  targetExam: string;
  existingChapters: SyllabusChapter[];
  selectedExams?: string[];
}): ExtractionResult {
  const { rawText, subject, standardClass, targetExam, existingChapters, selectedExams } = params;
  const examsList = selectedExams && selectedExams.length > 0 ? selectedExams : [targetExam];

  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const chaptersMap = new Map<string, ExtractedChapter>();
  let currentChapter: ExtractedChapter | null = null;
  const warnings: string[] = [];
  const verifiedOfficialUpdates: string[] = [];

  // Match existing chapters pool for cross-exam reuse
  const subjectPool = existingChapters.filter(
    (c) => c.subject === subject && (c.standardClass === standardClass || !standardClass)
  );

  let chapterIdx = 1;

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];

    // Explicit Chapter header marker (e.g. "Chapter: ...", "Chapter 1: ...", "Unit 2 - ...", "Module 3: ...")
    const isExplicitChapterHeader = /^(chapter|unit|module|section)[\s:\-]/i.test(rawLine);

    if (isExplicitChapterHeader) {
      const chapterName = cleanTopicLine(
        rawLine.replace(/^(chapter|unit|module|section)\s*(\d+|[ivx]+)?\s*[:\-\.]?\s*/i, '').trim()
      );

      if (chapterName.length > 1) {
        // Look up if chapter already exists in catalog
        const matchedExistingChapter = subjectPool.find((c) => areTopicsSimilar(c.name, chapterName));
        const chapterId = matchedExistingChapter
          ? matchedExistingChapter.id
          : `ch_${subject.toLowerCase().slice(0, 3)}_${Date.now().toString(36)}_${chapterIdx++}`;

        currentChapter = {
          id: chapterId,
          name: matchedExistingChapter ? matchedExistingChapter.name : chapterName,
          subject,
          standardClass: standardClass || 'Class 12',
          targetExam,
          exams: Array.from(new Set([...(matchedExistingChapter?.exams || []), ...examsList])),
          weightagePercent: matchedExistingChapter?.weightagePercent || 5,
          expectedQuestions: matchedExistingChapter?.expectedQuestions || 1,
          isHighYield: matchedExistingChapter?.isHighYield || false,
          topics: [],
        };

        chaptersMap.set(chapterId, currentChapter);
        continue;
      }
    }

    // Process as Topic line
    const cleanedTopic = cleanTopicLine(rawLine);
    if (!cleanedTopic || cleanedTopic.length < 2) continue;

    // If no chapter was declared yet, create a default container
    if (!currentChapter) {
      const defaultName = `${subject} Core Concepts`;
      const matchedDefault = subjectPool.find((c) => areTopicsSimilar(c.name, defaultName));
      const chapterId = matchedDefault
        ? matchedDefault.id
        : `ch_${subject.toLowerCase().slice(0, 3)}_${Date.now().toString(36)}_${chapterIdx++}`;

      currentChapter = {
        id: chapterId,
        name: matchedDefault ? matchedDefault.name : defaultName,
        subject,
        standardClass: standardClass || 'Class 12',
        targetExam,
        exams: Array.from(new Set([...(matchedDefault?.exams || []), ...examsList])),
        weightagePercent: 5,
        expectedQuestions: 1,
        isHighYield: false,
        topics: [],
      };
      chaptersMap.set(chapterId, currentChapter);
    }

    const status = detectReducedStatus(rawLine);
    if (status !== 'in') {
      verifiedOfficialUpdates.push(`Topic "${cleanedTopic}" marked as ${status.toUpperCase()} as per syllabus guidelines.`);
    }

    // Cross-Exam Matcher: Search existing topics in the subject pool
    let matchedExistingTopic: SyllabusTopic | undefined;
    let matchedExamOrigin = '';

    for (const poolChap of subjectPool) {
      const match = poolChap.topics.find((tp) => areTopicsSimilar(tp.name, cleanedTopic));
      if (match) {
        matchedExistingTopic = match;
        matchedExamOrigin = poolChap.targetExam || poolChap.exams?.[0] || 'Catalog';
        break;
      }
    }

    // Determine difficulty heuristic
    let difficulty: 'Easy' | 'Medium' | 'Hard' = matchedExistingTopic?.difficulty || 'Medium';
    if (/derivation|calculus|complex|advanced|cavity|multi-concept/i.test(cleanedTopic)) {
      difficulty = 'Hard';
    } else if (/definition|basic|introduction|overview|units|dimensions/i.test(cleanedTopic)) {
      difficulty = 'Easy';
    }

    const topicId = matchedExistingTopic
      ? matchedExistingTopic.id
      : `top_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

    currentChapter.topics.push({
      id: topicId,
      name: matchedExistingTopic ? matchedExistingTopic.name : cleanedTopic,
      difficulty,
      syllabusStatus: status,
      isMatched: Boolean(matchedExistingTopic),
      matchedFromExam: matchedExamOrigin || undefined,
      depthNotes:
        targetExam.includes('NEET')
          ? 'Speed & NCERT Direct Applications focus'
          : targetExam.includes('JEE')
          ? 'Calculus & Multi-concept numericals focus'
          : 'Board Theory & Standard Derivations',
    });
  }

  // Calculate metrics
  const chapters = Array.from(chaptersMap.values());
  let totalTopics = 0;
  let matchedTopics = 0;
  let newTopics = 0;
  let reducedTopics = 0;

  for (const ch of chapters) {
    for (const tp of ch.topics) {
      totalTopics++;
      if (tp.isMatched) matchedTopics++;
      else newTopics++;
      if (tp.syllabusStatus !== 'in') reducedTopics++;
    }
  }

  if (chapters.length === 0 && rawText.trim().length > 0) {
    warnings.push('No distinct chapter headers detected. Split into individual chapters using "Chapter: ...".');
  }

  return {
    chapters,
    metrics: {
      totalChapters: chapters.length,
      totalTopics,
      matchedTopics,
      newTopics,
      reducedTopics,
    },
    warnings,
    verifiedOfficialUpdates,
  };
}

/** Convert Extracted Chapters into Production Syllabus Chapters ready for database save */
export function convertToSyllabusChapters(extracted: ExtractedChapter[]): SyllabusChapter[] {
  return extracted.map((ch) => ({
    id: ch.id,
    subject: ch.subject,
    name: ch.name,
    standardClass: ch.standardClass,
    targetExam: ch.targetExam,
    exams: ch.exams && ch.exams.length > 0 ? ch.exams : [ch.targetExam],
    weightagePercent: ch.weightagePercent,
    expectedQuestions: ch.expectedQuestions,
    isHighYield: ch.isHighYield,
    formulaSheetAvailable: true,
    status: 'Not Started',
    topics: ch.topics.map((tp) => ({
      id: tp.id,
      name: tp.name,
      completed: false,
      difficulty: tp.difficulty,
      weightageLevel: 'Medium' as const,
      syllabusStatus: tp.syllabusStatus,
      exams: ch.exams,
    })),
  }));
}
