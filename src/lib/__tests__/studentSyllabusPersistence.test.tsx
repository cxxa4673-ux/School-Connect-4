/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, waitFor } from '@testing-library/react';
import { AppProvider, useApp } from '../../context/AppContext';
import { createLocalDevSession } from '../../services/authService';
import type { SyllabusChapter } from '../../types';
vi.stubEnv('VITE_SUPABASE_URL','');vi.stubEnv('VITE_SUPABASE_ANON_KEY','');
vi.mock('../../services/analytics',()=>({trackEvent:vi.fn(),initAnalytics:vi.fn()}));
const user={id:'syllabus_persist_student',name:'Student',email:'syllabus@example.com',role:'student',accountType:'independent',standardClass:'Class 12',targetExam:'JEE Main'};
const chapter:SyllabusChapter={id:'custom-chapter',name:'Published chapter',subject:'Physics',standardClass:'Class 12',status:'Not Started',weightagePercent:0,isHighYield:false,formulaSheetAvailable:false,topics:[{id:'custom-topic',name:'Topic',completed:false}]};
let app:ReturnType<typeof useApp>;
function Probe(){app=useApp();return null;}
const mount=async()=>{await act(async()=>{render(<AppProvider><Probe/></AppProvider>)});await waitFor(()=>expect(app.syllabus.some(c=>c.id===chapter.id)).toBe(true));};
beforeEach(()=>{localStorage.clear();sessionStorage.clear();createLocalDevSession(user as never);localStorage.setItem(`sc_syllabus_${user.id}`,JSON.stringify([chapter]));});
afterEach(cleanup);
describe('student syllabus progress',()=>{it('persists topic and manual status for newly published chapters in the student record',async()=>{await mount();act(()=>app.toggleTopicCompletion(chapter.id,'custom-topic'));await waitFor(()=>expect(app.studentSyllabusRecords.find(r=>r.studentId===user.id)?.chapters.find(c=>c.id===chapter.id)?.topics[0].completed).toBe(true));act(()=>app.updateChapterStatus(chapter.id,'Needs Revision'));await waitFor(()=>expect(app.studentSyllabusRecords.find(r=>r.studentId===user.id)?.chapters.find(c=>c.id===chapter.id)?.status).toBe('Needs Revision'));cleanup();await mount();expect(app.studentSyllabusRecords.find(r=>r.studentId===user.id)?.chapters.find(c=>c.id===chapter.id)?.status).toBe('Needs Revision');expect(app.studentSyllabusRecords.find(r=>r.studentId===user.id)?.chapters.find(c=>c.id===chapter.id)?.topics[0].completed).toBe(true);});});

describe('republished chapters',()=>{
  it('persists newly added topics alongside the older personal progress',async()=>{
    await mount();
    act(()=>app.toggleTopicCompletion(chapter.id,'custom-topic'));
    await waitFor(()=>expect(app.studentSyllabusRecords.find(r=>r.studentId===user.id)?.chapters.find(c=>c.id===chapter.id)?.topics[0].completed).toBe(true));
    cleanup();
    localStorage.setItem(`sc_syllabus_${user.id}`,JSON.stringify([{...chapter,topics:[...chapter.topics,{id:'new-topic',name:'New topic',completed:false}]}]));
    await mount();
    await waitFor(()=>expect(app.syllabus.find(c=>c.id===chapter.id)?.topics).toHaveLength(2));
    act(()=>app.toggleTopicCompletion(chapter.id,'new-topic'));
    await waitFor(()=>expect(app.studentSyllabusRecords.find(r=>r.studentId===user.id)?.chapters.find(c=>c.id===chapter.id)?.topics.map(t=>t.completed)).toEqual([true,true]));
    cleanup();
    await mount();
    expect(app.studentSyllabusRecords.find(r=>r.studentId===user.id)?.chapters.find(c=>c.id===chapter.id)?.topics.map(t=>t.completed)).toEqual([true,true]);
  });
});
