/** @vitest-environment jsdom */
import React from 'react';
import {act,cleanup,fireEvent,render,screen,waitFor,within} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {AppProvider,useApp} from '../../context/AppContext';
import {StudyProvider} from '../../context/StudyContext';
import {StudentBookmarks} from '../../components/bookmarks/StudentBookmarks';
import {createLocalDevSession} from '../../services/authService';
import type {Question} from '../../types';
vi.stubEnv('VITE_SUPABASE_URL','');vi.stubEnv('VITE_SUPABASE_ANON_KEY','');
vi.mock('../../services/analytics',()=>({trackEvent:vi.fn(),initAnalytics:vi.fn()}));
const q={id:'real-bookmark-question',subject:'Physics',chapter:'Mechanics',topic:'Motion',examType:'JEE Main',year:2024,questionText:'A real saved mechanics question?',questionType:'single_correct',options:['One','Two'],correctOptionIndex:0,explanation:'One is correct.',difficulty:'Easy',tags:[]} as Question;
function Save(){const {toggleBookmark}=useApp();return <button onClick={()=>toggleBookmark(q)}>Save question</button>}
async function mount(){await act(async()=>{render(<AppProvider><StudyProvider><Save/><StudentBookmarks/></StudyProvider></AppProvider>)});}
beforeEach(()=>{localStorage.clear();sessionStorage.clear();createLocalDevSession({id:'student_bookmark_flow',name:'Bookmark Student',email:'bookmark@example.com',role:'student',accountType:'independent',standardClass:'Class 12',targetExam:'JEE Main'} as never);});afterEach(cleanup);
it('saves, opens the real interactive question and persists removal',async()=>{await mount();fireEvent.click(screen.getByRole('button',{name:'Save question'}));expect(await screen.findByText('A real saved mechanics question?')).toBeTruthy();await waitFor(()=>expect(localStorage.getItem('sc_bookmarks_student_bookmark_flow')).toContain('real-bookmark-question'));cleanup();await mount();fireEvent.click(await screen.findByRole('button',{name:'View question: A real saved mechanics question?'}));const dialog=screen.getByRole('dialog',{name:'Saved Question'});expect(within(dialog).getByText('A real saved mechanics question?')).toBeTruthy();expect(within(dialog).getByText(/One/)).toBeTruthy();fireEvent.click(within(dialog).getByRole('button',{name:'Close question'}));fireEvent.click(screen.getByRole('button',{name:'Remove bookmark: A real saved mechanics question?'}));await waitFor(()=>expect(localStorage.getItem('sc_bookmarks_student_bookmark_flow')).not.toContain('real-bookmark-question'));cleanup();await mount();expect(await screen.findByText('No bookmarks yet')).toBeTruthy();});
