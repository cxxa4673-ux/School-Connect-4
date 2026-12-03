/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { requestParentSyllabusChild } from '../../../lib/parentSyllabusHandoff';
const state = vi.hoisted(() => ({ currentUser: {} as any, studentSyllabusRecords: [] as any[], childMirror: {} as any, institution: null as any, setCurrentView: vi.fn() }));
vi.mock('../../../context/AppContext', () => ({ useApp: () => state }));
vi.mock('../../../lib/config', () => ({ getStorageMode: () => 'local' }));
vi.mock('../../../lib/userScope', () => ({ isDemoUser: () => false }));
vi.mock('../SyllabusTracker', () => ({ SyllabusTracker: () => <div>Parent full tracker</div> }));
vi.mock('../SyllabusTrackerDesk', () => ({ SyllabusTracker: () => <div>Teacher full tracker</div> }));
import { SharedSyllabusOverview } from '../SharedSyllabusOverview';
const chapter = (name:string, subject='Physics') => ({ id:name, name, subject, standardClass:'Class 12', status:'In Progress', topics:[{id:'a',name:'Topic A',completed:true},{id:'b',name:'Topic B',completed:false}] });
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); vi.clearAllMocks(); state.currentUser={id:'parent',role:'parent',linkedChildIds:['SC-STU-111','SC-STU-222']}; state.institution=null; state.studentSyllabusRecords=[{studentId:'c1',schoolConnectId:'SC-STU-111',studentName:'First',enrolledBatch:'b1',chapters:[chapter('First record')]},{studentId:'c2',schoolConnectId:'SC-STU-222',studentName:'Second',enrolledBatch:'b2',chapters:[chapter('Second record')]},{studentId:'other',schoolConnectId:'SC-STU-999',studentName:'Other',enrolledBatch:'private',chapters:[chapter('Private record')]}]; state.childMirror={'SC-STU-111':{syllabus:[chapter('First mirror')]},'SC-STU-222':{syllabus:[chapter('Second mirror')]}}; });
afterEach(cleanup);
describe('shared syllabus layout', () => {
  it('uses only a linked child mirror and preserves a selected-child handoff to the full tracker', () => {
    requestParentSyllabusChild('parent','SC-STU-222');
    render(<SharedSyllabusOverview />);
    expect(screen.getByText('Second mirror')).toBeTruthy();
    expect(screen.queryByText('First mirror')).toBeNull();
    expect(screen.queryByText('Private record')).toBeNull();
    expect(screen.getByText('1 of 2 topics completed')).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Child details & contacts'}));
    expect(screen.getByText('Parent full tracker')).toBeTruthy();
    expect(JSON.parse(sessionStorage.getItem('sc_parent_active_child') || '{}').childId).toBe('SC-STU-222');
  });
  it('groups subject and class while retaining curriculum order within each group', () => {
    state.childMirror['SC-STU-111'].syllabus = [chapter('Physics first'), chapter('Chemistry first', 'Chemistry'), chapter('Physics second'), {...chapter('Earlier class'), standardClass:'Class 11'}];
    render(<SharedSyllabusOverview />);
    const rows = [...document.querySelectorAll('.sy-row .sy-chapter strong')].map(el => el.textContent);
    expect(rows).toEqual(['Chemistry first', 'Earlier class', 'Physics first', 'Physics second']);
  });
  it('does not use a child record when a local mirror is unavailable', () => {
    state.childMirror={}; render(<SharedSyllabusOverview />);
    expect(screen.getByText('No syllabus progress is available for this selection.')).toBeTruthy();
    expect(screen.queryByText('First record')).toBeNull();
    expect(screen.queryByText('Private record')).toBeNull();
  });
  it('shows the faculty subject and lets the teacher switch it without widening the student roster', () => {
    state.currentUser={id:'teacher',role:'teacher',subject:'Chemistry',enrolledBatches:['b1']};
    state.studentSyllabusRecords[0].chapters=[chapter('Physics record'),chapter('Chemistry record','Chemistry')];
    render(<SharedSyllabusOverview />);
    expect(screen.getByText('Chemistry Portal')).toBeTruthy();
    expect(screen.getByText('Chemistry record')).toBeTruthy();
    expect(screen.queryByText('Physics record')).toBeNull();
    fireEvent.change(screen.getByRole('combobox',{name:'Teacher subject'}),{target:{value:'Physics'}});
    expect(screen.getByText('Physics Portal')).toBeTruthy();
    expect(screen.getByText('Physics record')).toBeTruthy();
    expect(screen.queryByText('Private record')).toBeNull();
  });
  it('shows only assigned teacher batches and retains their curriculum tools', () => {
    state.currentUser={id:'teacher',role:'teacher',subject:'Physics',enrolledBatches:['b1']};
    state.institution={batches:[{id:'private',teacherId:'another'}]};
    render(<SharedSyllabusOverview />);
    expect(screen.getByText('First record')).toBeTruthy();
    expect(screen.queryByText('Private record')).toBeNull();
    expect(screen.queryByRole('option',{name:'Other'})).toBeNull();
    fireEvent.click(screen.getByRole('button',{name:'Student roster & curriculum tools'}));
    expect(screen.getByText('Teacher full tracker')).toBeTruthy();
  });
});
