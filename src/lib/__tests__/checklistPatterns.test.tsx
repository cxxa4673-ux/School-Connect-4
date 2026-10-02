/** @vitest-environment jsdom */
import React from 'react';
import { PreparationProvider } from '../../context/PreparationContext';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { Flashcard } from '../../types';
const state = vi.hoisted(() => ({ currentExam: 'JEE Main', flashcards: [] as any[], questions: [] as any[], setCurrentView: vi.fn(), toggleBookmark: vi.fn(), currentUser: {id:'admin-test',name:'Admin',role:'institution_admin',accountType:'institution'}, institution:{id:'institution-test',name:'Test School',batches:[],teachers:[],enrolledStudents:[{studentId:'SC-STU-2222',studentName:'Test Learner'}]}, tests:[], testAttempts:[] }));
vi.mock('../../context/StudyContext', () => ({ useStudy: () => state, useStudyOptional: () => state }));
vi.mock('../../context/AppContext', () => ({ useApp: () => ({...state, refreshInstitutionLinks: async () => ({ ok: true, message: 'Refreshed' }), isBookmarked: () => false}) }));
vi.mock('../../services/aiService', () => ({ explainQuestionAI: vi.fn() }));
import { RevisionSchedule, revisionSchedule } from '../../components/dashboard/RevisionSchedule';
import { InstitutionDashboard } from '../../components/dashboard/InstitutionDashboard';
import { PYQExplorer } from '../../components/pyq/PYQExplorer';
afterEach(cleanup);
beforeEach(() => { state.flashcards=[]; state.questions=[]; vi.clearAllMocks(); });
const card = (id: string, dueAt: string | null) => ({id,dueAt,front:`Review ${id}`} as Flashcard);
describe('Revision schedule', () => {
  it('uses scheduled cards sorted by actual due dates, without mutating the deck', () => {
    const cards=[card('later','2026-09-12T00:00:00Z'), card('new',null), card('due','2026-09-08T00:00:00Z'),card('invalid','bad date')];
    expect(revisionSchedule(cards,new Date('2026-09-09T00:00:00Z')).map(({card,due})=>[card.id,due])).toEqual([['due',true],['later',false]]);
    expect(cards[0].id).toBe('later');
  });
  it('shows an honest first-use state and keeps the revision route', () => {
    render(<RevisionSchedule/>);
    expect(screen.getByText(/No reviews scheduled yet/)).toBeTruthy();
    expect(screen.queryByText(/Lens Maker|Aldol/)).toBeNull();
    fireEvent.click(screen.getByRole('button',{name:'Open Revision Studio'}));
    expect(state.setCurrentView).toHaveBeenCalledWith('revise');
  });
  it('distinguishes never-studied cards from scheduled reviews', () => {
    state.flashcards=[card('new',null)];render(<RevisionSchedule/>);
    expect(screen.getByText('1 new card ready to study.')).toBeTruthy();
  });
});
describe('PYQ home directory', () => {
  it('shows a first-use state without inventing questions', () => {
    render(<PreparationProvider><PYQExplorer/></PreparationProvider>); expect(screen.getByRole('status').textContent).toContain('No questions available yet');
  });
  it('leads from subject cards into the chapter flow, without the old filter panel', () => {
    state.questions=[{id:'q1',questionText:'Force equals mass times acceleration',subject:'Physics',examType:'JEE Main',chapter:'Laws of Motion',topic:'Force',year:2025,difficulty:'Easy',questionType:'MCQ',options:['A','B','C','D'],tags:[]}];
    render(<PreparationProvider><PYQExplorer/></PreparationProvider>);
    // the redundant home filter panel + stream are gone
    expect(screen.queryByLabelText('Search questions')).toBeNull();
    expect(screen.queryByRole('button',{name:'Clear all filters'})).toBeNull();
    // Only the bank's real Physics subject is shown to a real account.
    // Demo seed subjects belong to demo accounts, not this admin.
    const explorers = screen.getAllByRole('button',{name:'Explore chapters'});
    expect(explorers).toHaveLength(1);
    expect(screen.queryByText('Computer Science')).toBeNull();
    fireEvent.click(explorers[0]);
    expect(screen.getByLabelText('Search Physics chapters')).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:/Laws of Motion/}));
    expect(screen.getByRole('tablist',{name:'Laws of Motion sections'})).toBeTruthy();
    expect(state.toggleBookmark).not.toHaveBeenCalled();
  });
});

describe('Institution safe destination', () => {
  it('keeps roster navigation within permitted institution tests, not restricted syllabus', () => {
    render(<InstitutionDashboard initialTab="students" />);
    // Overview summary and roster row both name the selected learner.
    expect(screen.getAllByText('Test Learner').length).toBeGreaterThan(0);
    // The row action is now student-scoped (M4): it opens this institution's
    // own tests tab filtered to that student instead of navigating away.
    // The responsive roster renders mobile-card and desktop-table actions; use
    // the mobile card here, while the dashboard test covers the same handler.
    fireEvent.click(screen.getAllByLabelText('View tests for Test Learner')[0]);
    expect(state.setCurrentView).not.toHaveBeenCalled();
    expect(screen.queryByText('Student Syllabus Micro-Tracking Restricted')).toBeNull();
    expect(screen.getByText(/Schedule one from the Test Series/)).toBeTruthy();
  });
});
