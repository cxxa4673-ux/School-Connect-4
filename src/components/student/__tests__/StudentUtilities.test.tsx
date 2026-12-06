/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { StudentUtilities } from '../StudentUtilities';

const state = vi.hoisted(() => ({
 currentUser:{id:'student-a',name:'Aarav',role:'student',standardClass:'Class 12',schoolConnectId:'SC-STU-1111',targetExam:'JEE Main'},
 channels:[] as any[], dailyGoals:[] as any[], bookmarks:[] as any[], marketplaceItems:[] as any[], setCurrentView:vi.fn(),setActiveChannelId:vi.fn(),
}));
const call = vi.hoisted(() => ({callsAvailable:false,startCall:vi.fn(),clearError:vi.fn(),error:null}));
vi.mock('../../../context/AppContext',()=>({useApp:()=>state,useOptionalApp:()=>state}));
vi.mock('../../../context/CallContext',()=>({useCalls:()=>call}));
vi.mock('../../settings/NotificationSettings',()=>({NotificationSettings:()=> <div>Real settings panel</div>}));
vi.mock('../../../lib/clipboard',()=>({copyText:vi.fn().mockResolvedValue(true)}));
const channel = (id:string, participantIds:string[], type='peer_student') => ({id,title:id,subtitle:'Chat contact',type,participantIds,avatar:''});
beforeEach(()=>{state.currentUser={id:'student-a',name:'Aarav',role:'student',standardClass:'Class 12',schoolConnectId:'SC-STU-1111',targetExam:'JEE Main'};vi.clearAllMocks();state.channels=[channel('Visible contact',['student-a','peer-1']),channel('Private contact',['student-b','peer-2']),channel('Group',['student-a','peer-1'],'class_group')];state.dailyGoals=[{id:'g1',userId:'student-a',title:'Revise optics',date:'2026-12-05',isDone:false},{id:'g2',userId:'student-b',title:'Private optics',date:'2026-12-05'}];state.bookmarks=[]; state.marketplaceItems=[]; call.callsAvailable=false;sessionStorage.clear();});
afterEach(cleanup);
describe('Student utilities',()=>{
 it('searches available spaces and only the student’s own goals',()=>{
  render(<StudentUtilities/>);fireEvent.change(screen.getByLabelText('Search School-Connect'),{target:{value:'optics'}});
  expect(screen.getByText('Revise optics')).toBeTruthy();expect(screen.queryByText('Private optics')).toBeNull();
  fireEvent.click(screen.getByText('Revise optics'));expect(state.setCurrentView).toHaveBeenCalledWith('daily-goals');
 });
 it('searches only own bookmarks and school materials that are visible to this student',()=>{
  state.bookmarks=[{id:'b1',userId:'student-a',question:{questionText:'Optics question',chapter:'Light'},tag:'',note:''},{id:'b2',userId:'someone-else',question:{questionText:'Secret optics'},tag:'',note:''}];
  state.marketplaceItems=[{id:'m1',title:'Optics notes',authorName:'Teacher',classLevel:'Class 12',subject:'Physics',chapter:'Ray Optics',audience:'global'},{id:'m2',title:'Secret optics notes',classLevel:'Class 12',subject:'Physics',chapter:'Ray Optics',audience:'school',schoolId:'another-school'}];
  render(<StudentUtilities/>);fireEvent.change(screen.getByLabelText('Search School-Connect'),{target:{value:'optics'}});
  expect(screen.getByText('Optics question')).toBeTruthy();expect(screen.getByText('Optics notes')).toBeTruthy();expect(screen.queryByText('Secret optics')).toBeNull();expect(screen.queryByText('Secret optics notes')).toBeNull();
  fireEvent.click(screen.getByText('Optics notes'));expect(state.setCurrentView).toHaveBeenCalledWith('ncert');expect(JSON.parse(sessionStorage.getItem('sc:libraryFocus')!)).toEqual({classLevel:12,subject:'Physics',chapter:'Ray Optics'});
 });
 it('keeps junior class focus when opening a matching school material', async()=>{
  state.currentUser={...state.currentUser,standardClass:'Class 3',targetExam:undefined as never};
  state.marketplaceItems=[{id:'junior',title:'Junior science',classLevel:'Class 3',subject:'Science',chapter:'Plants',audience:'global'}];
  render(<StudentUtilities/>);fireEvent.change(screen.getByLabelText('Search School-Connect'),{target:{value:'Junior science'}});fireEvent.click(screen.getByText('Junior science'));
  const {takeLibraryFocus}=await import('../../../lib/libraryFocus');expect(takeLibraryFocus()).toEqual({classLevel:3,subject:'Science',chapter:'Plants'});
 });
 it('opens existing reminder settings and explains browser limits',()=>{
  render(<StudentUtilities/>);fireEvent.click(screen.getByRole('button',{name:'Reminders'}));
  expect(screen.getByText('Real settings panel')).toBeTruthy();expect(screen.getByText(/run while the app is open/)).toBeTruthy();
 });
 it('shows only one-to-one contacts in channels the student belongs to and does not fake offline calls',()=>{
  render(<StudentUtilities/>);fireEvent.click(screen.getByRole('button',{name:'Connect ID & calls'}));
  expect(screen.getByText('SC-STU-1111')).toBeTruthy();expect(screen.getByText('Visible contact')).toBeTruthy();expect(screen.queryByText('Private contact')).toBeNull();expect(screen.queryByText('Group')).toBeNull();
  fireEvent.click(screen.getByRole('button',{name:'Audio call Visible contact'}));expect(call.startCall).not.toHaveBeenCalled();expect(screen.getByRole('status').textContent).toMatch(/server account/);
  fireEvent.click(screen.getByRole('button',{name:'Message Visible contact'}));expect(state.setActiveChannelId).toHaveBeenCalledWith('Visible contact');expect(state.setCurrentView).toHaveBeenCalledWith('doubt-chat');
 });
 it('starts the existing call flow with only the other channel member',()=>{
  call.callsAvailable=true;render(<StudentUtilities/>);fireEvent.click(screen.getByRole('button',{name:'Connect ID & calls'}));fireEvent.click(screen.getByRole('button',{name:'Video call Visible contact'}));
  expect(call.startCall).toHaveBeenCalledWith(expect.objectContaining({channelId:'Visible contact',kind:'video',calleeIds:['peer-1']}));
 });
});
