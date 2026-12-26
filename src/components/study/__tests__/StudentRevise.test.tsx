/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { Flashcard } from '../../../types';
const state = vi.hoisted(() => ({ currentUser:{id:'s1', name:'Student',role:'student',standardClass:'Class 12'}, institution:null,currentExam:'JEE Main',setCurrentView:vi.fn(), flashcards:[] as Flashcard[], weak:[] as any[] }));
vi.mock('../../../context/AppContext', () => ({useApp:()=>state}));
vi.mock('../../../context/StudyContext', () => ({useStudyOptional:()=>null,useStudy:()=>({flashcards:state.flashcards,cardsHydrated:true,importLibraryCards:vi.fn()})}));
vi.mock('../../../data/chapterKnowledge', () => ({useChapterKnowledge:()=>({items:[],ready:true})}));
vi.mock('../../../lib/useExamChapterScope', () => ({useExamChapterScope:()=>({covered:false,matches:()=>false})}));
vi.mock('../../../lib/subjectScope', () => ({subjectScope:()=>({subjects:[]})}));
vi.mock('../useWeakTopicPack', () => ({useWeakTopicPack:()=>({weak:state.weak})}));
vi.mock('../RevisionHub', () => ({RevisionHub:()=> <div>Existing revision tools</div>}));
import { StudentRevise } from '../StudentRevise';
const card = (id:string, deck:string, dueAt:string|null, mastered=false):Flashcard => ({id,userId:'s1',deck,subject:'Physics',front:'Question',back:'Answer',difficulty:'High Yield',dueAt,intervalDays:1,repetitions:1,ease:2.5,lapses:0,mastered,createdAt:'2025-01-01'});
beforeEach(()=>{sessionStorage.clear(); localStorage.clear(); vi.clearAllMocks(); state.weak=[]; state.flashcards=[card('a','Optics',null),card('b','Optics','2099-01-01'),card('c','Optics','2099-01-01',true),card('d','Motion','2099-01-01')];});
afterEach(cleanup);
describe('student revision overview',()=>{
  it('derives deck tabs and mastery from real cards and opens the selected deck',()=>{
    render(<StudentRevise/>);
    const topic=screen.getByText('Optics').closest('article')!;
    expect(within(topic).getByText('33%')).toBeTruthy();
    fireEvent.click(within(topic).getByRole('button',{name:'Start Revision'}));
    expect(sessionStorage.getItem('sc_last_ai_deck')).toBe('Optics');
    expect(state.setCurrentView).toHaveBeenCalledWith('mind-maps');
    fireEvent.click(screen.getByRole('button',{name:'Upcoming (2)'}));
    expect(screen.getByText('Motion')).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Completed (1)'}));
    expect(screen.getByText('Mastered')).toBeTruthy();
  });
  it('hands revision shortcuts to the existing tools and leaves unavailable upgrades disabled',()=>{
    render(<StudentRevise/>);
    expect(screen.getByRole('button',{name:/Upgrade Now/}).hasAttribute('disabled')).toBe(true);
    fireEvent.click(screen.getByRole('button',{name:'Notes'}));
    expect(JSON.parse(sessionStorage.getItem('sc_pending_revision_open')!)).toEqual({tab:'shortnotes'});
    expect(screen.getByText('Existing revision tools')).toBeTruthy();expect(screen.getByText('Existing revision tools').closest('.student-nested')).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Revision overview'}));
    expect(screen.getByRole('heading',{name:'Revise'})).toBeTruthy();
  });
  it('opens pending handoffs directly in the existing studio',()=>{
    sessionStorage.setItem('sc_pending_revision_open',JSON.stringify({tab:'formulas',knowledgeId:'abc'}));
    render(<StudentRevise/>);
    expect(screen.getByText('Existing revision tools')).toBeTruthy();
  });
  it('opens on the revision tools on a phone, with the planner one tap away',()=>{
    const width=window.innerWidth; Object.defineProperty(window,'innerWidth',{configurable:true,value:390});
    try {
      render(<StudentRevise/>);
      expect(screen.getAllByText('Existing revision tools')).toHaveLength(1);
      expect(screen.getByText('Existing revision tools').closest('[data-mobile-shell-root]')).toBeTruthy();
      fireEvent.click(screen.getByRole('button',{name:'Planner & Calendar'}));
      expect(screen.queryByText('Existing revision tools')).toBeNull();
      fireEvent.click(screen.getByRole('button',{name:'Revision Tools'}));
      expect(screen.getAllByText('Existing revision tools')).toHaveLength(1);
    } finally { Object.defineProperty(window,'innerWidth',{configurable:true,value:width}); }
  });
  it('shows six due topics per page, clamps after removal and resets when switching tabs',()=>{
    state.flashcards=Array.from({length:14},(_,i)=>card(`d${i}`,`Topic ${String(i+1).padStart(2,'0')}`,null));
    const {rerender}=render(<StudentRevise/>);
    expect(screen.getAllByRole('button',{name:'Start Revision'})).toHaveLength(6);
    expect(screen.getByText('1–6 of 14')).toBeTruthy(); expect(screen.getByText('Topic 06')).toBeTruthy(); expect(screen.queryByText('Topic 07')).toBeNull();
    fireEvent.click(screen.getByRole('button',{name:'Topics due today page 2'}));
    expect(screen.getAllByRole('button',{name:'Start Revision'})).toHaveLength(6); expect(screen.getByText('7–12 of 14')).toBeTruthy(); expect(screen.getByText('Topic 07')).toBeTruthy(); expect(screen.queryByText('Topic 01')).toBeNull(); expect(screen.queryByText('Topic 13')).toBeNull();
    fireEvent.click(screen.getByRole('button',{name:'Topics due today page 3'})); expect(screen.getAllByRole('button',{name:'Start Revision'})).toHaveLength(2); expect(screen.getByText('13–14 of 14')).toBeTruthy();
    state.flashcards=state.flashcards.slice(0,7); rerender(<StudentRevise/>); expect(screen.getByText('Topic 07')).toBeTruthy(); expect(screen.getByText('7–7 of 7')).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Upcoming (0)'})); fireEvent.click(screen.getByRole('button',{name:'Due Today (7)'})); expect(screen.getByText('Topic 01')).toBeTruthy();
  });
  it('keeps ten topics per page on the upcoming and completed tabs',()=>{
    state.flashcards=[...Array.from({length:11},(_,i)=>card(`u${i}`,`Upcoming ${String(i+1).padStart(2,'0')}`,'2099-01-01')),...Array.from({length:11},(_,i)=>card(`c${i}`,`Completed ${String(i+1).padStart(2,'0')}`,'2099-01-01',true))];
    render(<StudentRevise/>);
    fireEvent.click(screen.getByRole('button',{name:'Upcoming (11)'})); expect(screen.getAllByRole('button',{name:'Start Revision'})).toHaveLength(10); expect(screen.getByText('1–10 of 11')).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Completed (11)'})); expect(screen.getAllByRole('button',{name:'Start Revision'})).toHaveLength(10); expect(screen.getByText('1–10 of 11')).toBeTruthy();
  });
  it('does not show pagination for six or fewer due topics',()=>{
    state.flashcards=Array.from({length:6},(_,i)=>card(`d${i}`,`Topic ${i+1}`,null)); render(<StudentRevise/>);
    expect(screen.getAllByRole('button',{name:'Start Revision'})).toHaveLength(6); expect(screen.queryByRole('navigation',{name:'Topics due today pagination'})).toBeNull();
  });
  it('shows truthful empty states and allows calendar navigation',()=>{
    state.flashcards=[]; render(<StudentRevise/>);
    expect(screen.getByText(/No cards due right now/)).toBeTruthy();
    expect(screen.getByText(/No weak topics recorded yet/)).toBeTruthy();
    const next = new Date(); next.setDate(1); next.setMonth(next.getMonth()+1);
    fireEvent.click(screen.getByRole('button',{name:'Next month'}));
    expect(screen.getByText(next.toLocaleDateString('en-IN',{month:'long',year:'numeric'}))).toBeTruthy();
  });
});
