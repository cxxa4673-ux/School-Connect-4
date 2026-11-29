/** @vitest-environment jsdom */
import React from 'react';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {act,cleanup,fireEvent,render,screen,waitFor,within} from '@testing-library/react';
import {AppProvider} from '../../context/AppContext';
import {StudyProvider} from '../../context/StudyContext';
import {StudentFriends} from '../../components/social/StudentFriends';
import {createLocalDevSession} from '../../services/authService';
vi.stubEnv('VITE_SUPABASE_URL','');vi.stubEnv('VITE_SUPABASE_ANON_KEY','');
vi.mock('../../services/analytics',()=>({trackEvent:vi.fn(),initAnalytics:vi.fn()}));
const uid='student_friend_flow';
beforeEach(()=>{localStorage.clear();sessionStorage.clear();createLocalDevSession({id:uid,name:'Friend Student',email:'friends@example.com',schoolConnectId:'SC-STU-2468',role:'student',accountType:'independent',standardClass:'Class 12',targetExam:'JEE Main'} as never);localStorage.setItem(`sc_friends_${uid}`,JSON.stringify([{id:'incoming',userId:uid,friendId:'peer',friendName:'Real Peer',friendSchoolConnectId:'SC-STU-3001',friendRole:'student',friendAvatar:'',status:'incoming',requestedAt:'2026-01-01'}]));});
afterEach(cleanup);
const mount=async()=>{await act(async()=>{render(<AppProvider><StudyProvider><StudentFriends/></StudyProvider></AppProvider>)});};
describe('student friends persistence',()=>{it('accepts a request and restores the friend after remount',async()=>{await mount();fireEvent.click(screen.getByRole('button',{name:'Accept friend request from Real Peer'}));expect(await screen.findByRole('button',{name:'Chat with Real Peer'})).toBeTruthy();await waitFor(()=>expect(localStorage.getItem(`sc_friends_${uid}`)).toContain('"status":"friends"'));cleanup();await mount();expect(await screen.findByRole('button',{name:'Chat with Real Peer'})).toBeTruthy();expect(screen.queryByRole('button',{name:'Accept friend request from Real Peer'})).toBeNull();});it('queues an ID request and restores it after remount',async()=>{await mount();fireEvent.click(screen.getByRole('button',{name:'Add Friend'}));const modal=screen.getByRole('dialog',{name:'Add Friend'});fireEvent.change(within(modal).getByLabelText('School-Connect ID'),{target:{value:'SC-STU-7777'}});fireEvent.change(within(modal).getByLabelText('Name (optional)'),{target:{value:'New Peer'}});fireEvent.click(within(modal).getByRole('button',{name:'Send request'}));expect((await screen.findByRole('status')).textContent).toMatch(/queued/i);await waitFor(()=>expect(localStorage.getItem(`sc_friends_${uid}`)).toContain('SC-STU-7777'));cleanup();await mount();fireEvent.click(screen.getByRole('button',{name:'View sent requests (1)'}));expect(screen.getByText(/New Peer/)).toBeTruthy();});});
