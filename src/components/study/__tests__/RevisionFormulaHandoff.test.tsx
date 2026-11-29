/** @vitest-environment jsdom */
import React from 'react';
import {cleanup, render, screen} from '@testing-library/react';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {requestRevisionOpen, consumeRevisionOpen} from '../../../lib/studyHandoff';
vi.mock('../../../context/AppContext',()=>({useApp:()=>({currentUser:{id:'student',role:'student',standardClass:'Class 12'},currentExam:'JEE Main',bookmarks:[],questions:[],institution:null,triggerAIQuickPrompt:vi.fn(),setCurrentView:vi.fn()})}));
vi.mock('../../../context/StudyContext',()=>({useStudy:()=>({cardsHydrated:false,importLibraryCards:vi.fn()})}));
vi.mock('../../../context/PreparationContext',()=>({usePreparation:()=>({events:[]})}));
vi.mock('../../../data/chapterKnowledge',()=>({useChapterKnowledge:()=>({items:[],ready:true})}));
vi.mock('../../../lib/useExamChapterScope',()=>({useExamChapterScope:()=>({covered:true,matches:()=>true})}));
vi.mock('../../../lib/subjectScope',()=>({subjectScope:()=>({subjects:['Physics']})}));
vi.mock('../useRevisionSeed',()=>({useRevisionSeed:()=>null}));
vi.mock('../FormulaBrowser',()=>({FormulaBrowser:(props:any)=><div data-testid="formula-props">{JSON.stringify(props)}</div>}));
vi.mock('../RapidDrill',()=>({RapidDrill:()=>null}));
vi.mock('../ShortNotesGrid',()=>({ShortNotesGrid:()=>null}));
vi.mock('../MistakeNotebook',()=>({MistakeNotebook:()=>null}));
vi.mock('../WeakTopicPack',()=>({WeakTopicPack:()=>null}));
vi.mock('../ExamScopeNotice',()=>({ExamScopeNotice:()=>null}));
import {RevisionHub} from '../RevisionHub';
beforeEach(()=>sessionStorage.clear());afterEach(cleanup);
it('preserves and consumes Study formula filters in Strict Mode',()=>{
  requestRevisionOpen({tab:'formulas',subject:'Physics',query:'motion',showGeneral:true});
  render(<React.StrictMode><RevisionHub/></React.StrictMode>);
  expect(JSON.parse(screen.getByTestId('formula-props').textContent!)).toMatchObject({initialSubject:'Physics',initialQuery:'motion',showGeneral:true});
  expect(consumeRevisionOpen()).toBeNull();
});
