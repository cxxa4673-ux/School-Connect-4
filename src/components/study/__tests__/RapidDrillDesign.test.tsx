/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
const state=vi.hoisted(()=>({
 user:{id:'drill-user',role:'student',accountType:'independent',standardClass:'Class 12',targetExam:'JEE Main'},
 questions:[] as any[], events:[] as any[], record:vi.fn(), start:vi.fn(), view:vi.fn(), deck:vi.fn(),
}));
vi.mock('../../../context/AppContext',()=>({useApp:()=>({currentUser:state.user,institution:null,currentExam:'JEE Main',questions:state.questions,setCurrentView:state.view,triggerAIQuickPrompt:vi.fn(),toggleBookmark:vi.fn(),isBookmarked:()=>false})}));
vi.mock('../../../context/PreparationContext',()=>({usePreparation:()=>({events:state.events,recordAnswer:state.record,startPractice:state.start})}));
vi.mock('../../../context/StudyContext',()=>({useStudy:()=>({importQuestionAsCard:vi.fn(()=>true)})}));
vi.mock('../../../data/chapterKnowledge',()=>({useChapterKnowledge:()=>({items:[],ready:true})}));
vi.mock('../../../lib/subjectScope',()=>({subjectScope:()=>({subjects:['Physics','Chemistry']})}));
vi.mock('../usePyqIndex',()=>{const index=new Map(); return {usePyqIndex:()=>({byKnowledge:index})};});
vi.mock('../../../utils/mathRenderer',()=>({RichText:({text}:{text:string})=><span>{text}</span>}));
vi.mock('../SolutionPanel',()=>({SolutionPanel:()=> <div>Solution</div>}));
import { RapidDrill } from '../RapidDrill';
const q=(id:string,type='single_correct')=>({id,subject:'Physics',chapter:'Motion',topic:'Speed',examType:'JEE Main',year:2024,questionText:`Question ${id}`,questionType:type,options:['First','Second','Third'],correctOptionIndex:1,...(type==='multi_correct'?{correctOptionIndices:[0,1]}:{})});
beforeEach(()=>{vi.useFakeTimers();vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));vi.clearAllMocks();state.questions=[q('one'),q('two'),q('three')];state.events=[]});
afterEach(()=>{cleanup();vi.useRealTimers()});
const open=()=>render(<RapidDrill onOpenDeck={state.deck}/>);
describe('rapid drill reference layout',()=>{
 it('scores real answers, skips without recording and keeps accurate streak and summary',()=>{
  open();expect(screen.getByLabelText('Time remaining 05:00')).toBeTruthy();expect(screen.getByRole('progressbar').getAttribute('aria-valuemax')).toBe('3');
  expect(screen.getByRole('button',{name:/Next question/}).hasAttribute('disabled')).toBe(true);
  fireEvent.click(screen.getByRole('button',{name:'B) Second'}));expect(state.record).toHaveBeenCalledTimes(1);expect(state.record.mock.calls[0][2]).toBe(true);expect(screen.getByText('1 in a row')).toBeTruthy();
  fireEvent.click(screen.getByRole('button',{name:/Next question/}));fireEvent.click(screen.getByRole('button',{name:'Skip'}));expect(state.record).toHaveBeenCalledTimes(1);expect(screen.getByText('0 in a row')).toBeTruthy();
  fireEvent.click(screen.getByRole('button',{name:'A) First'}));fireEvent.click(screen.getByRole('button',{name:'See drill result'}));
  const result=screen.getByTestId('drill-result');expect(result.textContent).toContain('1/2 answered correctly');expect(result.textContent).toContain('Skipped: 1');expect(result.textContent).toContain('Best streak: 1');
  fireEvent.click(within(result).getByRole('button',{name:'New 5-question set'}));expect(screen.getByLabelText('Time remaining 05:00')).toBeTruthy();
 });
 it('handles multiple correct options and reports an early end without inventing scores',()=>{
  state.questions=[q('multi','multi_correct')];open();fireEvent.click(screen.getByRole('button',{name:'A) First'}));fireEvent.click(screen.getByRole('button',{name:'B) Second'}));expect(state.record).not.toHaveBeenCalled();fireEvent.click(screen.getByRole('button',{name:'Check answer'}));expect(state.record.mock.calls[0][1]).toEqual([0,1]);expect(state.record.mock.calls[0][2]).toBe(true);
  fireEvent.click(screen.getByRole('button',{name:'End Drill'}));expect(screen.getByTestId('drill-result').textContent).toContain('Drill ended');
 });
 it('ends the drill at five minutes and supports empty subject filters',()=>{
  open();fireEvent.click(screen.getByRole('button',{name:'Chemistry'}));expect(screen.getByText('No eligible questions for this subject')).toBeTruthy();fireEvent.click(screen.getByRole('button',{name:'All subjects'}));
  act(()=>{vi.advanceTimersByTime(300000)});expect(screen.getByTestId('drill-result').textContent).toContain('Time’s up');expect(screen.getByTestId('drill-result').textContent).toContain('Not reached: 3');expect(state.record).not.toHaveBeenCalled();
 });
});
