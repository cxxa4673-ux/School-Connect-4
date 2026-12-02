/** @vitest-environment jsdom */
import React from 'react';
import {cleanup,fireEvent,render,screen,waitFor,within} from '@testing-library/react';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import type {ForumThread} from '../../../types';
const state=vi.hoisted(()=>({currentUser:{id:'me',name:'Student',role:'student',standardClass:'Class 12',targetExam:'JEE Main'},setCurrentView:vi.fn(),setIsProfileModalOpen:vi.fn(),triggerAIQuickPrompt:vi.fn(),sendMessage:vi.fn(),channels:[],setActiveChannelId:vi.fn(),forumThreads:[] as ForumThread[],cardsHydrated:true,createThread:vi.fn(),replyToThread:vi.fn(),upvoteThread:vi.fn(),upvoteReply:vi.fn(),acceptReply:vi.fn(),deleteThread:vi.fn(),registerThreadView:vi.fn()}));
vi.mock('../../../context/AppContext',()=>({useApp:()=>state}));
vi.mock('../../../context/StudyContext',()=>({useStudy:()=>state}));
import {StudentForum} from '../StudentForum';
const thread=(id:string,title:string,category:ForumThread['category'],views:number,replyCount:number,pinned=false):ForumThread=>({id,userId:'me',title,body:'Study question',category,tags:['revision'],authorName:'Author '+id,authorRole:'student',authorAvatar:'',createdAt:`2026-01-0${Number(id)}T10:00:00Z`,upvotes:[],views,isPinned:pinned,replies:Array.from({length:replyCount},(_,i)=>({id:`${id}-${i}`,threadId:id,authorId:'other',authorName:`Reply ${i}`,authorRole:'student',authorAvatar:'',text:'specific explanation',createdAt:`2026-01-0${Number(id)}T1${2+i}:00:00Z`,upvotes:[]}))});
beforeEach(()=>{vi.clearAllMocks();state.currentUser.role='student';state.forumThreads=[thread('1','Pinned General','General',5,0,true),thread('2','Physics question','Physics',20,1),thread('3','Chemistry question','Chemistry',10,2)];state.cardsHydrated=true;});
afterEach(cleanup);
describe('student forum overview',()=>{
 it('uses real thread counts, pinned status and last replies without invented activity',()=>{render(<StudentForum/>);expect(screen.getByRole('heading',{name:'Discussion Forum'})).toBeTruthy();const card=screen.getByRole('button',{name:'Open thread: Pinned General'}).closest('article')!;expect(within(card).getByText('PINNED')).toBeTruthy();expect(within(card).getByText('No replies yet')).toBeTruthy();expect(within(card).getByText('0')).toBeTruthy();expect(screen.getByText('by Reply 1')).toBeTruthy();});
 it('filters subjects and searches reply text',async()=>{render(<StudentForum/>);fireEvent.click(screen.getByRole('button',{name:'Physics'}));expect(screen.getByText('Physics question')).toBeTruthy();expect(screen.queryByText('Chemistry question')).toBeNull();fireEvent.click(screen.getByRole('button',{name:'All'}));fireEvent.change(screen.getByLabelText('Search threads'),{target:{value:'specific explanation'}});await waitFor(()=>expect(screen.queryByText('Pinned General')).toBeNull());expect(screen.getByText('Physics question')).toBeTruthy();});
 it('sorts actual views and replies, preserving pinned threads',()=>{render(<StudentForum/>);const titles=()=>within(screen.getByRole('region',{name:'Discussion threads'})).getAllByRole('heading').map(el=>el.textContent);fireEvent.click(screen.getByRole('button',{name:'Most Viewed'}));expect(titles()).toEqual(['Pinned General','Physics question','Chemistry question']);fireEvent.click(screen.getByRole('button',{name:'Most Replied'}));expect(titles()).toEqual(['Pinned General','Chemistry question','Physics question']);});
 it('keeps extra categories and existing detail actions available',()=>{render(<StudentForum/>);fireEvent.click(screen.getByRole('button',{name:'More forum filters'}));fireEvent.click(screen.getByRole('button',{name:'Doubts'}));expect(screen.getByText('No threads match those filters')).toBeTruthy();fireEvent.click(screen.getByRole('button',{name:'All'}));fireEvent.click(screen.getByRole('button',{name:'Open thread: Physics question'}));expect(screen.getByRole('dialog',{name:'Physics question'})).toBeTruthy();expect(state.registerThreadView).toHaveBeenCalledWith('2');fireEvent.click(screen.getByRole('button',{name:'Close thread'}));expect(screen.queryByRole('dialog',{name:'Physics question'})).toBeNull();});
 it('collapses and reopens the sidebar and opens the profile',()=>{render(<StudentForum/>);fireEvent.click(screen.getByRole('button',{name:'Collapse sidebar'}));expect(document.querySelector('.sf-page')?.classList.contains('sf-collapsed')).toBe(true);fireEvent.click(screen.getByRole('button',{name:'Open navigation'}));expect(document.querySelector('.sf-page')?.classList.contains('sf-collapsed')).toBe(false);fireEvent.click(screen.getAllByRole('button',{name:'Open profile'})[0]);expect(state.setIsProfileModalOpen).toHaveBeenCalledWith(true);});
 it('opens the existing composer and student navigation',()=>{render(<StudentForum/>);fireEvent.click(screen.getByRole('button',{name:'Create Thread'}));expect(screen.getByRole('dialog',{name:'Start a discussion'})).toBeTruthy();fireEvent.click(screen.getByRole('button',{name:'Cancel'}));fireEvent.click(screen.getByRole('button',{name:'Study Groups'}));expect(state.setCurrentView).toHaveBeenCalledWith('study-groups');fireEvent.click(screen.getByRole('button',{name:'Open navigation'}));expect(screen.getAllByRole('button',{name:'Close navigation'}).length).toBeGreaterThan(0);});
});

describe('shared forum layout',()=>{
 it('keeps parent access read-only, including threads previously authored by the parent',()=>{
   state.currentUser.role='parent';render(<StudentForum embedded/>);
   expect(screen.getByText('Read-only for parents')).toBeTruthy();
   expect(screen.queryByRole('button',{name:'Open profile'})).toBeNull();
   expect(screen.queryByRole('button',{name:'Create Thread'})).toBeNull();
   expect(screen.queryByRole('button',{name:'Study Groups'})).toBeNull();
   fireEvent.click(screen.getByRole('button',{name:'Open thread: Physics question'}));
   const dialog=screen.getByRole('dialog',{name:'Physics question'});
   expect(within(dialog).queryByRole('button',{name:'Delete thread'})).toBeNull();
   expect(within(dialog).queryByRole('button',{name:/Mark as answer/})).toBeNull();
   expect(within(dialog).queryByPlaceholderText(/Write an answer/)).toBeNull();
 });
 it.each(['teacher','institution_admin'])('%s retains composer and thread actions without a second student sidebar',(role)=>{
   state.currentUser.role=role;render(<StudentForum embedded/>);
   expect(screen.queryByRole('button',{name:'Study Groups'})).toBeNull();
   expect(screen.queryByRole('button',{name:'Open profile'})).toBeNull();
   fireEvent.click(screen.getByRole('button',{name:'Create Thread'}));
   expect(screen.getByRole('dialog',{name:'Start a discussion'})).toBeTruthy();
   fireEvent.click(screen.getByRole('button',{name:'Cancel'}));
   fireEvent.click(screen.getByRole('button',{name:'Open thread: Physics question'}));
   expect(screen.getByRole('button',{name:'Delete thread'})).toBeTruthy();
   expect(screen.getByPlaceholderText(/Write an answer/)).toBeTruthy();
 });
});
