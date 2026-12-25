/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
const state=vi.hoisted(()=>({
 user:{id:'mistake-user',role:'student',accountType:'independent',standardClass:'Class 12',targetExam:'JEE Main'},
 questions:[{id:'p1',subject:'Physics',chapter:'Motion',topic:'Speed',examType:'JEE Main',year:2024,questionText:'A motion question',questionType:'mcq',options:['One','Two'],correctOptionIndex:1,explanation:'Two is right'},{id:'c1',subject:'Chemistry',chapter:'Bonding',examType:'JEE Main',questionText:'A bonding question',questionType:'mcq',options:['A','B'],correctOptionIndex:1},{id:'n1',subject:'Physics',chapter:'Other',examType:'NEET UG',questionText:'Other exam',questionType:'mcq',options:['A','B'],correctOptionIndex:1}],
 events:[{questionId:'p1',exam:'JEE Main',subject:'Physics',chapter:'Motion',topic:'Speed',correct:false,answer:0,at:'2026-01-03'},{questionId:'c1',exam:'JEE Main',subject:'Chemistry',chapter:'Bonding',topic:'',correct:false,answer:0,at:'2026-01-02'},{questionId:'n1',exam:'NEET UG',subject:'Physics',chapter:'Other',topic:'',correct:false,answer:0,at:'2026-01-01'}],
 start:vi.fn(), formulas:vi.fn(), deck:vi.fn(), view:vi.fn(), card:vi.fn(()=>true),
 items:[{id:'motion',subject:'Physics',chapter:'Motion',aliases:[],classLevel:'Class 12',exams:['JEE Main'],mistakes:[]}]
}));
vi.mock('../../../context/AppContext',()=>({useOptionalApp:()=>({currentUser:state.user}),useApp:()=>({currentUser:state.user,currentExam:'JEE Main',questions:state.questions,testAttempts:[],institution:null,setCurrentView:state.view,triggerAIQuickPrompt:vi.fn()})}));
vi.mock('../../../context/PreparationContext',()=>({usePreparation:()=>({events:state.events,startPractice:state.start})}));
vi.mock('../../../context/StudyContext',()=>({useStudy:()=>({importQuestionAsCard:state.card})}));
vi.mock('../../../data/chapterKnowledge',()=>({useChapterKnowledge:()=>({items:state.items,ready:true})}));
vi.mock('../../../lib/subjectScope',()=>({subjectScope:()=>({subjects:['Physics','Chemistry']})}));
vi.mock('../../../lib/useExamChapterScope',()=>{const scope={covered:true,matches:()=>true,general:()=>true};return {useExamChapterScope:()=>scope};});
vi.mock('../../../utils/mathRenderer',()=>({RichText:({text}:{text:string})=><span>{text}</span>}));
vi.mock('../SolutionPanel',()=>({SolutionPanel:()=> <div>Explanation</div>}));
import { MistakeNotebook } from '../MistakeNotebook';
const renderNotebook=()=>render(<MistakeNotebook onOpenDeck={state.deck} onOpenFormulas={state.formulas}/>);
beforeEach(()=>{localStorage.clear();vi.clearAllMocks();state.events=state.events.filter(e=>e.at<='2026-01-03')});afterEach(cleanup);
describe('mistake cards',()=>{
 it('shows real answers and filters, retries actual questions, and routes chapter actions',()=>{
  renderNotebook(); expect(screen.getAllByTestId('mistake-card')).toHaveLength(3);
  const motion=screen.getByText('A motion question').closest('article')!;expect(motion.textContent).toContain('(a) One');expect(motion.textContent).toContain('(b) Two');expect(motion.textContent).not.toContain('Conceptual Error');
  fireEvent.click(within(motion).getByRole('button',{name:'View Formulas'}));expect(state.formulas).toHaveBeenCalledWith('motion');
  fireEvent.click(within(motion).getByRole('button',{name:'Re-practice'}));expect(state.start.mock.calls[0][0].map((q:any)=>q.id)).toEqual(['p1']);
  fireEvent.click(screen.getByRole('button',{name:'Retry 2 mistakes · JEE Main'}));expect(state.start.mock.calls[1][0].map((q:any)=>q.id)).toEqual(['p1','c1']);
  fireEvent.click(within(motion).getByRole('button',{name:'Show solution'}));expect(within(motion).getByText('Explanation')).toBeTruthy();
  fireEvent.click(screen.getByRole('button',{name:'Chemistry (1)'}));expect(screen.getAllByTestId('mistake-card')).toHaveLength(1);
  fireEvent.change(screen.getByLabelText('Chapter'),{target:{value:'Motion'}});expect(screen.getByText('No mistakes found for this filter.')).toBeTruthy();
 });
 it('persists review status locally, filters it and reopens it on a new wrong attempt',()=>{
  const view=renderNotebook();let motion=screen.getByText('A motion question').closest('article')!;fireEvent.click(within(motion).getByRole('button',{name:'Mark Reviewed'}));
  fireEvent.click(screen.getByLabelText('Unresolved Only'));expect(screen.queryByText('A motion question')).toBeNull();view.unmount();
  const rerender=renderNotebook();motion=screen.getByText('A motion question').closest('article')!;expect(within(motion).getByRole('button',{name:'Reviewed'}).getAttribute('aria-pressed')).toBe('true');
  state.events=[...state.events,{...state.events[0],at:'2026-02-01'}];rerender.rerender(<MistakeNotebook onOpenDeck={state.deck} onOpenFormulas={state.formulas}/>);motion=screen.getByText('A motion question').closest('article')!;expect(within(motion).getByRole('button',{name:'Mark Reviewed'})).toBeTruthy();
 });
});
