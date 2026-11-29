/** @vitest-environment jsdom */
import React from 'react';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {act,cleanup,fireEvent,render,screen,waitFor,within} from '@testing-library/react';
import {AppProvider} from '../../context/AppContext';
import {StudyProvider} from '../../context/StudyContext';
import {StudentForum} from '../../components/forum/StudentForum';
import {createLocalDevSession} from '../../services/authService';
vi.stubEnv('VITE_SUPABASE_URL','');vi.stubEnv('VITE_SUPABASE_ANON_KEY','');
vi.mock('../../services/analytics',()=>({trackEvent:vi.fn(),initAnalytics:vi.fn()}));
beforeEach(()=>{localStorage.clear();sessionStorage.clear();createLocalDevSession({id:'student_forum_flow',name:'Forum Student',email:'forum@example.com',role:'student',accountType:'independent',standardClass:'Class 12',targetExam:'JEE Main'} as never);});
afterEach(cleanup);
const mount=async()=>{await act(async()=>{render(<AppProvider><StudyProvider><StudentForum/></StudyProvider></AppProvider>)});};
describe('student forum persistence',()=>{it('creates, replies to, and restores a thread',async()=>{await mount();fireEvent.click(screen.getByRole('button',{name:'Create Thread'}));const composer=screen.getByRole('dialog',{name:'Start a discussion'});fireEvent.change(within(composer).getByLabelText(/Title/),{target:{value:'A real question about vectors'}});fireEvent.change(within(composer).getByLabelText(/What have you tried/),{target:{value:'I tried resolving components.'}});fireEvent.click(within(composer).getByRole('button',{name:'Post thread'}));const dialog=await screen.findByRole('dialog',{name:'A real question about vectors'});fireEvent.change(within(dialog).getByPlaceholderText(/Write an answer/),{target:{value:'Resolve each component separately.'}});fireEvent.click(within(dialog).getByRole('button',{name:'Post answer'}));expect(await within(dialog).findByText('Resolve each component separately.')).toBeTruthy();fireEvent.click(within(dialog).getByRole('button',{name:'Mark as answer'}));expect(within(dialog).getByText('Accepted')).toBeTruthy();fireEvent.click(within(dialog).getByRole('button',{name:'Close thread'}));await waitFor(()=>expect(localStorage.getItem('sc_forumThreads_student_forum_flow')).toContain('Resolve each component separately.'));cleanup();await mount();const card=await screen.findByRole('button',{name:'Open thread: A real question about vectors'});expect(card).toBeTruthy();expect(within(card.closest('article')!).getByText('Answered')).toBeTruthy();fireEvent.click(card);expect(await screen.findByText('Resolve each component separately.')).toBeTruthy();});});
