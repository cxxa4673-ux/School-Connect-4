/** @vitest-environment jsdom */
import React from 'react';
import {cleanup, fireEvent, render, screen, within} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
const state=vi.hoisted(()=>({currentUser:{id:'me',name:'Student',role:'student',standardClass:'Class 12',targetExam:'JEE Main',enrolledExams:['JEE Main','NEET']},currentExam:'JEE Main',availableExams:['JEE Main','NEET'], marketplaceItems:[{id:'note',title:'Optics Notes',description:'Light',subject:'Physics',contentType:'Notes',authorName:'Teacher'},{id:'chem',title:'Chemical Notes',description:'Atoms',subject:'Chemistry',contentType:'Notes',authorName:'Teacher'}],studySessions:[{id:'one',userId:'me',topic:'Optics',subject:'Physics',source:'manual',minutes:25,startedAt:'2026-01-01T12:00:00Z'},{id:'two',userId:'other',topic:'Other user',source:'manual',minutes:20,startedAt:'2026-01-02T12:00:00Z'}],setCurrentView:vi.fn(),setIsProfileModalOpen:vi.fn(),triggerAIQuickPrompt:vi.fn(),setCurrentExam:vi.fn(),enrollExam:vi.fn()}));
vi.mock('../../../context/AppContext',()=>({useApp:()=>state}));
vi.mock('../../../context/StudyContext',()=>({useStudy:()=>state}));
vi.mock('../../../data/chapterKnowledge',()=>({useChapterKnowledge:()=>({items:[],ready:true})}));
vi.mock('../../../data/studyRepository',()=>({STUDY_REPOSITORY_ITEMS:[]}));
vi.mock('../../../lib/chapterContent',()=>({buildAllChapterResources:()=>[]}));
vi.mock('../../../lib/useExamChapterScope',()=>({useExamBundledFilter:()=>({scope:{covered:true,matches:()=>true},showGeneral:false,setShowGeneral:vi.fn(),keep:()=>true})}));
vi.mock('../StudyHub',()=>({StudyHub:({initialFilters}:any)=><div data-testid="detail">{JSON.stringify(initialFilters)}</div>}));
import {StudentStudy} from '../StudentStudy';
import {consumeNcertFocus} from '../../../lib/ncertFocus';
import {requestStudyOpen} from '../../../lib/studyHandoff';
beforeEach(()=>{sessionStorage.clear();vi.clearAllMocks();state.currentExam='JEE Main';});
afterEach(cleanup);
describe('student Study overview',()=>{
 it('shows honest availability and only the current user’s real activity',()=>{render(<StudentStudy/>);expect(screen.getByRole('heading',{name:'Study'})).toBeTruthy();expect(screen.getByText('Optics')).toBeTruthy();expect(screen.queryByText('Other user')).toBeNull();expect(screen.getByRole('button',{name:'Download All'}).hasAttribute('disabled')).toBe(true);expect(screen.getByRole('button',{name:'Open Video Lectures'}).hasAttribute('disabled')).toBe(true);expect(screen.getByText('No live lecture available')).toBeTruthy();});
 it('applies subject and search to counts and passes the same filters to the resource library',()=>{render(<StudentStudy/>);const card=screen.getByRole('heading',{name:'Revision Notes'}).closest('article')!;expect(within(card).getByText('2 resources')).toBeTruthy();fireEvent.click(screen.getByRole('button',{name:'Physics'}));fireEvent.change(screen.getByLabelText('Search study materials'),{target:{value:'Optics'}});expect(within(card).getByText('1 resources')).toBeTruthy();fireEvent.click(within(card).getByRole('button',{name:'Open Revision Notes'}));expect(JSON.parse(screen.getByTestId('detail').textContent!)).toMatchObject({shelf:'Notes',subject:'Physics',query:'Optics'});fireEvent.click(screen.getByRole('button',{name:'Study overview'}));expect(screen.getByRole('heading',{name:'Study'})).toBeTruthy();});
 it('passes NCERT subject focus and query to the existing catalog',()=>{render(<StudentStudy/>);fireEvent.click(screen.getByRole('button',{name:'Physics'}));fireEvent.change(screen.getByLabelText('Search study materials'),{target:{value:'motion'}});fireEvent.click(screen.getByRole('button',{name:'Open NCERT Books'}));expect(state.setCurrentView).toHaveBeenCalledWith('ncert');expect(consumeNcertFocus()).toMatchObject({subject:'Physics',query:'motion'});expect(consumeNcertFocus()).toBeNull();});
 it('forwards pending chapter handoffs directly to the existing hub',()=>{requestStudyOpen({knowledgeId:'motion',kind:'formulas'});render(<StudentStudy/>);expect(screen.getByTestId('detail')).toBeTruthy();});
 it('keeps navigation, profile and exam switching accessible',()=>{render(<StudentStudy/>);fireEvent.click(screen.getByRole('button',{name:'Open profile'}));expect(state.setIsProfileModalOpen).toHaveBeenCalledWith(true);fireEvent.click(screen.getAllByRole('button',{name:'Mind Map & Flashcards'})[1]);expect(state.setCurrentView).toHaveBeenCalledWith('mind-map-flashcards');fireEvent.click(screen.getByTitle('Change Target Exam'));fireEvent.click(screen.getByRole('button',{name:'NEET'}));expect(state.setCurrentExam).toHaveBeenCalledWith('NEET');});
});
