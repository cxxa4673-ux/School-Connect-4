/** @vitest-environment jsdom */
import React from 'react';
import { PreparationProvider } from '../../context/PreparationContext';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { Flashcard } from '../../types';
const state = vi.hoisted(() => ({ currentExam: 'JEE Main', flashcards: [] as any[], questions: [] as any[], setCurrentView: vi.fn(), toggleBookmark: vi.fn(), currentUser: {id:'admin-test',name:'Admin',role:'institution_admin',accountType:'institution',schoolConnectId:'SC-INS-1',instituteDesignation:'principal'}, institution:{id:'institution-test',name:'Test School',schoolConnectId:'SC-INS-1',type:'School',city:'Kolkata',batches:[{id:'b1',institutionId:'institution-test',name:'Class 10 A',targetExam:'Boards',standardClass:'Class 10',teacherName:'',teacherId:'',studentCount:1,schedule:''}],teachers:[],enrolledStudents:[{studentId:'SC-STU-2222',studentName:'Test Learner',batchId:'b1',enrolledAt:'2026-04-02'}]}, tests:[], testAttempts:[] }));
vi.mock('../../context/StudyContext', () => ({ useStudy: () => state, useStudyOptional: () => state }));
vi.mock('../../context/AppContext', () => ({ useApp: () => ({...state, refreshInstitutionLinks: async () => ({ ok: true, message: 'Refreshed' }), isBookmarked: () => false}) }));
vi.mock('../../services/aiService', () => ({ explainQuestionAI: vi.fn() }));
// The campus register is a server read; with no backend it simply answers with
// an empty list, which is exactly the "no register yet" state the roster shows.
vi.mock('../../services/teacherClassroomService', () => ({
  fetchClassroom: vi.fn(async () => ({ ok: false, code: 'BACKEND_NOT_CONFIGURED', message: 'offline' })),
}));
import { RevisionSchedule, revisionSchedule } from '../../components/dashboard/RevisionSchedule';
import InstitutionStudents from '../../components/institution/InstitutionStudents';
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
  it('opens a student inside the campus console instead of navigating away', () => {
    render(<InstitutionStudents initialQuery="" openStudentId={null} onOpenStudent={() => {}} />);
    // The roster names the learner it holds, and the row is the way in.
    expect(screen.getAllByText('Test Learner').length).toBeGreaterThan(0);
    fireEvent.click(screen.getAllByRole('button', { name: 'Open' })[0]);
    // `onOpenStudent` is the console's own state, so nothing leaves the school:
    // no route change, and no student-only screen was reached.
    expect(state.setCurrentView).not.toHaveBeenCalled();
    expect(screen.queryByText('Student Syllabus Micro-Tracking Restricted')).toBeNull();
  });
});
