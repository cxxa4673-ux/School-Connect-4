import { beforeEach, describe, expect, it, vi } from 'vitest';
const mock=vi.hoisted(()=>({mode:'supabase',upsert:vi.fn(),available:true}));
vi.mock('../config',()=>({getStorageMode:()=>mock.mode}));
vi.mock('../supabase',()=>({getSupabase:()=>mock.available ? {from:()=>({upsert:mock.upsert})}:null}));
import { upsertCollection } from '../../services/dataService';
import { beginWrite, getWriteStatus, subscribeWriteStatus } from '../writeStatus';
beforeEach(()=>{mock.mode='supabase';mock.available=true;mock.upsert.mockReset();});
describe('Existing profile write-through acknowledgements',()=>{
 it('marks syncing before completion, and synced only after success',async()=>{
  let resolve!:(result:any)=>void;mock.upsert.mockReturnValue(new Promise(r=>resolve=r));
  const write=upsertCollection('currentUser',[{id:'ack-success',name:'New name'}]);
  expect(getWriteStatus('currentUser:ack-success')).toBe('syncing');
  resolve({error:null});await write;expect(getWriteStatus('currentUser:ack-success')).toBe('synced');
 });
 it.each(['rejection','exception','missing client'])('reports %s without throwing or falsely confirming',async(kind)=>{
  if(kind==='missing client')mock.available=false;
  else if(kind==='exception')mock.upsert.mockRejectedValue(new Error('offline'));
  else mock.upsert.mockResolvedValue({error:{message:'write denied'}});
  await expect(upsertCollection('currentUser',[{id:`ack-${kind}`}])).resolves.toBeUndefined();
  expect(getWriteStatus(`currentUser:ack-${kind}`)).toBe('error');
 });
 it('keeps local mode local: no backend write or cloud success',async()=>{
  mock.mode='local';await upsertCollection('currentUser',[{id:'ack-local'}]);
  expect(mock.upsert).not.toHaveBeenCalled();expect(getWriteStatus('currentUser:ack-local')).toBe('unconfirmed');
 });
 it('ignores late acknowledgements for previous drafts and isolates user keys',()=>{
  const notify=vi.fn();const unsubscribe=subscribeWriteStatus(notify);
  const old=beginWrite('currentUser:versioned'),newer=beginWrite('currentUser:versioned');
  old('synced');expect(getWriteStatus('currentUser:versioned')).toBe('syncing');
  newer('error');expect(getWriteStatus('currentUser:versioned')).toBe('error');
  expect(getWriteStatus('currentUser:other-user')).toBe('unconfirmed');
  expect(notify).toHaveBeenCalledTimes(3);unsubscribe();
 });
});
