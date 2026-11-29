/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
const state=vi.hoisted(()=>({
 user:{id:'notes-user',role:'student',accountType:'independent',standardClass:'Class 12',targetExam:'JEE Main'},
 items:[
  {id:'p12',subject:'Physics',chapter:'Electric Fields',classLevel:'Class 12',exams:['JEE Main'],summary:'Charges and fields',notes:[{heading:'Key laws',points:['Coulomb law','Gauss law']},{heading:'Field',points:['Inside conductor is zero']}],formulas:[],mistakes:['Check units'],strategy:['Use symmetry'],map:{label:'x'}},
  {id:'c12',subject:'Chemistry',chapter:'Thermodynamics',classLevel:'Class 12',exams:['JEE Main'],summary:'Energy and heat',notes:[{heading:'Energy',points:['Gibbs energy']}],formulas:[],mistakes:[],strategy:[],map:{label:'x'}},
  {id:'p11',subject:'Physics',chapter:'Motion',classLevel:'Class 11',exams:['JEE Main'],summary:'Velocity',notes:[{heading:'Motion',points:['Acceleration']}],formulas:[],mistakes:[],strategy:[],map:{label:'x'}}
 ],
 formulas:vi.fn(),deck:vi.fn(),drill:vi.fn(),view:vi.fn(),importCards:vi.fn(()=>({added:1})), ai:vi.fn()
}));
vi.mock('../../../context/AppContext',()=>({useApp:()=>({currentUser:state.user,institution:null,currentExam:'JEE Main',setCurrentView:state.view,triggerAIQuickPrompt:state.ai})}));
vi.mock('../../../context/StudyContext',()=>({useStudy:()=>({importLibraryCards:state.importCards})}));
vi.mock('../../../context/PreparationContext',()=>({usePreparation:()=>({rows:[]})}));
vi.mock('../../../data/chapterKnowledge',()=>({useChapterKnowledge:()=>({items:state.items,ready:true})}));
vi.mock('../../../lib/subjectScope',()=>({subjectScope:()=>({subjects:['Physics','Chemistry']})}));
vi.mock('../../../lib/useExamChapterScope',()=>{const scope={covered:true,matches:()=>true,general:()=>true};return {useExamChapterScope:()=>scope};});
vi.mock('../../../lib/revisionContent',()=>({buildChapterDeck:()=>({deck:'Deck',id:'id',cards:[{key:'n1'},{key:'f1'}]})}));
vi.mock('../usePyqIndex',()=>{const index=new Map([['p12',{count:5,bankChapters:['Electric Fields']}]]);return {usePyqIndex:()=>({byKnowledge:index})};});
import { ShortNotesGrid } from '../ShortNotesGrid';
const open=(id?:string)=>render(<ShortNotesGrid focusKnowledgeId={id} onOpenDeck={state.deck} onOpenFormulas={state.formulas} onOpenDrill={state.drill}/>);
beforeEach(()=>vi.clearAllMocks());afterEach(cleanup);
describe('short note quick reader',()=>{
 it('searches and filters real chapter cards, opens full notes and retains revision actions',()=>{
  open();expect(screen.getAllByTestId('short-note-card')).toHaveLength(2);fireEvent.change(screen.getByLabelText('Search short notes'),{target:{value:'Gauss'}});
  const card=screen.getByTestId('short-note-card');expect(card.textContent).toContain('Electric Fields');expect(card.textContent).toContain('3 key points');const trigger=within(card).getByRole('button',{name:/Read Note/});trigger.focus();fireEvent.click(trigger);
  const dialog=screen.getByRole('dialog',{name:'Electric Fields'});expect(dialog.textContent).toContain('Gauss law');expect(dialog.textContent).toContain('Inside conductor is zero');expect(dialog.textContent).toContain('Check units');expect(dialog.textContent).toContain('Use symmetry');expect(document.activeElement).toBe(within(dialog).getByRole('button',{name:'Close note'}));
  fireEvent.click(within(dialog).getByRole('button',{name:'Add to flashcards'}));expect(state.importCards).toHaveBeenCalled();expect(within(dialog).getByRole('status').textContent).toContain('added');
  fireEvent.click(within(dialog).getByRole('button',{name:'Formulas'}));expect(state.formulas).toHaveBeenCalledWith('p12');fireEvent.click(within(dialog).getByRole('button',{name:'Drill'}));expect(state.drill).toHaveBeenCalledWith('p12');
  fireEvent.keyDown(document,{key:'Escape'});expect(screen.queryByRole('dialog')).toBeNull();expect(document.activeElement).toBe(trigger);
  fireEvent.change(screen.getByLabelText('Search short notes'),{target:{value:''}});fireEvent.click(screen.getByRole('button',{name:'Chemistry'}));expect(screen.getAllByTestId('short-note-card')).toHaveLength(1);fireEvent.change(screen.getByLabelText('Search short notes'),{target:{value:'nonexistent'}});expect(screen.getByTestId('short-notes-empty')).toBeTruthy();
 });
 it('does not open a deep link outside the current exam scope',()=>{
  const scope = {covered:true,matches:(k:{id:string})=>k.id !== 'p11',general:()=>true} as any;
  render(<ShortNotesGrid focusKnowledgeId="p11" onOpenDeck={state.deck} onOpenFormulas={state.formulas} examScope={scope}/>);
  expect(screen.queryByRole('dialog')).toBeNull();expect(screen.queryByText('Motion')).toBeNull();
 });
 it('opens a deep linked chapter in a different class and dismisses in place',()=>{
  open('p11');const dialog=screen.getByRole('dialog',{name:'Motion'});expect(within(dialog).getByText('Acceleration')).toBeTruthy();expect(screen.getByRole('button',{name:'Class 11'}).getAttribute('aria-pressed')).toBe('true');fireEvent.click(within(dialog).getByRole('button',{name:'Done Reading'}));expect(screen.queryByRole('dialog')).toBeNull();expect(screen.getByText('Motion')).toBeTruthy();
 });
});
