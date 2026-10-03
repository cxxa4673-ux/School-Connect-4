import { describe, it, expect } from 'vitest';
import {
  extractAndMatchSyllabus,
  cleanTopicLine,
  detectReducedStatus,
  convertToSyllabusChapters,
} from '../syllabusAiExtractor';
import type { SyllabusChapter } from '../../types';

describe('syllabusAiExtractor', () => {
  it('cleanTopicLine strips numbers, bullets and roman numerals', () => {
    expect(cleanTopicLine('1. Introduction to Motion')).toBe('Introduction to Motion');
    expect(cleanTopicLine('• Electric Field Lines')).toBe('Electric Field Lines');
    expect(cleanTopicLine('iv. Carnot Cycle')).toBe('Carnot Cycle');
    expect(cleanTopicLine('(a) Photoelectric effect')).toBe('Photoelectric effect');
  });

  it('detectReducedStatus accurately flags reduced or out of syllabus topics', () => {
    expect(detectReducedStatus('Van de Graaff Generator (Deleted in CBSE)')).toBe('out');
    expect(detectReducedStatus('Heat Engines (Reduced syllabus)')).toBe('reduced');
    expect(detectReducedStatus('Coulomb Law of Electrostatics')).toBe('in');
  });

  it('extracts chapters and micro-topics from raw text with cross-exam reuse', () => {
    const existingChapters: SyllabusChapter[] = [
      {
        id: 'ch_phy_thermo',
        subject: 'Physics',
        name: 'Thermodynamics',
        standardClass: 'Class 11',
        targetExam: 'JEE Main',
        exams: ['JEE Main'],
        weightagePercent: 6,
        expectedQuestions: 2,
        isHighYield: true,
        formulaSheetAvailable: true,
        status: 'Not Started',
        topics: [
          {
            id: 'top_thermo_first_law',
            name: 'First Law of Thermodynamics & Work Done',
            completed: false,
            difficulty: 'Medium',
            syllabusStatus: 'in',
            exams: ['JEE Main'],
          },
        ],
      },
    ];

    const rawSyllabusText = `
Chapter: Thermodynamics
1. First Law of Thermodynamics & Work Done
2. Carnot Engine (Reduced in NEET)
3. Entropy and Second Law

Chapter: Waves and Sound
• Wave Equation & Speed
• Doppler Effect (Deleted)
    `;

    const result = extractAndMatchSyllabus({
      rawText: rawSyllabusText,
      subject: 'Physics',
      standardClass: 'Class 11',
      targetExam: 'NEET UG',
      selectedExams: ['NEET UG', 'WBJEE'],
      existingChapters,
    });

    expect(result.metrics.totalChapters).toBe(2);
    expect(result.metrics.matchedTopics).toBe(1); // First law matched and reused!
    expect(result.metrics.reducedTopics).toBe(2); // Carnot engine + Doppler effect

    const thermoChap = result.chapters.find((c) => c.name.toLowerCase().includes('thermodynamics'));
    expect(thermoChap).toBeTruthy();
    expect(thermoChap?.id).toBe('ch_phy_thermo'); // Reused chapter ID
    expect(thermoChap?.exams).toContain('NEET UG');

    const firstLawTopic = thermoChap?.topics.find((t) => t.name.includes('First Law'));
    expect(firstLawTopic?.isMatched).toBe(true);
    expect(firstLawTopic?.id).toBe('top_thermo_first_law'); // Reused topic ID

    const converted = convertToSyllabusChapters(result.chapters);
    expect(converted.length).toBe(2);
    expect(converted[0].topics.length).toBe(3);
  });
});
