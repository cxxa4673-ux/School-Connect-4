/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
const state = vi.hoisted(() => ({
  user: {id:'formula-user', role:'student', accountType:'independent', standardClass:'Class 12', targetExam:'JEE Main'},
  notes: vi.fn(), deck: vi.fn(), view: vi.fn(),
  items: [
    {id:'p12',subject:'Physics',chapter:'Electric Fields',classLevel:'Class 12',exams:['JEE Main'],summary:'Fields',formulas:[{name:'Coulomb law',expr:'F = k q₁q₂/r²',note:'Charge force'}],notes:[],mistakes:[],strategy:[],map:{label:'x'}},
    {id:'c12',subject:'Chemistry',chapter:'Thermodynamics',classLevel:'Class 12',exams:['JEE Main'],summary:'Heat',formulas:[{name:'Gibbs energy',expr:'ΔG = ΔH − TΔS',note:'Energy'}],notes:[],mistakes:[],strategy:[],map:{label:'x'}},
    {id:'p11',subject:'Physics',chapter:'Motion',classLevel:'Class 11',exams:['JEE Main'],summary:'Motion',formulas:[{name:'Velocity',expr:'v = u + at'}],notes:[],mistakes:[],strategy:[],map:{label:'x'}},
  ],
}));
vi.mock('../../../context/AppContext',()=>({useApp:()=>({currentUser:state.user,institution:null,currentExam:'JEE Main',setCurrentView:state.view,triggerAIQuickPrompt:vi.fn()})}));
vi.mock('../../../context/StudyContext',()=>({useStudy:()=>({flashcards:[],importLibraryCards:vi.fn(()=>({added:1}))})}));
vi.mock('../../../data/chapterKnowledge',()=>({useChapterKnowledge:()=>({items:state.items,ready:true})}));
vi.mock('../../../lib/subjectScope',()=>({subjectScope:()=>({subjects:['Physics','Chemistry']})}));
vi.mock('../../../lib/useExamChapterScope',()=>{ const scope={covered:true,matches:()=>true,general:()=>true}; return {useExamChapterScope:()=>scope}; });
vi.mock('../usePyqIndex',()=>({usePyqIndex:()=>({byKnowledge:new Map()})}));
import { FormulaBrowser } from '../FormulaBrowser';
const renderBrowser=(id?: string)=>render(<FormulaBrowser focusKnowledgeId={id} onOpenDeck={state.deck} onOpenNotes={state.notes}/>);
beforeEach(()=>{localStorage.clear();vi.clearAllMocks()});afterEach(cleanup);
describe('formula sheet cards',()=>{
  it('filters real chapters and expressions, and routes notes and full sheet',()=>{
    renderBrowser();
    expect(screen.getAllByTestId('formula-card')).toHaveLength(2);
    fireEvent.change(screen.getByLabelText('Search formulas'),{target:{value:'Gibbs'}});
    const card=screen.getByTestId('formula-card');expect(card.textContent).toContain('Thermodynamics');expect(card.textContent).toContain('ΔG = ΔH − TΔS');
    fireEvent.click(within(card).getByRole('button',{name:'Open Notes'}));expect(state.notes).toHaveBeenCalledWith('c12');
    fireEvent.click(within(card).getByRole('button',{name:'Open sheet'}));expect(screen.getByTestId('formula-sheet').textContent).toContain('Gibbs energy');
    fireEvent.click(screen.getByRole('button',{name:'All formula sheets'}));
    fireEvent.change(screen.getByLabelText('Search formulas'),{target:{value:''}});fireEvent.click(screen.getByRole('button',{name:'Physics'}));expect(screen.getAllByTestId('formula-card')).toHaveLength(1);
    fireEvent.change(screen.getByLabelText('Search formulas'),{target:{value:'does not exist'}});expect(screen.getByText(/No formula sheets match your filters/)).toBeTruthy();
  });
  it('starts with the subject and search received from Study',()=>{
    render(<FormulaBrowser initialSubject="Physics" initialQuery="Coulomb" onOpenDeck={state.deck}/>);
    expect((screen.getByLabelText('Search formulas') as HTMLInputElement).value).toBe('Coulomb');
    expect(screen.getByRole('button',{name:'Physics'}).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getAllByTestId('formula-card')).toHaveLength(1);
    expect(screen.getByTestId('formula-card').textContent).toContain('Electric Fields');
  });
  it('persists device-local bookmarks and can filter and remove them',()=>{
    const {unmount}=renderBrowser();fireEvent.click(screen.getByRole('button',{name:'Bookmark Electric Fields'}));unmount();renderBrowser();
    expect(screen.getByRole('button',{name:'Remove bookmark for Electric Fields'}).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button',{name:'Saved on this device (1)'}));expect(screen.getAllByTestId('formula-card')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button',{name:'Remove bookmark for Electric Fields'}));expect(screen.getByText(/No formula sheets match your filters/)).toBeTruthy();
  });
  it('opens the requested chapter even when it is in another class',()=>{
    renderBrowser('p11');expect(screen.getByTestId('formula-sheet').textContent).toContain('Motion');expect(screen.getByRole('button',{name:'Class 11'}).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button',{name:'All formula sheets'}));expect(screen.getByText('Motion')).toBeTruthy();
  });
});
