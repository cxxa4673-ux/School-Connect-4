/** @vitest-environment jsdom */
import React from 'react';
import {cleanup, fireEvent, render, screen, within} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
const state=vi.hoisted(()=>({currentUser:{id:'student',role:'student',purchasedItems:['chem']},currentExam:'JEE Main',triggerAIQuickPrompt:vi.fn(),file:vi.fn()}));
vi.mock('../../../context/AppContext',()=>({useApp:()=>state}));
vi.mock('../../../services/storeService',async original=>({...await original<typeof import('../../../services/storeService')>(),loadOrders:()=>[],contentUrlFor:state.file}));
import {StudyPracticeWorksheets} from '../StudyPracticeWorksheets';
const items=[
 {id:'physics',title:'Motion Practice',subject:'Physics',classLevel:'Class 12',chapter:'Motion',contentType:'Practice Set',authorName:'Teacher',description:'A real worksheet',sections:[{heading:'Questions',points:['Calculate the velocity','Find acceleration']}]},
 {id:'chem',title:'Chemistry Paper',subject:'Chemistry',classLevel:'Class 11',contentType:'Test Series',authorName:'Teacher',url:'https://example.com/paper.pdf'},
 {id:'other',title:'A guide',subject:'Physics',contentType:'Guide'},
] as any;
const props={items,ready:true,examCovered:true,showGeneral:false,onBack:vi.fn(),onBrowseAll:vi.fn(),onToggleGeneral:vi.fn()};
beforeEach(()=>{localStorage.clear();vi.clearAllMocks();state.file.mockResolvedValue(null)});afterEach(()=>{cleanup();vi.unstubAllGlobals()});
describe('Study practice worksheets',()=>{
 it('uses real practice material, subject/search filters and no invented progress',()=>{
  render(<StudyPracticeWorksheets {...props} initialSubject="Physics" initialQuery="velocity"/>);
  expect(screen.getByText('2 practice sets and test resources available')).toBeTruthy();expect(screen.getByText('Motion Practice')).toBeTruthy();expect(screen.queryByText('Chemistry Paper')).toBeNull();expect(screen.queryByText('A guide')).toBeNull();expect(screen.getByText('Progress not tracked for this material')).toBeTruthy();expect(screen.queryByText(/25 Questions|Not Started|Completed/)).toBeNull();expect((screen.getByRole('button',{name:'Download All'}) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.change(screen.getByLabelText('Search practice sets'),{target:{value:''}});fireEvent.click(screen.getByRole('button',{name:'Chemistry'}));expect(screen.getByText('Chemistry Paper')).toBeTruthy();fireEvent.change(screen.getByLabelText('Search practice sets'),{target:{value:'nothing'}});expect(screen.getByText(/No practice worksheets match/)).toBeTruthy();
 });
 it('opens complete material, supports keyboard close, focus restoration and AI',()=>{
  render(<StudyPracticeWorksheets {...props}/>);const button=within(screen.getByText('Motion Practice').closest('article')!).getByRole('button',{name:'Open material'});button.focus();fireEvent.click(button);const dialog=screen.getByRole('dialog',{name:'Motion Practice'});expect(within(dialog).getByText('Find acceleration')).toBeTruthy();fireEvent.keyDown(document,{key:'Escape'});expect(screen.queryByRole('dialog')).toBeNull();expect(document.activeElement).toBe(button);fireEvent.click(button);fireEvent.click(within(screen.getByRole('dialog')).getByRole('button',{name:'Practice with AI'}));expect(state.triggerAIQuickPrompt).toHaveBeenCalledWith(expect.stringContaining('Motion Practice'));
 });
 it('retains owned material filter, class, file access and back actions',async()=>{
  render(<StudyPracticeWorksheets {...props}/>);fireEvent.change(screen.getByLabelText('Class'),{target:{value:'Class 11'}});expect(screen.queryByText('Motion Practice')).toBeNull();fireEvent.click(screen.getByRole('button',{name:'My materials'}));expect(screen.getByText('1 practice set or test resource available')).toBeTruthy();fireEvent.click(screen.getByRole('button',{name:'Open material'}));const dialog=screen.getByRole('dialog',{name:'Chemistry Paper'});fireEvent.click(within(dialog).getByRole('button',{name:/Open PDF/}));expect((await within(dialog).findByRole('status')).textContent).toContain('does not have a file link');expect(state.file).toHaveBeenCalledWith(expect.objectContaining({id:'chem'}));fireEvent.click(within(dialog).getByRole('button',{name:'Done'}));fireEvent.click(screen.getByRole('button',{name:'Browse all materials'}));fireEvent.click(screen.getByRole('button',{name:'Study overview'}));expect(props.onBrowseAll).toHaveBeenCalled();expect(props.onBack).toHaveBeenCalled();
 });
 it('opens an available file via the existing secure URL resolver',async()=>{
  const open=vi.fn();vi.stubGlobal('open',open);state.file.mockResolvedValue('https://example.com/paper.pdf');render(<StudyPracticeWorksheets {...props}/>);fireEvent.click(within(screen.getByText('Chemistry Paper').closest('article')!).getByRole('button',{name:'Open material'}));fireEvent.click(within(screen.getByRole('dialog')).getByRole('button',{name:/Open PDF/}));await vi.waitFor(()=>expect(open).toHaveBeenCalledWith('https://example.com/paper.pdf','_blank','noopener,noreferrer'));
 });
 it('offers general material explicitly for an uncovered exam',()=>{render(<StudyPracticeWorksheets {...props} examCovered={false}/>);fireEvent.click(screen.getByRole('button',{name:'Show general material'}));expect(props.onToggleGeneral).toHaveBeenCalled()});
 it('shows an honest empty state without sample data',()=>{render(<StudyPracticeWorksheets {...props} items={[]}/>);expect(screen.getByText(/No practice worksheets available/)).toBeTruthy();expect(screen.queryByText('Electrostatics — Level 1 & 2 DPP')).toBeNull()});
});
