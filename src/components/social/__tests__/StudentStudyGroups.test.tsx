/** @vitest-environment jsdom */
import React from 'react';
import {cleanup, fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import type {StudyGroup} from '../../../types';
const state=vi.hoisted(()=>({currentUser:{id:'me',name:'Student',role:'student',standardClass:'Class 12',targetExam:'JEE Main',avatar:''},setCurrentView:vi.fn(),setIsProfileModalOpen:vi.fn(),studyGroups:[] as StudyGroup[],discoverableGroups:[] as StudyGroup[],createGroup:vi.fn(),joinGroupByCode:vi.fn(),openGroupChat:vi.fn(),leaveGroup:vi.fn(),deleteGroup:vi.fn(),removeGroupMember:vi.fn()}));
vi.mock('../../../context/AppContext',()=>({useApp:()=>state}));
vi.mock('../../../context/StudyContext',()=>({useStudy:()=>state}));
vi.mock('../StudyGroupsView',()=>({StudyGroupsView:()=> <div>Existing group management</div>}));
import {StudentStudyGroups} from '../StudentStudyGroups';
const group=(id:string,name:string,owner:string,isPrivate=false):StudyGroup=>({id,name,userId:owner,subject:'Physics',description:'Study mechanics',joinCode:id==='public'?'ABC123':'XYZ789',isPrivate,memberIds:[owner],members:[{id:owner,name:'Owner',avatar:'',role:'student'}],announcements:[],targetExam:'JEE Main',createdAt:'2026-01-01'});
beforeEach(()=>{vi.clearAllMocks();state.currentUser.role='student';state.studyGroups=[group('mine','My Physics','me',true)];state.discoverableGroups=[...state.studyGroups,group('public','Physics Friends','other'),group('private','Private Hidden','other',true)];state.joinGroupByCode.mockResolvedValue({ok:true,message:'Joined group.'});state.createGroup.mockResolvedValue({name:'New Group',joinCode:'NEW123'});state.leaveGroup.mockResolvedValue(undefined);state.deleteGroup.mockResolvedValue(undefined);state.removeGroupMember.mockResolvedValue(undefined);});
afterEach(cleanup);
describe('student study groups',()=>{
 it('shows real visible groups and never exposes private groups from discovery',()=>{render(<StudentStudyGroups/>);expect(screen.getByRole('heading',{name:'Study Groups'})).toBeTruthy();expect(screen.getByText('My Physics')).toBeTruthy();expect(screen.getByText('Physics Friends')).toBeTruthy();expect(screen.queryByText('Private Hidden')).toBeNull();expect(screen.getByText('Presence unavailable')).toBeTruthy();expect(screen.getByRole('button',{name:'Class-wise'}).hasAttribute('disabled')).toBe(true);});
 it('searches and joins public groups with the existing join operation',async()=>{render(<StudentStudyGroups/>);fireEvent.change(screen.getByRole('textbox',{name:'Search groups'}),{target:{value:'friends'}});expect(screen.queryByText('My Physics')).toBeNull();const card=screen.getByText('Physics Friends').closest('article')!;fireEvent.click(within(card).getByRole('button',{name:'Join'}));await waitFor(()=>expect(state.joinGroupByCode).toHaveBeenCalledWith('ABC123'));expect(await screen.findByText('Joined group.')).toBeTruthy();});
 it('creates a group with a genuine code and supports joining by code',async()=>{render(<StudentStudyGroups/>);fireEvent.click(screen.getByRole('button',{name:'Create Group'}));fireEvent.change(screen.getByLabelText('Group name'),{target:{value:'New Group'}});fireEvent.click(screen.getByRole('radio',{name:/^Private/}));fireEvent.click(screen.getByRole('button',{name:'Create group'}));expect(state.createGroup).toHaveBeenCalledWith(expect.objectContaining({name:'New Group',isPrivate:true}));expect(await screen.findByText(/Share code NEW123/)).toBeTruthy();fireEvent.change(screen.getByLabelText('Group join code'),{target:{value:'abc123'}});fireEvent.submit(screen.getByLabelText('Group join code').closest('form')!);await waitFor(()=>expect(state.joinGroupByCode).toHaveBeenCalledWith('ABC123'));});
 it('explains audience choices and does not pretend school-only is available',()=>{render(<StudentStudyGroups/>);fireEvent.click(screen.getByRole('button',{name:'Create Group'}));expect((screen.getByRole('radio',{name:/Public/}) as HTMLInputElement).checked).toBe(true);expect(screen.getByRole('radio',{name:/School only/}).hasAttribute('disabled')).toBe(true);expect(screen.getByText(/Private does not restrict access to your school/)).toBeTruthy();});
 it('shows a direct delete action only for the owner',async()=>{const confirm=vi.spyOn(window,'confirm').mockReturnValue(true);render(<StudentStudyGroups/>);fireEvent.click(screen.getByRole('button',{name:'Delete My Physics'}));await waitFor(()=>expect(state.deleteGroup).toHaveBeenCalledWith('mine'));confirm.mockRestore();});
 it('opens group chat and preserves the original management interface',()=>{render(<StudentStudyGroups/>);const card=screen.getByText('My Physics').closest('article')!;fireEvent.click(within(card).getByRole('button',{name:'Open chat'}));expect(state.openGroupChat).toHaveBeenCalledWith('mine');fireEvent.click(screen.getByRole('button',{name:/Manage groups/}));expect(screen.getByText('Existing group management')).toBeTruthy();expect(screen.getByText('Existing group management').closest('.student-nested')).toBeTruthy();fireEvent.click(screen.getByRole('button',{name:'Groups overview'}));expect(screen.getByText('My Physics')).toBeTruthy();});
 it('shows a meaningful join failure',async()=>{state.joinGroupByCode.mockRejectedValueOnce(new Error('offline'));render(<StudentStudyGroups/>);fireEvent.change(screen.getByLabelText('Group join code'),{target:{value:'bad123'}});fireEvent.submit(screen.getByLabelText('Group join code').closest('form')!);expect(await screen.findByRole('status')).toBeTruthy();});
 it('lets only the owner remove members and delete, and confirms destructive actions',async()=>{
   state.studyGroups[0].memberIds.push('peer');state.studyGroups[0].members.push({id:'peer',name:'Peer',avatar:'',role:'student'});
   const confirm=vi.spyOn(window,'confirm').mockReturnValue(true);
   render(<StudentStudyGroups/>);fireEvent.click(screen.getByRole('button',{name:'Manage My Physics'}));
   expect(screen.getByText(/Private: only members/)).toBeTruthy();expect(screen.getByRole('button',{name:'Delete My Physics'})).toBeTruthy();
   fireEvent.click(screen.getByRole('button',{name:'Remove'}));
   await waitFor(()=>expect(state.removeGroupMember).toHaveBeenCalledWith('mine','peer'));
   fireEvent.click(screen.getByRole('button',{name:'Delete group'}));
   await waitFor(()=>expect(state.deleteGroup).toHaveBeenCalledWith('mine'));
   expect(confirm).toHaveBeenCalledTimes(2);confirm.mockRestore();
 });
 it('offers a member leave, not owner controls, and reports errors',async()=>{
   const joined=group('joined','Joined group','other',true);joined.memberIds.push('me');joined.members.push({id:'me',name:'Me',avatar:'',role:'student'});
   state.studyGroups=[joined];state.discoverableGroups=[joined];state.leaveGroup.mockRejectedValueOnce(new Error('network unavailable'));
   const confirm=vi.spyOn(window,'confirm').mockReturnValue(true);render(<StudentStudyGroups/>);
   fireEvent.click(screen.getByRole('button',{name:'Manage Joined group'}));
   expect(screen.queryByRole('button',{name:'Delete group'})).toBeNull();expect(screen.queryByRole('button',{name:'Remove'})).toBeNull();
   fireEvent.click(screen.getByRole('button',{name:'Leave group'}));
   await waitFor(()=>expect(state.leaveGroup).toHaveBeenCalledWith('joined'));
   expect((await screen.findByRole('status')).textContent).not.toContain('You left');confirm.mockRestore();
 });

});


describe('shared group layout',()=>{
 it('keeps parent account groups separate from child groups and shows only real announcements',()=>{
   state.currentUser.role='parent';
   state.studyGroups[0].announcements=[{id:'a1',text:'Real announcement',authorName:'Teacher',at:'invalid'}];
   state.studyGroups.push(group('child','Child private group','child',true));
   render(<StudentStudyGroups embedded/>);
   expect(screen.getByText(/not your child’s account/)).toBeTruthy();
   expect(screen.getByText(/group memberships and activity aren’t available/)).toBeTruthy();
   expect(screen.queryByText('Child private group')).toBeNull();
   fireEvent.click(screen.getByRole('button',{name:'View activity for My Physics'}));
   const dialog=screen.getByRole('dialog',{name:'Activity for My Physics'});
   expect(within(dialog).getByText('Real announcement')).toBeTruthy();
   expect(within(dialog).getByText(/Date unavailable/)).toBeTruthy();
   fireEvent.keyDown(document,{key:'Escape'});expect(screen.queryByRole('dialog')).toBeNull();
   fireEvent.click(screen.getByRole('button',{name:/Manage groups, announcements/}));
   expect(screen.getByText('Existing group management')).toBeTruthy();
 });
 it('closes activity if membership is lost and does not reopen it later',()=>{
   state.currentUser.role='parent';const {rerender}=render(<StudentStudyGroups embedded/>);
   fireEvent.click(screen.getByRole('button',{name:'View activity for My Physics'}));
   const old=state.studyGroups;state.studyGroups=[];rerender(<StudentStudyGroups embedded/>);
   expect(screen.queryByRole('dialog')).toBeNull();state.studyGroups=old;rerender(<StudentStudyGroups embedded/>);
   expect(screen.queryByRole('dialog')).toBeNull();
 });
 it('offers teacher group management without an extra student sidebar',()=>{
   state.currentUser.role='teacher';const {container}=render(<StudentStudyGroups embedded/>);
   expect(container.querySelector('.th-sidebar')).toBeNull();expect(screen.getByRole('button',{name:'Create Group'})).toBeTruthy();
   fireEvent.click(screen.getByRole('button',{name:'Manage My Physics'}));expect(screen.getByText(/Invite code/)).toBeTruthy();
 });
});
