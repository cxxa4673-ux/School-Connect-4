import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { PRESENTATION_CONTRACT } from '../answerPresentation';

/**
 * The formatting contract is only worth having if BOTH halves hold:
 *   1. the model is told the markers (this file), and
 *   2. the renderer can actually paint every marker promised.
 *
 * A contract that promises `| a | b |` tables but is fed to a renderer that shows
 * pipes is worse than no contract: it makes the model write markup the student
 * then reads as punctuation. So this test reads the renderer's source and checks
 * each promise against it.
 */
const rendererSource = fs.readFileSync(
  path.resolve(__dirname, '../../utils/richBlocks.tsx'),
  'utf8'
);
const parserSource = fs.readFileSync(path.resolve(__dirname, '../../utils/aiText.ts'), 'utf8');

describe('PRESENTATION_CONTRACT', () => {
  it('promises only markers the renderer implements', () => {
    expect(PRESENTATION_CONTRACT).toContain('###');
    expect(parserSource).toContain('HEADING_RE');
    expect(PRESENTATION_CONTRACT).toContain('$...$');
    expect(PRESENTATION_CONTRACT).toContain('$$...$$');
    expect(PRESENTATION_CONTRACT).toContain('\\boxed');
    expect(rendererSource).toContain(`case 'math'`);
    expect(rendererSource).toContain(`case 'table'`);
    expect(rendererSource).toContain(`case 'list'`);
    expect(rendererSource).toContain(`case 'rule'`);
    expect(rendererSource).toContain(`case 'answer'`);
  });

  it('keeps the one marker the app VERIFIES on (`**Answer: <value>**`)', () => {
    // `answerCheck.extractClaimedAnswer()` reads this exact shape, and the chat
    // bubble turns it into the highlighted card. If the contract stops asking for
    // it, the green "verified" band silently stops appearing.
    expect(PRESENTATION_CONTRACT).toContain('**Answer: <value>**');
    expect(parserSource).toContain('ANSWER_LINE_RE');
    const server = fs.readFileSync(path.resolve(__dirname, '../../../server.ts'), 'utf8');
    expect(server).toContain('PRESENTATION_CONTRACT');
  });
});
