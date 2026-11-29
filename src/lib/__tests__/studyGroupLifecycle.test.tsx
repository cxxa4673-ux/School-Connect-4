/** @vitest-environment jsdom */
import React from 'react';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {act,cleanup,render,waitFor} from '@testing-library/react';
import {AppProvider} from '../../context/AppContext';
import {StudyProvider,useStudy} from '../../context/StudyContext';
import {createLocalDevSession} from '../../services/authService';
import type {StudyGroup} from '../../types';
vi.stubEnv('VITE_SUPABASE_URL','');vi.stubEnv('VITE_SUPABASE_ANON_KEY','');
vi.mock('../../services/analytics',()=>({trackEvent:vi.fn(),initAnalytics:vi.fn()}));
const owner='group_owner',peer='group_peer';
const group:StudyGroup={id:'g1',userId:owner,name:'Study circle',subject:'Physics',description:'',joinCode:'ABC123',isPrivate:true,memberIds:[owner,peer],members:[{id:owner,name:'Owner',avatar:'',role:'student'},{id:peer,name:'Peer',avatar:'',role:'student'}],announcements:[],createdAt:'2026-01-01'};
let study:ReturnType<typeof useStudy>;
function Probe(){study=useStudy();return null;}
const session=(id:string)=>createLocalDevSession({id,name:id,email:`${id}@example.com`,role:'student',accountType:'independent',standardClass:'Class 12',targetExam:'JEE Main'} as never);
const mount=async()=>{await act(async()=>{render(<AppProvider><StudyProvider><Probe/></StudyProvider></AppProvider>)});await waitFor(()=>expect(study.studyGroups.some(g=>g.id==='g1')).toBe(true));};
beforeEach(()=>{localStorage.clear();sessionStorage.clear();session(owner);localStorage.setItem(`sc_studyGroups_${owner}`,JSON.stringify([group]));localStorage.setItem(`sc_studyGroups_${peer}`,JSON.stringify([group]));});
afterEach(cleanup);
describe('local group lifecycle',()=>{
 it('removes members from every local copy and denies invalid owner actions',async()=>{
  await mount();await act(async()=>study.removeGroupMember('g1',peer));
  expect(study.studyGroups.find(g=>g.id==='g1')?.memberIds).toEqual([owner]);
  expect(JSON.parse(localStorage.getItem(`sc_studyGroups_${peer}`)||'[]')).toEqual([]);
  await expect(study.leaveGroup('g1')).rejects.toThrow();
  await expect(study.removeGroupMember('g1',owner)).rejects.toThrow();
  await act(async()=>study.deleteGroup('g1'));
  expect(study.studyGroups.some(g=>g.id==='g1')).toBe(false);
 });
 it('lets a member leave without deleting the group for its owner',async()=>{
  session(peer);await mount();
  await expect(study.deleteGroup('g1')).rejects.toThrow();
  await expect(study.removeGroupMember('g1',owner)).rejects.toThrow();
  await act(async()=>study.leaveGroup('g1'));
  expect(study.studyGroups.some(g=>g.id==='g1')).toBe(false);
  expect(JSON.parse(localStorage.getItem(`sc_studyGroups_${owner}`)||'[]')[0].memberIds).toEqual([owner]);
 });
});
