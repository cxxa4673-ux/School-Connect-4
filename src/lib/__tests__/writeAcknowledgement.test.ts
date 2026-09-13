import { beforeEach, describe, expect, it, vi } from 'vitest';
const mock=vi.hoisted(()=>({mode:'supabase',upsert:vi.fn(),available:true,session:true}));
vi.mock('../config',()=>({getStorageMode:()=>mock.mode}));
// `profiles` is written UPDATE-then-INSERT, never ON CONFLICT: migration 018
// revoked its table-level SELECT and Postgres requires SELECT on the relation
// for `INSERT … ON CONFLICT DO UPDATE`. All three verbs are the same "backend
// write" as far as these acknowledgement cases are concerned.
vi.mock('../supabase',()=>({getSupabase:()=>mock.available ? {from:()=>({upsert:(...a:unknown[])=>mock.upsert(...a),update:(...a:unknown[])=>({eq:()=>mock.upsert(...a)}),insert:(...a:unknown[])=>mock.upsert(...a)}),auth:{getSession:async()=>({data:{session:mock.session?{}:null}})}}:null}));
import { upsertCollection } from '../../services/dataService';
import { beginWrite, getWriteStatus, subscribeWriteStatus } from '../writeStatus';
beforeEach(()=>{mock.mode='supabase';mock.available=true;mock.session=true;mock.upsert.mockReset();});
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
 it('skips the backend write entirely when there is no authenticated session',async()=>{
  mock.session=false;
  await upsertCollection('currentUser',[{id:'ack-signedout'}]);
  expect(mock.upsert).not.toHaveBeenCalled();
 });
 it('never fires a write (or RLS rejection) for the demo seed collections while signed out',async()=>{
  mock.session=false;
  await upsertCollection('institution',[{id:'ack-inst'}]);
  await upsertCollection('exams',[{id:'JEE Main',label:'JEE Main'}]);
  await upsertCollection('classes',[{id:'Class 12',label:'Class 12'}]);
  expect(mock.upsert).not.toHaveBeenCalled();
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
