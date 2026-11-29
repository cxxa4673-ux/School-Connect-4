/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
const state=vi.hoisted(()=>({weak:[{key:'phy|motion',subject:'Physics',chapter:'Rotational Motion',wrongCount:4,mockWrong:3,practiceWrong:1,aiFlagged:false,topics:['Torque'],knowledgeId:'motion'},{key:'other',subject:'Chemistry',chapter:'Unknown chapter',wrongCount:1,mockWrong:1,practiceWrong:0,aiFlagged:false,topics:[]}],build:vi.fn(),setCurrentView:vi.fn(),onOpenFormulas:vi.fn(),onOpenNotes:vi.fn(),onOpenDrill:vi.fn()}));
vi.mock('../../../context/AppContext',()=>({useApp:()=>({currentUser:{id:'me',role:'student',accountType:'independent',targetExam:'JEE Main'},currentExam:'JEE Main',setCurrentView:state.setCurrentView,triggerAIQuickPrompt:vi.fn()})}));
vi.mock('../usePyqIndex',()=>({usePyqIndex:()=>({byKnowledge:new Map()})}));
vi.mock('../useWeakTopicPack',()=>({useWeakTopicPack:()=>({weak:state.weak,basis:{mockWrong:4,practiceWrong:1,attempts:1},pack:null,stale:false,building:false,progress:[],error:null,aiConfigured:false,ready:true,knowledge:[],revisionQueue:[],boosterQuestions:[],build:state.build,startBooster:vi.fn()})}));
import { WeakTopicPack } from '../WeakTopicPack';
afterEach(()=>{cleanup();vi.clearAllMocks()});
describe('weak topic revision cards',()=>{
 it('uses recorded evidence, not example accuracy, and routes each action to its chapter',()=>{
  render(<WeakTopicPack onOpenDeck={vi.fn()} onOpenFormulas={state.onOpenFormulas} onOpenNotes={state.onOpenNotes} onOpenDrill={state.onOpenDrill}/>);
  expect(screen.getByLabelText('Weak topic summary').textContent).toContain('Mistakes in Shown Chapters: 5');
  expect(screen.getByLabelText('Weak topic summary').textContent).toContain('Avg Accuracy: —');
  const row=screen.getByText('Rotational Motion').closest('article')!;
  expect(within(row).getByText('4 mistakes')).toBeTruthy();
  fireEvent.click(within(row).getByRole('button',{name:'Formulas'}));fireEvent.click(within(row).getByRole('button',{name:'Notes'}));fireEvent.click(within(row).getByRole('button',{name:'Start Drill'}));
  expect(state.onOpenFormulas).toHaveBeenCalledWith('motion');expect(state.onOpenNotes).toHaveBeenCalledWith('motion');expect(state.onOpenDrill).toHaveBeenCalledWith('motion');
  const unknown=screen.getByText('Unknown chapter').closest('article')!;expect(within(unknown).getByRole('button',{name:'Formulas'}).hasAttribute('disabled')).toBe(true);expect(within(unknown).getByRole('button',{name:'Start Drill'}).hasAttribute('disabled')).toBe(true);
  fireEvent.click(screen.getByTestId('weak-pack-build'));expect(state.build).toHaveBeenCalledOnce();
 });
});
