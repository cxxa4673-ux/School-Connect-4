/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const state = vi.hoisted(() => ({
  currentUser: { id:'parent-1', role:'parent', name:'Parent', linkedChildIds:['SC-STU-1001', 'SC-STU-1002'], sentChildRequests:[{status:'accepted',studentSchoolConnectId:'SC-STU-1002',childName:'Second Child'}] },
  currentExam:'JEE Main', syllabus:[], childMirror:{}, classes:[], availableExams:[],
  studentSyllabusRecords: [{schoolConnectId:'SC-STU-1001',studentName:'First Child',targetExam:'JEE Main',subjectProgress:{},chapters:[{id:'one',name:'First child chapter',subject:'Physics',standardClass:'Class 12',topics:[{id:'t1',name:'Topic',completed:true}]}]}],
  childDisplayName:'First Child', setCurrentView:vi.fn(), openDirectChat:vi.fn(), institution:{batches:[],enrolledStudents:[]},
}));
vi.mock('../../../context/AppContext', () => ({ useApp: () => state }));
vi.mock('../../../lib/config', () => ({ getStorageMode: () => 'supabase' }));
vi.mock('../../study/ChapterLinks', () => ({ ChapterLinks: () => null }));
vi.mock('../../study/ChapterLibraryStrip', () => ({ ChapterLibraryStrip: () => null }));
import { SyllabusTracker } from '../SyllabusTracker';
beforeEach(() => sessionStorage.clear());
afterEach(cleanup);
describe('parent syllabus child isolation', () => {
  it('never displays a sibling record when the selected child has no syllabus record', () => {
    render(<SyllabusTracker />);
    expect(screen.getByText('First child chapter')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', {name:/Second Child \(SC-STU-1002\)/}));
    expect(screen.queryByText('First child chapter')).toBeNull();
    expect(screen.getByRole('heading', {name:/Second Child.s Academic Syllabus Tracker/})).toBeTruthy();
    expect(screen.queryByText(/preparedness for JEE Main/)).toBeNull();
  });
});
