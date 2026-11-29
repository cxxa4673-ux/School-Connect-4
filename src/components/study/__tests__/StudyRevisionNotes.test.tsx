/** @vitest-environment jsdom */
import React from 'react';
import {cleanup, fireEvent, render, screen, within} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {PreparationProvider} from '../../../context/PreparationContext';
const state = vi.hoisted(() => ({ currentUser:{id:'notes-student', role:'student', purchasedItems:['b']}, currentExam:'JEE Main', triggerAIQuickPrompt:vi.fn(), setCurrentView:vi.fn() }));
vi.mock('../../../context/AppContext',()=>({useApp:()=>state}));
vi.mock('../../../lib/config',()=>({getStorageMode:()=> 'local',serverDataPlaneAvailable:()=>false}));
vi.mock('../../../services/storeService',async original=>({...await original<typeof import('../../../services/storeService')>(),contentUrlFor:vi.fn(async()=>null)}));
import {StudyRevisionNotes} from '../StudyRevisionNotes';
const notes = [
 {id:'a',title:'Electric Fields',contentType:'Notes',subject:'Physics',classLevel:'Class 12',description:'Charges and force',authorName:'Teacher',sections:[{heading:'Field laws',body:'Field description',points:['Coulomb law','Superposition']},{heading:'More details',points:['Potential']}]},
 {id:'b',title:'Chemical Bonds',contentType:'Notes',subject:'Chemistry',classLevel:'Class 11',authorName:'Teacher',sections:[],url:'https://example.com/notes.pdf'},
 {id:'c',title:'Not a note',contentType:'Book',subject:'Physics'}
] as any;
const props = {items:notes,ready:true,examCovered:true,showGeneral:false,onToggleGeneral:vi.fn(),onBrowseAll:vi.fn(),onBack:vi.fn()};
const mount=(overrides:Partial<React.ComponentProps<typeof StudyRevisionNotes>>={})=>render(<PreparationProvider><StudyRevisionNotes {...props} {...overrides}/></PreparationProvider>);
beforeEach(()=>{localStorage.clear();sessionStorage.clear();vi.clearAllMocks();state.currentUser={id:'notes-student',role:'student',purchasedItems:['b']}});afterEach(cleanup);
describe('Study revision notes',()=>{
 it('uses actual notes, section counts, subject filters, initial filters and search',()=>{
  mount({initialSubject:'Physics',initialQuery:'Coulomb'});expect(screen.getByText('2 notes and study materials available')).toBeTruthy();expect(screen.getByText('Electric Fields')).toBeTruthy();expect(screen.getByText(/2 sections/)).toBeTruthy();expect(screen.queryByText('Chemical Bonds')).toBeNull();expect(screen.queryByText('Not a note')).toBeNull();
  fireEvent.change(screen.getByLabelText('Search revision notes'),{target:{value:''}});fireEvent.click(screen.getByRole('button',{name:'Chemistry (1)'}));expect(screen.getByText('Chemical Bonds')).toBeTruthy();fireEvent.change(screen.getByLabelText('Search revision notes'),{target:{value:'missing'}});expect(screen.getByText(/No revision notes match/)).toBeTruthy();
 });
 it('reads the complete real note, persists a bookmark for this account, and restores focus',()=>{
  const view=mount();const card=screen.getByText('Electric Fields').closest('article')!;const button=within(card).getByRole('button',{name:'Read Notes'});button.focus();fireEvent.click(button);const dialog=screen.getByRole('dialog',{name:'Electric Fields'});expect(within(dialog).getByText('Field description')).toBeTruthy();expect(within(dialog).getByText('Superposition')).toBeTruthy();expect(within(dialog).getByText('Potential')).toBeTruthy();fireEvent.click(within(dialog).getByRole('button',{name:'Bookmark Note'}));expect(within(dialog).getByRole('button',{name:'Bookmarked'}).getAttribute('aria-pressed')).toBe('true');fireEvent.keyDown(document,{key:'Escape'});expect(screen.queryByRole('dialog')).toBeNull();expect(document.activeElement).toBe(button);fireEvent.click(screen.getByRole('switch',{name:'Bookmarked Only'}));expect(screen.queryByText('Chemical Bonds')).toBeNull();view.unmount();const again=mount();fireEvent.click(screen.getByRole('switch',{name:'Bookmarked Only'}));expect(screen.getByText('Electric Fields')).toBeTruthy();again.unmount();state.currentUser={...state.currentUser,id:'other'};mount();fireEvent.click(screen.getByRole('switch',{name:'Bookmarked Only'}));expect(screen.getByText(/No revision notes match/)).toBeTruthy();
 });
 it('keeps owned-note filter, file opening feedback, AI and browse actions',async()=>{
  mount();fireEvent.click(screen.getByRole('button',{name:'My notes'}));expect(screen.queryByText('Electric Fields')).toBeNull();fireEvent.click(screen.getByRole('button',{name:'Read Notes'}));const dialog=screen.getByRole('dialog',{name:'Chemical Bonds'});fireEvent.click(within(dialog).getByRole('button',{name:/Open PDF/}));expect((await within(dialog).findByRole('status')).textContent).toContain('does not have a file link');fireEvent.click(within(dialog).getByRole('button',{name:'Practice with AI'}));expect(state.triggerAIQuickPrompt).toHaveBeenCalledWith(expect.stringContaining('Chemical Bonds'));fireEvent.click(screen.getByRole('button',{name:'Browse all materials'}));expect(props.onBrowseAll).toHaveBeenCalled();
 });
 it('offers explicit opt-in to general material for uncovered exams',()=>{mount({examCovered:false});expect(screen.getByText(/No bundled chapter notes/)).toBeTruthy();fireEvent.click(screen.getByRole('button',{name:'Show general material'}));expect(props.onToggleGeneral).toHaveBeenCalled()});
});
