/** @vitest-environment jsdom */
import React from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TestAttempt } from '../../../types';

const state = vi.hoisted(() => ({
  currentUser: {
    id: 'parent-1',
    name: 'Pooja Parent',
    email: 'parent@example.com',
    role: 'parent',
    linkedChildIds: [] as string[],
    sentChildRequests: [] as any[],
  } as any,
  sendChildLinkRequest: vi.fn(),
  cancelChildLinkRequest: vi.fn(),
  unlinkChild: vi.fn(),
  refreshLinkStatus: vi.fn(),
  testAttempts: [] as TestAttempt[],
  tests: [] as any[],
  studentSyllabusRecords: [] as any[],
  childMirror: {} as Record<string, any>,
  viewAttemptResult: vi.fn(),
  setCurrentView: vi.fn(),
  openDirectChat: vi.fn(),
  childDisplayName: 'Aarav Student',
}));

vi.mock('../../../context/AppContext', () => ({ useApp: () => state }));
vi.mock('../../../lib/config', () => ({ getStorageMode: () => 'local' }));
vi.mock('../../../services/aiService', () => ({ getProgressReport: vi.fn() }));
vi.mock('../../../utils/pdfExport', () => ({ exportProgressReport: vi.fn() }));
vi.mock('../../../utils/whatsappShare', () => ({ shareToWhatsApp: vi.fn() }));
vi.mock('../../../services/learnerClassroomService', () => ({ fetchLearnerClassroom: vi.fn().mockResolvedValue({ok: true, data: { student: {id:'student-1', name:'Aarav'}, campus: null, batch: null, attendance: [], timetable: [], assignments: [], marks: [], submissions: [] }}) }));
vi.mock('../../settings/NotificationSettings', () => ({ NotificationSettings: () => null }));

import { getProgressReport } from '../../../services/aiService';
import { exportProgressReport } from '../../../utils/pdfExport';
import { shareToWhatsApp } from '../../../utils/whatsappShare';
import { fetchLearnerClassroom } from '../../../services/learnerClassroomService';
import { ParentDashboard } from '../ParentDashboard';

const parent = () => ({
  id: 'parent-1',
  name: 'Pooja Parent',
  email: 'parent@example.com',
  role: 'parent',
  linkedChildIds: [],
  sentChildRequests: [],
});

const attempt: TestAttempt = {
  id: 'attempt-ray-1',
  testId: 'test-ray-1',
  testTitle: 'Ray Optics Mock',
  userId: 'student-1',
  userName: 'Aarav Student',
  userSchoolConnectId: 'SC-STU-2048',
  targetExam: 'JEE Main',
  startedAt: '2026-09-30T10:00:00.000Z',
  completedAt: '2026-09-30T11:00:00.000Z',
  totalQuestions: 10,
  attemptedQuestions: 9,
  correctAnswers: 8,
  incorrectAnswers: 1,
  unattempted: 1,
  score: 32,
  maxScore: 40,
  accuracy: 85,
  percentile: 91,
  timeSpentSeconds: 3600,
  subjectScores: {},
  questionResponses: {},
  aiAnalysis: { weakTopics: ['Lens maker formula'] } as any,
};

const syllabus = [
  {
    id: 'chapter-ray',
    subject: 'Physics',
    name: 'Ray Optics',
    standardClass: 'Class 12',
    weightagePercent: 10,
    topics: [
      { id: 'topic-1', name: 'Refraction', completed: true },
      { id: 'topic-2', name: 'Lenses', completed: false },
    ],
  },
];

const mount = (initialTab?: 'overview' | 'reports' | 'link' | 'tests') =>
  render(<ParentDashboard initialTab={initialTab} />);

const linkChild = () => {
  state.currentUser = { ...parent(), linkedChildIds: ['SC-STU-2048'] };
  state.childMirror = {
    'SC-STU-2048': { testAttempts: [attempt], syllabus },
  };
  state.childDisplayName = 'Aarav Student';
};

beforeEach(() => {
  sessionStorage.clear();
  state.tests = [];
  vi.mocked(fetchLearnerClassroom).mockReset().mockResolvedValue({ok: true, data: { student: {id:'student-1', name:'Aarav'}, campus: null, batch: null, attendance: [], timetable: [], assignments: [], marks: [], submissions: [] }});
  state.currentUser = parent();
  state.sendChildLinkRequest.mockReset().mockResolvedValue({ ok: true, message: 'Link request sent — waiting for the student to accept.' });
  state.cancelChildLinkRequest.mockReset().mockResolvedValue({ ok: true, message: 'Request cancelled.' });
  state.unlinkChild.mockReset().mockResolvedValue({ ok: true, message: 'Child unlinked.' });
  state.refreshLinkStatus.mockReset().mockResolvedValue({ ok: true, message: 'Links refreshed.' });
  state.testAttempts = [];
  state.studentSyllabusRecords = [];
  state.childMirror = {};
  state.viewAttemptResult.mockReset();
  state.setCurrentView.mockReset();
  state.openDirectChat.mockReset().mockResolvedValue({ ok: true, message: 'Chat opened.' });
  state.childDisplayName = 'Aarav Student';
  vi.mocked(getProgressReport).mockReset().mockResolvedValue({
    reportTitle: 'Aarav progress report',
    generatedDate: '2 Oct 2026',
    executiveSummary: 'Aarav is progressing steadily.',
    attendanceAndEffort: '',
    keyStrengths: ['Strong accuracy'],
    areasNeedingSupport: ['Lens maker formula'],
    parentActionableAdvice: 'Review one weak topic together this week.',
    institutionRating: '',
    source: 'local',
  });
});

afterEach(cleanup);

describe('Parent dashboard', () => {
  it('opens as a clear dashboard with honest empty states and all four sections', () => {
    mount();

    expect(screen.getByRole('heading', { name: 'Child Live Overview' })).toBeTruthy();
    expect(screen.getByText('No child linked yet.')).toBeTruthy();
    for (const label of ['Open Overview', 'Open AI reports', 'Open Scorecards', 'Open Link child']) {
      expect(screen.getByRole('button', { name: label })).toBeTruthy();
    }
    expect(screen.queryByText(/Study Attendance/)).toBeNull();
  });

  it('parent section navigation updates the route instead of leaving the sidebar behind', () => {
    mount();

    fireEvent.click(screen.getByRole('button', { name: 'Open AI reports' }));
    expect(state.setCurrentView).toHaveBeenCalledWith('parent-reports');
    fireEvent.click(screen.getByRole('button', { name: 'Open Link child' }));
    expect(state.setCurrentView).toHaveBeenCalledWith('parent-link');
    fireEvent.click(screen.getByRole('button', { name: 'Open Scorecards' }));
    expect(state.setCurrentView).toHaveBeenCalledWith('parent-tests');
  });

  it('shows all four real parent destinations in the mobile section strip and keeps desktop unchanged', () => {
    const previousWidth = window.innerWidth;
    Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: 390 });
    window.dispatchEvent(new Event('resize'));
    const view = mount();
    const nav = screen.getByRole('navigation', { name: 'Parent sections' });
    const pill = (label: string) =>
      Array.from(nav.querySelectorAll('button')).find((button) => button.textContent?.includes(label)) as HTMLButtonElement;

    fireEvent.click(pill('AI Progress Guard'));
    expect(state.setCurrentView).toHaveBeenLastCalledWith('parent-reports');
    fireEvent.click(pill('CBT Scorecards'));
    expect(state.setCurrentView).toHaveBeenLastCalledWith('parent-tests');
    fireEvent.click(pill('Link Child'));
    expect(state.setCurrentView).toHaveBeenLastCalledWith('parent-link');

    view.unmount();
    Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: 1280 });
    window.dispatchEvent(new Event('resize'));
    mount();
    expect(screen.queryByRole('navigation', { name: 'Parent sections' })).toBeNull();
    Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: previousWidth });
    window.dispatchEvent(new Event('resize'));
  });

  it('sends a real child-link request and shows the returned status', async () => {
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'Open Link child' }));
    fireEvent.change(screen.getByLabelText('Child’s School-Connect ID'), {
      target: { value: 'SC-STU-2048' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send link request' }));

    await waitFor(() => expect(state.sendChildLinkRequest).toHaveBeenCalledWith('SC-STU-2048'));
    expect((await screen.findByRole('status')).textContent).toMatch(/waiting for the student to accept/i);
  });

  it('uses the linked child’s own data and opens a scorecard from the responsive list', async () => {
    linkChild();
    mount();

    expect(await screen.findByRole('heading', { name: 'Child Live Overview' })).toBeTruthy();
    expect(screen.getByText('Aarav Student')).toBeTruthy();
    expect(screen.getAllByText('85%').length).toBeGreaterThan(0);
    expect(screen.getByText('1 of 2 topics complete')).toBeTruthy();

    const openResultButtons = screen.getAllByRole('button', { name: 'Open full result for Ray Optics Mock' });
    fireEvent.click(openResultButtons[0]);
    expect(state.viewAttemptResult).toHaveBeenCalledWith(attempt);
  });

  it('opens Chat and reports a real failure instead of silently doing nothing', async () => {
    linkChild();
    state.openDirectChat.mockResolvedValue({ ok: false, message: 'Chat could not be opened.' });
    mount();

    fireEvent.click(screen.getByRole('button', { name: 'Chat with child' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Chat could not be opened.');
    expect(state.openDirectChat).toHaveBeenCalledWith('SC-STU-2048', 'Aarav Student');
  });

  it('generates the report from the active child’s data and navigates to the result', async () => {
    linkChild();
    mount();

    fireEvent.click(screen.getByRole('button', { name: 'Generate AI report' }));
    expect(await screen.findByRole('heading', { name: 'Aarav progress report' })).toBeTruthy();
    expect(state.setCurrentView).toHaveBeenCalledWith('parent-reports');
    expect(getProgressReport).toHaveBeenCalledWith('Aarav Student', [attempt], syllabus, 'parent');
  });
});

describe('redesigned parent overview', () => {
  it('renders real classroom data, filters assignments and changes children without retaining the previous child', async () => {
    const { fetchLearnerClassroom } = await import('../../../services/learnerClassroomService');
    const day = (await import('../../../lib/appDate')).dateInAppZone();
    const dayOfWeek = (await import('../../../lib/learnerCampus')).weekdayIndex();
    const payload = (name: string, title: string) => ({
      student: { id: name, name }, campus: { name: `${name} School`, code: 'SC-INS-1234' }, batch: { id: 'b1', name: 'Class A' },
      attendance: [{ date: day, status: 'present' }],
      timetable: [{ id: 'p1', dayOfWeek, periodNo: 1, subject: 'Physics', teacherName: 'Teacher', room: '', startTime: '08:00', endTime: '09:00' }],
      assignments: [{ id: 'a1', title, subject: 'Physics', type: 'Homework', instructions: '', setOn: day, dueDate: null, criteria: [], createdAt: day }],
      marks: [], submissions: [],
    });
    vi.mocked(fetchLearnerClassroom).mockImplementation(async (_profile, childId) => ({ok: true, data: childId === 'SC-STU-2048' ? payload('First', 'First homework') : payload('Second', 'Second homework')}));
    state.currentUser = { ...parent(), linkedChildIds: ['SC-STU-2048','SC-STU-2049'], sentChildRequests: [{ status:'accepted', studentSchoolConnectId:'SC-STU-2049', childName:'Second Child' }] };
    state.childMirror = { 'SC-STU-2048': { testAttempts: [attempt], syllabus }, 'SC-STU-2049': { testAttempts: [], syllabus: [] } };
    mount();
    expect(await screen.findByText('First School')).toBeTruthy();
    expect(screen.getByText('First homework')).toBeTruthy();
    expect(screen.getByText('1/1 marked days present')).toBeTruthy();
    expect(screen.getByText('Teacher')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Submitted' }));
    expect(screen.queryByText('First homework')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'All' }));
    fireEvent.change(screen.getByLabelText('Choose child'), { target: { value: 'SC-STU-2049' } });
    expect(await screen.findByText('Second School')).toBeTruthy();
    expect(screen.getByText('Second homework')).toBeTruthy();
    expect(screen.queryByText('First homework')).toBeNull();
    expect(screen.queryByText('Ray Optics Mock')).toBeNull();
    expect(fetchLearnerClassroom).toHaveBeenLastCalledWith(expect.objectContaining({ id:'parent-1' }), 'SC-STU-2049');
    fireEvent.click(screen.getByRole('button', { name: 'View Syllabus Progress' }));
    expect(state.setCurrentView).toHaveBeenCalledWith('syllabus');
    expect(JSON.parse(sessionStorage.getItem('sc_pending_parent_syllabus_child') || '{}')).toEqual({ parentId:'parent-1', childId:'SC-STU-2049' });
  });

  it('opens the four new resources without replacing the existing parent tabs', async () => {
    linkChild(); mount();
    for (const [button, page] of [['Assigned Test Series','assigned'], ['Attendance Record','attendance'], ['Timetable & Homework','timetable'], ['Help & Support','help']] as const) {
      fireEvent.click(screen.getByRole('button', { name: button }));
      expect(screen.getByTestId(`parent-detail-${page}`)).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Open Scorecards' })).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'Back to overview' }));
    }
  });

  it('does not show a previous child’s delayed classroom data in the new detail page', async () => {
    let resolveFirst!: (value: any) => void;
    const today = (await import('../../../lib/appDate')).dateInAppZone();
    const payload = (title: string) => ({ student:{id:title,name:title}, campus:null, batch:{id:'batch',name:'Class'}, attendance:[], timetable:[], assignments:[{id:title,title,subject:'',type:'Homework',instructions:'',setOn:today,dueDate:null,criteria:[],createdAt:today}], marks:[], submissions:[] });
    vi.mocked(fetchLearnerClassroom).mockImplementation((_profile, childId) => childId === 'SC-STU-2048' ? new Promise(resolve => { resolveFirst = resolve; }) : Promise.resolve({ok:true,data:payload('Second child homework')}));
    state.currentUser = { ...parent(), linkedChildIds:['SC-STU-2048','SC-STU-2049'], sentChildRequests:[{status:'accepted',studentSchoolConnectId:'SC-STU-2049',childName:'Second'}] };
    state.childMirror = { 'SC-STU-2048':{testAttempts:[],syllabus:[]}, 'SC-STU-2049':{testAttempts:[],syllabus:[]} };
    mount();
    fireEvent.change(screen.getByLabelText('Choose child'), { target:{value:'SC-STU-2049'} });
    fireEvent.click(screen.getByRole('button', {name:'Timetable & Homework'}));
    expect(await screen.findByText('Second child homework')).toBeTruthy();
    await act(async () => resolveFirst({ok:true,data:payload('Previous child homework')}));
    expect(screen.queryByText('Previous child homework')).toBeNull();
    expect(screen.getByText('Second child homework')).toBeTruthy();
  });

  it('shows missing classroom sources as unavailable instead of inventing status', async () => {
    vi.mocked(fetchLearnerClassroom).mockResolvedValueOnce({ ok:true, data: {
      student:{id:'student-1', name:'Aarav'}, campus:{code:'SC-INS-1',name:'School'}, batch:{id:'b1',name:'Class A'},
      attendance:[], timetable:[], assignments:[{id:'a1',title:'Worksheet',subject:'Maths',type:'Homework',instructions:'',setOn:'2026-11-01',dueDate:null,criteria:[],createdAt:'2026-11-01'}],
      marks:[], submissions:[], missing:['attendance','timetable','submissions'],
    }});
    linkChild(); mount();
    expect(await screen.findByText('Status unavailable')).toBeTruthy();
    expect(screen.getByText('Attendance unavailable')).toBeTruthy();
    expect(screen.getByText('Timetable unavailable.')).toBeTruthy();
    expect(screen.queryByRole('button', { name:'Pending' })).toBeNull();
  });

  it('surfaces classroom failures and retries without inventing records', async () => {
    const { fetchLearnerClassroom } = await import('../../../services/learnerClassroomService');
    vi.mocked(fetchLearnerClassroom).mockResolvedValueOnce({ ok:false, message:'Classroom unavailable.' });
    linkChild(); mount();
    expect(await screen.findByText('Classroom unavailable.')).toBeTruthy();
    expect(screen.getByText('Attendance unavailable')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name:'Refresh class details' }));
    await waitFor(() => expect(fetchLearnerClassroom).toHaveBeenCalledTimes(2));
  });
});


describe('redesigned parent scorecards', () => {
  it('renders real scores, catalogue types, search, filters and the original full-result action', () => {
    linkChild();
    const other = { ...attempt, id:'a2', testId:'unknown', testTitle:'Chemistry quiz', score:18, maxScore:20, accuracy:90, percentile:null, aiAnalysis:undefined };
    state.childMirror['SC-STU-2048'].testAttempts = [attempt, other];
    state.tests = [{ id:'test-ray-1', testType:'Full Mock' }];
    mount('tests');
    expect(screen.getByRole('heading', {name:'CBT Test Scorecards'})).toBeTruthy();
    expect(screen.getByText('18/20')).toBeTruthy();
    expect(screen.getByText('88%')).toBeTruthy();
    expect(screen.getByText('Lens maker formula')).toBeTruthy();
    expect(screen.getByText('91 %ile')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', {name:'Full Mock'}));
    expect(screen.getByText('Ray Optics Mock')).toBeTruthy();
    expect(screen.queryByText('Chemistry quiz')).toBeNull();
    fireEvent.click(screen.getByRole('button', {name:'All Tests'}));
    fireEvent.change(screen.getByLabelText('Search tests'), {target:{value:'chemistry'}});
    expect(screen.getByText('Chemistry quiz')).toBeTruthy();
    expect(screen.queryByText('Ray Optics Mock')).toBeNull();
    fireEvent.click(screen.getByRole('button', {name:'Open full result for Chemistry quiz'}));
    expect(state.viewAttemptResult).toHaveBeenCalledWith(other);
  });
  it('handles an unlinked parent and preserves the authorized selected child across remounts', () => {
    const empty = mount('tests');
    expect(screen.getAllByText('Link a child to see their results.').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', {name:'Link a child'}));
    expect(state.setCurrentView).toHaveBeenCalledWith('parent-link');
    empty.unmount();
    state.currentUser = {...parent(), linkedChildIds:['SC-STU-2048','SC-STU-2049'], sentChildRequests:[{status:'accepted',studentSchoolConnectId:'SC-STU-2049',childName:'Second Child'}]};
    state.childMirror = {'SC-STU-2048':{testAttempts:[attempt], syllabus}, 'SC-STU-2049':{testAttempts:[{...attempt,id:'second',testTitle:'Second result'}],syllabus:[]}};
    const first = mount();
    fireEvent.change(screen.getByLabelText('Choose child'), {target:{value:'SC-STU-2049'}});
    first.unmount();
    mount('tests');
    expect((screen.getByLabelText('Choose child') as HTMLSelectElement).value).toBe('SC-STU-2049');
    expect(screen.getByText('Second result')).toBeTruthy();
    expect(screen.queryByText('Ray Optics Mock')).toBeNull();
  });
});


describe('redesigned family access', () => {
  it('keeps refresh, pending cancellation, rejected retry, unlink and child switching', async () => {
    linkChild();
    state.currentUser.sentChildRequests = [
      { id:'pending-1', childId:'SC-STU-2049', status:'pending' },
      { id:'rejected-1', childId:'SC-STU-2050', status:'rejected' },
    ];
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    mount('link');
    expect(screen.getByRole('heading', {name:'Linked Children & Family Access'})).toBeTruthy();
    fireEvent.click(screen.getByRole('button', {name:'Refresh the linked children'}));
    await waitFor(() => expect(state.refreshLinkStatus).toHaveBeenCalled());
    fireEvent.click(screen.getByRole('button', {name:'Cancel the request to SC-STU-2049'}));
    await waitFor(() => expect(state.cancelChildLinkRequest).toHaveBeenCalledWith('pending-1'));
    fireEvent.click(screen.getByRole('button', {name:'Send the link request to SC-STU-2050 again'}));
    await waitFor(() => expect(state.sendChildLinkRequest).toHaveBeenCalledWith('SC-STU-2050'));
    fireEvent.click(screen.getByRole('button', {name:'Unlink Aarav Student'}));
    await waitFor(() => expect(state.unlinkChild).toHaveBeenCalledWith('SC-STU-2048'));
    confirm.mockRestore();
  });
});


describe('redesigned progress guard', () => {
  it('requires an authorized child before generation', () => {
    mount('reports');
    expect(screen.getByRole('button', { name: /Generate Report/ }).hasAttribute('disabled')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Link a child' }));
    expect(state.setCurrentView).toHaveBeenCalledWith('parent-link');
    expect(getProgressReport).not.toHaveBeenCalled();
  });

  it('shows failures, retries, all report fields and accurately labeled export actions', async () => {
    linkChild();
    vi.mocked(getProgressReport).mockRejectedValueOnce(new Error('Service unavailable')).mockResolvedValueOnce({
      reportTitle: 'Real report', generatedDate: '2 Oct 2026', executiveSummary: 'Summary from records',
      attendanceAndEffort: 'Attendance was not supplied.', keyStrengths: ['Strength'], areasNeedingSupport: ['Support'],
      parentActionableAdvice: 'Advice', institutionRating: 'Fit', syllabusNote: 'One complete', syllabusDone: 1, syllabusTotal: 2,
      source: 'ai', note: 'Check the inputs', subjectInsights: [{subject:'Physics', strengths:'Evidence-based strength', focus:'Review refraction', nextStep:'Practice lenses'}, {subject:'Unrecorded', strengths:'Do not show', focus:'', nextStep:''}],
    });
    mount('reports');
    fireEvent.click(screen.getByRole('button', { name: /Generate Report/ }));
    expect((await screen.findByRole('alert')).textContent).toContain('Service unavailable');
    fireEvent.click(screen.getByRole('button', { name: /Try again/ }));
    expect(await screen.findByRole('heading', { name: 'Real report' })).toBeTruthy();
    for (const heading of ['Executive Guard Summary', 'AI-identified strengths', 'AI-identified focus areas', 'Recommended Parent Support']) {
      expect(screen.getByRole('heading', { name: heading })).toBeTruthy();
    }
    expect(screen.getByRole('heading', {name: 'Subject-wise recorded progress'})).toBeTruthy();
    expect(screen.getByText('1 / 2 topics · 1 chapter')).toBeTruthy();
    expect(screen.getByText(/Evidence-based strength/)).toBeTruthy();
    expect(screen.queryByText('Do not show')).toBeNull();
    expect(screen.queryByText(/7-Day Parent Support Plan/)).toBeNull();
    for (const text of ['AI-written', 'Summary from records', 'Attendance was not supplied.', 'Strength', 'Support', 'Advice', 'Fit', 'One complete', 'Check the inputs']) {
      expect(screen.getAllByText(text, { exact: false }).length).toBeGreaterThan(0);
    }
    fireEvent.click(screen.getByRole('button', { name: /Download progress PDF/ }));
    expect(exportProgressReport).toHaveBeenCalledWith(expect.objectContaining({ totalTests: 1, syllabusPercent: 50, avgAccuracy: 85 }), 'Aarav Student');
    expect(vi.mocked(exportProgressReport).mock.lastCall?.[0]).not.toHaveProperty('streakDays');
    fireEvent.click(screen.getByRole('button', { name: /Share on WhatsApp/ }));
    expect(shareToWhatsApp).toHaveBeenCalledWith(expect.objectContaining({ studentName: 'Aarav Student', customMessage: expect.stringContaining('statistics summary') }));
    vi.mocked(getProgressReport).mockRejectedValueOnce(new Error('Regeneration failed'));
    fireEvent.click(screen.getByRole('button', { name: /Regenerate/ }));
    expect((await screen.findByRole('alert')).textContent).toContain('Regeneration failed');
    expect(screen.getByRole('heading', { name: 'Real report' })).toBeTruthy();
  });

  it('requests AI analysis in demo mode, keeps a preview on failure and displays real AI output on retry', async () => {
    linkChild();
    state.currentUser.id = 'demo_parent_1';
    vi.mocked(getProgressReport).mockRejectedValueOnce(new Error('Sign in required')).mockResolvedValueOnce({
      reportTitle: 'AI demo report', generatedDate: 'Today', executiveSummary: 'AI analysis',
      attendanceAndEffort: '', keyStrengths: ['Strength'], areasNeedingSupport: ['Support'],
      parentActionableAdvice: 'Advice', institutionRating: '', source: 'ai',
    });
    const { rerender } = mount('reports');
    expect(await screen.findByText('Offline estimate')).toBeTruthy();
    expect(getProgressReport).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /Analyze with AI/ }));
    expect((await screen.findByRole('alert')).textContent).toContain('Sign in required');
    expect(screen.getByText('Offline estimate')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Analyze with AI/ }));
    expect(await screen.findByRole('heading', { name: 'AI demo report' })).toBeTruthy();
    expect(screen.getByText('AI-written')).toBeTruthy();
    expect(getProgressReport).toHaveBeenLastCalledWith('Aarav Student', [attempt], syllabus, 'parent');
    // A refreshed child record must not replace a completed AI report with the demo preview.
    state.childMirror['SC-STU-2048'].testAttempts = [attempt, { ...attempt, id: 'new-attempt' }];
    rerender(<ParentDashboard initialTab="reports" />);
    expect(screen.getByRole('heading', { name: 'AI demo report' })).toBeTruthy();
  });

  it('ignores an in-flight report from a previous child and preserves the current child result', async () => {
    linkChild();
    state.currentUser.linkedChildIds = ['SC-STU-2048', 'SC-STU-5555'];
    state.currentUser.sentChildRequests = [{ status:'accepted', studentSchoolConnectId:'SC-STU-5555', childName:'Mira' }];
    state.childMirror['SC-STU-5555'] = { testAttempts: [], syllabus: [] };
    let finishFirst!: (value: any) => void;
    vi.mocked(getProgressReport).mockImplementationOnce(() => new Promise(resolve => { finishFirst = resolve; }));
    mount('reports');
    fireEvent.click(screen.getByRole('button', { name: /Generate Report/ }));
    expect(screen.getByRole('button', { name: /Analyzing/ }).hasAttribute('disabled')).toBe(true);
    fireEvent.change(screen.getByLabelText('Choose child'), { target: { value:'SC-STU-5555' } });
    fireEvent.click(screen.getByRole('button', { name: /Generate Report/ }));
    expect(await screen.findByRole('heading', { name:'Aarav progress report' })).toBeTruthy();
    expect(getProgressReport).toHaveBeenLastCalledWith('Mira', [], [], 'parent');
    await act(async () => finishFirst({ reportTitle:'Old sibling report', generatedDate:'', executiveSummary:'', attendanceAndEffort:'', keyStrengths:[], areasNeedingSupport:[], parentActionableAdvice:'', institutionRating:'', source:'local' }));
    expect(screen.queryByText('Old sibling report')).toBeNull();
    expect(screen.getByRole('heading', { name:'Aarav progress report' })).toBeTruthy();
  });
});
