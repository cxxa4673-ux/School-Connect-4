/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PreparationProvider } from '../../../context/PreparationContext';
import { requestNcertFocus, consumeNcertFocus } from '../../../lib/ncertFocus';
import { setLibraryFocus, requestReferenceBooks, consumeReferenceBooks } from '../../../lib/libraryFocus';
import { StudentLibrary } from '../StudentLibrary';

const state = vi.hoisted(() => ({
  currentUser:{id:'student-a',name:'A',role:'student',standardClass:'Class 12',targetExam:'JEE Main',purchasedItems:[] as string[]},
  currentExam:'JEE Main', marketplaceItems:[] as any[], syllabus:[] as any[], platformAdmin:false,
  setCurrentView:vi.fn(), setIsProfileModalOpen:vi.fn(), triggerAIQuickPrompt:vi.fn(),
}));
vi.mock('../../../context/AppContext',()=>({useApp:()=>state}));
vi.mock('../../../lib/config',()=>({getStorageMode:()=> 'local',serverDataPlaneAvailable:()=>false}));
vi.mock('../SinglePagePdfReader',()=>({SinglePagePdfReader:({title}:{title:string})=><div>{title} PDF reader</div>}));
vi.mock('../LibraryDesk',()=>({Library:({onShowNcert}:any)=> <div>Staff library management<button onClick={onShowNcert}>NCERT Hub</button></div>}));
vi.mock('../Library',()=>({Library:({onShowNcert}:any)=> <div>School Library contents<button onClick={onShowNcert}>NCERT Hub</button></div>}));
vi.mock('../../settings/NotificationSettings',()=>({NotificationSettings:()=> <div>Notification settings panel</div>}));
vi.mock('../../dashboard/PlanEntitlementBanner',()=>({PlanEntitlementBanner:()=> <div>Plans panel</div>}));
const mount = (strict=false) => render(strict?<React.StrictMode><PreparationProvider><StudentLibrary/></PreparationProvider></React.StrictMode>:<PreparationProvider><StudentLibrary/></PreparationProvider>);
const row=(id:string,kind:string,data:object,userId='student-a',updatedAt='2026-11-01T12:00:00Z')=>({id,kind,data,userId,updatedAt});
beforeEach(()=>{localStorage.clear();sessionStorage.clear();state.currentUser={id:'student-a',name:'A',role:'student',standardClass:'Class 12',targetExam:'JEE Main',purchasedItems:[]};state.marketplaceItems=[];state.currentExam='JEE Main';vi.clearAllMocks();});
afterEach(()=>{cleanup();vi.restoreAllMocks();vi.unstubAllGlobals();});

describe('Student Library',()=>{
 it.each(['teacher','institution_admin'])('embeds the catalog and retains staff library management for %s', (role)=>{
   state.currentUser.role = role;
   render(<PreparationProvider><StudentLibrary embedded/></PreparationProvider>);
   expect(document.querySelector(`.sl-role-${role}`)).toBeTruthy();
   expect(screen.queryByRole('button',{name:'Open navigation'})).toBeNull();
   fireEvent.click(screen.getByRole('button',{name:'School Library'}));
   expect(screen.getByText('Staff library management')).toBeTruthy();
   fireEvent.click(screen.getByRole('button',{name:'NCERT Hub'}));
   expect(screen.getByRole('heading',{name:'Library'})).toBeTruthy();
 });

 it('uses the real exam-scoped catalog and honest downloads and reading empty states',()=>{
   mount(); expect(screen.getByRole('heading',{name:'Library'})).toBeTruthy();
   expect(screen.getByText('Downloads are not tracked here. Open a book to read its available chapters.')).toBeTruthy();
   expect(screen.getByText('No recent reads yet. Open a chapter to start reading.')).toBeTruthy();
   expect((screen.getByRole('button',{name:'Class 6'}) as HTMLButtonElement).disabled).toBe(true);
   fireEvent.click(screen.getByRole('button',{name:'Class 12'}));
   expect(screen.getAllByText('Physics XII · Part I').length).toBeGreaterThan(0);
   expect(screen.queryByText('Biology XII')).toBeNull();
   fireEvent.click(screen.getByRole('button',{name:'Chemistry'}));
   expect(screen.queryByText('Physics XII · Part I')).toBeNull();
   fireEvent.change(screen.getByLabelText('Search library'),{target:{value:'not-a-book'}});
   expect(screen.getByText(/No books found/)).toBeTruthy();
 });
 it('persists bookmarks per account and provides a bookmark filter',()=>{
   const view=mount();fireEvent.click(screen.getByRole('button',{name:'Class 12'}));
   fireEvent.click(screen.getByRole('button',{name:'Add to bookmarks: Physics XII · Part I'}));
   expect(JSON.parse(localStorage.getItem('sc_preparation_v1_student-a')!).rows[0].data).toMatchObject({scope:'ncert-bookmark',book:'leph1',bookmarked:true});
   fireEvent.click(screen.getByRole('button',{name:'My bookmarks'}));
   expect(within(screen.getByRole('region',{name:'NCERT books'})).getByRole('button',{name:'Remove bookmark: Physics XII · Part I'})).toBeTruthy();
   expect(screen.queryByRole('button',{name:'Add to bookmarks: Physics XII · Part II'})).toBeNull();
   state.currentUser={...state.currentUser,id:'student-b'};
   view.rerender(<PreparationProvider><StudentLibrary/></PreparationProvider>);
   expect(screen.getByText(/No books found/)).toBeTruthy();
 });
 it('reads real chapter activity, resumes the selected chapter and excludes other users and exams',async()=>{
   vi.stubGlobal('fetch',vi.fn().mockResolvedValue({ok:true,headers:{get:()=> 'application/pdf'}}));
   localStorage.setItem('sc_preparation_v1_student-a',JSON.stringify({rows:[row('r1','reading',{book:'leph1',chapter:1,completed:true}),row('r2','reading',{book:'leph1',chapter:2,completed:false},'student-a','2026-11-02T12:00:00Z'),row('r3','reading',{book:'lebo1',chapter:1,completed:true}),row('other','reading',{book:'lech1',chapter:1,completed:true},'student-b')],dirty:[]}));
   mount(true);
   expect(screen.getByText('1/8 chapters completed')).toBeTruthy();
   expect(screen.queryByText('1/5 chapters completed')).toBeNull();
   fireEvent.click(screen.getByRole('button',{name:/Resume Physics XII · Part I, chapter 2/}));
   expect(await screen.findByText(/Physics XII · Part I Chapter 2 PDF reader/)).toBeTruthy();
   expect((screen.getByLabelText('Chapter 2 read') as HTMLInputElement).checked).toBe(false);
   expect(JSON.parse(localStorage.getItem('sc_preparation_v1_student-a')!).rows.some((r:any)=>r.data.book==='leph1'&&r.data.chapter===2)).toBe(true);
 });
 it('opens a book and keeps the existing NCERT chapter reader',()=>{
   mount();fireEvent.click(screen.getByRole('button',{name:'Class 12'}));
   const book=screen.getByRole('button',{name:'Add to bookmarks: Physics XII · Part I'}).closest('article')!;
   fireEvent.click(within(book).getByRole('button',{name:'Read chapters'}));
   expect(screen.getByRole('dialog',{name:'Physics XII · Part I'})).toBeTruthy();
   expect(screen.getByRole('dialog',{name:'Physics XII · Part I'}).closest('.ncert-dialog-overlay')?.parentElement).toBe(document.body);
   expect(screen.getByRole('button',{name:'Chapter 1'})).toBeTruthy();
   fireEvent.click(screen.getByRole('button',{name:'Close reader'}));
   expect(screen.getByRole('heading',{name:'Library'})).toBeTruthy();
 });
 it('opens a chapter in the library dialog and closes with Escape', async()=>{
   vi.stubGlobal('fetch',vi.fn().mockResolvedValue({ok:true,headers:{get:()=> 'application/pdf'}}));
   mount(); const card=screen.getByRole('button',{name:'Add to bookmarks: Physics XII · Part I'}).closest('article')!;
   fireEvent.click(within(card).getByRole('button',{name:'Read chapters'}));
   const dialog=screen.getByRole('dialog',{name:'Physics XII · Part I'});
   expect(screen.getByRole('heading',{name:'Library'})).toBeTruthy();
   fireEvent.click(within(dialog).getByRole('button',{name:'Chapter 1'}));
   expect(await within(dialog).findByText(/Physics XII · Part I Chapter 1 PDF reader/)).toBeTruthy();
   fireEvent.click(within(dialog).getByLabelText('Chapter 1 read'));
   expect((within(dialog).getByLabelText('Chapter 1 read') as HTMLInputElement).checked).toBe(true);
   fireEvent.keyDown(document,{key:'Escape'});
   expect(screen.queryByRole('dialog')).toBeNull();
 });
 it('opens only owned reference books in the Library design and keeps the Study filters',()=>{
   state.currentUser.purchasedItems=['owned','other-subject'];state.marketplaceItems=[{id:'owned',title:'Optics Reference',contentType:'Book',subject:'Physics',classLevel:'Class 12',authorName:'Author',chapter:'Optics'}, {id:'other-subject',title:'Chemistry Reference',contentType:'Book',subject:'Chemistry'}, {id:'not-owned',title:'Unpurchased Physics',contentType:'Book',subject:'Physics'},{id:'notes',title:'Notes',contentType:'Notes',subject:'Physics'}];
   requestReferenceBooks({subject:'Physics',query:'Optics'});mount(true);
   expect(consumeReferenceBooks()).toBeNull(); const grid=screen.getByRole('region',{name:'Reference books'});expect(within(grid).getByRole('heading',{name:'Optics Reference'})).toBeTruthy();expect(grid.querySelector('.sl-book .sl-cover')).toBeTruthy();expect(screen.queryByText('Unpurchased Physics')).toBeNull();expect(screen.queryByText('Chemistry Reference')).toBeNull();
   fireEvent.change(screen.getByLabelText('Search library'),{target:{value:'nothing'}});expect(screen.getByText(/No reference books found/)).toBeTruthy();
   fireEvent.change(screen.getByLabelText('Search library'),{target:{value:''}});fireEvent.click(screen.getByRole('button',{name:'All'}));expect(screen.getByRole('heading',{name:'Chemistry Reference'})).toBeTruthy();expect(screen.queryByText('Unpurchased Physics')).toBeNull();
 });
 it('shows an empty reference shelf when the user has no owned books',()=>{state.marketplaceItems=[{id:'not-owned',title:'Not yours',contentType:'Book',subject:'Physics'}];requestReferenceBooks({subject:'Physics'});mount();expect(screen.getByText(/No reference books found/)).toBeTruthy();expect(screen.queryByText('Not yours')).toBeNull();});
 it('returns from the school library to the themed NCERT catalog',()=>{
   mount();fireEvent.click(screen.getByRole('button',{name:'School Library'}));
   expect(screen.getByText('School Library contents').closest('.student-nested')).toBeTruthy();
   fireEvent.click(screen.getByRole('button',{name:'NCERT Hub'}));
   expect(screen.getByRole('region',{name:'NCERT books'})).toBeTruthy();
 });
 it('forwards strict-mode NCERT and school-library handoffs',()=>{
   requestNcertFocus({classLevel:12,subject:'Chemistry',query:'Chemistry'});
   const view=mount(true);expect(screen.getByRole('button',{name:'Class 12'}).getAttribute('aria-pressed')).toBe('true');
   expect(screen.getByRole('button',{name:'Chemistry'}).getAttribute('aria-pressed')).toBe('true');
   expect((screen.getByLabelText('Search library') as HTMLInputElement).value).toBe('Chemistry');
   expect(consumeNcertFocus()).toBeNull();view.unmount();
   setLibraryFocus({classLevel:12,subject:'Physics',chapter:'Current Electricity'});
   mount(true);expect(screen.getByText('School Library contents')).toBeTruthy();
 });
});
