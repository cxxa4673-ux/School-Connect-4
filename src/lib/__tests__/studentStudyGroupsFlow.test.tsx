/** @vitest-environment jsdom */
import React from 'react';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {act,cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {AppProvider} from '../../context/AppContext';
import {StudyProvider} from '../../context/StudyContext';
import {StudentStudyGroups} from '../../components/social/StudentStudyGroups';
import {createLocalDevSession} from '../../services/authService';
vi.stubEnv('VITE_SUPABASE_URL',''); vi.stubEnv('VITE_SUPABASE_ANON_KEY','');
vi.mock('../../services/analytics',()=>({trackEvent:vi.fn(),initAnalytics:vi.fn()}));
beforeEach(()=>{localStorage.clear();sessionStorage.clear();createLocalDevSession({id:'student_group_flow',name:'Group Student',email:'groups@example.com',role:'student',accountType:'independent',standardClass:'Class 12',targetExam:'JEE Main'} as never);});
afterEach(cleanup);
const mount=async()=>{await act(async()=>{render(<AppProvider><StudyProvider><StudentStudyGroups/></StudyProvider></AppProvider>)});};
describe('student group workflow',()=>{it('creates a real group and keeps it after remount',async()=>{await mount();fireEvent.click(screen.getByRole('button',{name:'Create Group'}));fireEvent.change(screen.getByLabelText('Group name'),{target:{value:'My Real Study Circle'}});fireEvent.click(screen.getByRole('button',{name:'Create group'}));expect(await screen.findByText('My Real Study Circle')).toBeTruthy();await waitFor(()=>expect(localStorage.getItem('sc_studyGroups_student_group_flow')).toContain('My Real Study Circle'));cleanup();await mount();expect(await screen.findByText('My Real Study Circle')).toBeTruthy();});});
