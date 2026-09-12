/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
const state=vi.hoisted(()=>({messages:[] as any[],sendMessage:vi.fn()}));
vi.mock('../../context/AppContext',()=>({useApp:()=>({
 currentUser:{id:'me',name:'Reader',role:'student',accountType:'independent',schoolConnectId:'SC-STU-1001'},
 channels:[{id:'thread',title:'Study chat',type:'peer_student',lastMessage:'Hello',participantIds:['me','peer']}],
 activeChannelId:'thread',setActiveChannelId:vi.fn(),chatMessages:{thread:state.messages},questions:[],
 sendMessage:state.sendMessage,typingPeers:{},onlineUserIds:[],setPresenceChannel:vi.fn(),markChannelRead:vi.fn(),notifyTyping:vi.fn(),
})}));
// DoubtChatSystem renders the call buttons, which read the call context. In
// this test we only care about scroll position, so the call layer is stubbed
// with "no call, calling unavailable".
vi.mock('../../context/CallContext',()=>({useCalls:()=>({
 activeCall:null,incomingCall:null,callsAvailable:false,realtimeStatus:'local',
 startCall:vi.fn(),acceptIncoming:vi.fn(),declineIncoming:vi.fn(),endCall:vi.fn(),
 toggleMute:vi.fn(),toggleVideo:vi.fn(),error:null,clearError:vi.fn(),
})}));
import { DoubtChatSystem } from '../../components/chat/DoubtChatSystem';
const msg=(id:string,senderId='peer')=>({id,senderId,senderName:senderId,senderRole:'student',text:`Message ${id}`,timestamp:'10:00',sentAtIso:`2026-09-09T10:0${id}:00Z`});
beforeEach(()=>{state.messages=[msg('1','me'),msg('2')];vi.clearAllMocks();});
afterEach(cleanup);
function mount(){
 const view=render(<DoubtChatSystem/>);const feed=document.querySelector('.chat-feed-scroll') as HTMLDivElement;
 Object.defineProperties(feed,{scrollHeight:{configurable:true,value:1000},clientHeight:{configurable:true,value:300}});
 return {...view,feed};
}
describe('Chat reading position and receipt honesty',()=>{
 it('preserves a scrolled-up reading position and offers jump to latest',()=>{
  const {rerender,feed}=mount();feed.scrollTop=150;fireEvent.scroll(feed);
  state.messages=[...state.messages,msg('3')];rerender(<DoubtChatSystem/>);
  expect(feed.scrollTop).toBe(150);
  fireEvent.click(screen.getByRole('button',{name:'New messages — jump to latest'}));
  expect(feed.scrollTop).toBe(1000);expect(screen.queryByRole('button',{name:/jump to latest/})).toBeNull();
 });
 it('continues following the feed when already near the bottom',()=>{
  const {rerender,feed}=mount();feed.scrollTop=690;fireEvent.scroll(feed);
  state.messages=[...state.messages,msg('3')];rerender(<DoubtChatSystem/>);
  expect(feed.scrollTop).toBe(1000);expect(screen.queryByRole('button',{name:/jump to latest/})).toBeNull();
 });
 it('shows an own new message even while scrolled up',()=>{
  const {rerender,feed}=mount();feed.scrollTop=100;fireEvent.scroll(feed);
  state.messages=[...state.messages,msg('3','me')];rerender(<DoubtChatSystem/>);
  expect(feed.scrollTop).toBe(1000);
 });
 it('does not infer Seen from a later reply and preserves message submission',()=>{
  mount();expect(screen.queryByTitle('Seen by the other side')).toBeNull();
  // The tick only ever claims what is actually known: the message reached the
  // server. Read receipts do not exist, so nothing is shown as "Seen".
  expect(screen.getAllByTitle('Delivered to the server').length).toBeGreaterThan(0);
  fireEvent.change(screen.getByLabelText('Message'),{target:{value:'My doubt'}});
  fireEvent.submit(screen.getByLabelText('Message').closest('form')!);
  expect(state.sendMessage).toHaveBeenCalledWith('thread','My doubt',undefined,expect.any(Object));
 });
});
