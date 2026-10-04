/** @vitest-environment jsdom */
/**
 * "Upload your own content" — does the bulk box offer the SAME fields the
 * Add Chapter form does?
 *
 * The box shipped three tabs but the syllabus sheet only understood
 * `standardClass, subject, chapter, topic, weightagePercent, difficulty,
 * isHighYield` — so a CSV could not carry the multi-exam tags, the expected
 * question count or the in/reduced/out pill that Add Chapter collects (and the
 * "Target Exam" dropdown was ignored outright). This boots the REAL provider
 * with a teacher account, uploads a real CSV, publishes it and checks the
 * stored chapter actually carries those fields.
 */
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProvider, useApp } from '../../../context/AppContext';
import { BulkContentUpload } from '../BulkContentUpload';
import { signupConfirmed } from '../../../lib/__tests__/sweepUtils';

vi.mock('../../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

let app: ReturnType<typeof useApp>;
function Probe() {
  app = useApp();
  return null;
}

const SYLLABUS_CSV = [
  'standardClass,subject,chapter,topic,difficulty,syllabusStatus,weightagePercent,expectedQuestions,isHighYield,targetExam,exams',
  'Class 12,Physics,Thermodynamics,Carnot Engine (Reduced in NEET),Hard,reduced,7,2,true,JEE Main,"JEE Main|NEET UG"',
  'Class 12,Physics,Thermodynamics,Van de Graaff Generator (Deleted),Easy,out,7,2,false,JEE Main,JEE Main',
  'Class 12,Physics,Thermodynamics,Second Law of Thermodynamics,Medium,in,7,2,false,JEE Main,JEE Main',
].join('\n');

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});
afterEach(() => cleanup());

describe('admin bulk upload — Add Chapter parity', () => {
  it('publishes a syllabus CSV with multi-exam tags, expected questions and in/reduced/out status', async () => {
    await signupConfirmed('teacher', 'bulk.teacher@local.test', 'Bulk Teacher');
    render(
      <AppProvider>
        <Probe />
        <BulkContentUpload />
      </AppProvider>,
    );
    await waitFor(() => expect(app.isAuthenticated).toBe(true));

    fireEvent.click(screen.getByRole('button', { name: /Syllabus/i }));
    const file = new File([SYLLABUS_CSV], 'syllabus.csv', { type: 'text/csv' });
    fireEvent.change(screen.getByLabelText('Upload syllabus sheet'), { target: { files: [file] } });

    // Preview must show what the sheet carried, not just a topic count.
    expect(await screen.findByText(/3 micro-topics detected/i)).toBeTruthy();
    expect(screen.getByText(/⚠️ 1 reduced/)).toBeTruthy();
    expect(screen.getByText(/🚫 1 out of syllabus/)).toBeTruthy();
    expect(screen.getByText(/2 Qs/)).toBeTruthy();
    // JEE Main + NEET UG pill dono preview me (default exam select ke alawa).
    expect(screen.getAllByText('NEET UG').length).toBeGreaterThan(1);

    fireEvent.click(screen.getByRole('button', { name: /Publish Syllabus/i }));

    await waitFor(() => {
      const saved = app.syllabus.find((c) => c.name === 'Thermodynamics' && c.subject === 'Physics');
      expect(saved).toBeTruthy();
      expect(saved?.exams).toEqual(['JEE Main', 'NEET UG']);
      expect(saved?.targetExam).toBe('JEE Main');
      expect(saved?.expectedQuestions).toBe(2);
      expect(saved?.isHighYield).toBe(true);
      expect(saved?.topics.map((t) => t.syllabusStatus)).toEqual(['reduced', 'out', 'in']);
    });
  });

  it('offers the PDF / link and description boxes on the study material tab', async () => {
    await signupConfirmed('teacher', 'bulk.teacher2@local.test', 'Bulk Teacher 2');
    render(
      <AppProvider>
        <Probe />
        <BulkContentUpload />
      </AppProvider>,
    );
    await waitFor(() => expect(app.isAuthenticated).toBe(true));

    fireEvent.click(screen.getByRole('button', { name: /Study material/i }));
    expect(screen.getByLabelText('Upload study material file')).toBeTruthy();
    expect(screen.getByLabelText('Upload PDF study material')).toBeTruthy();
    expect(screen.getByLabelText('PDF ya Drive link')).toBeTruthy();
    expect(screen.getByText(/Description \(optional/i)).toBeTruthy();
    expect(screen.getByRole('option', { name: 'Test Series' })).toBeTruthy();
  });
});
