/** @vitest-environment jsdom */
import React from 'react';
import {cleanup,render,screen,waitFor} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
const mocks=vi.hoisted(()=>({fetchOrders:vi.fn(),fetchMyEntitlements:vi.fn()}));
vi.mock('../../../lib/config',()=>({getStorageMode:()=> 'supabase'}));
vi.mock('../../../services/storeService',async importOriginal=>({...await importOriginal<typeof import('../../../services/storeService')>(),loadOrders:()=>[],fetchOrders:mocks.fetchOrders}));
vi.mock('../../../services/entitlementService',()=>({fetchMyEntitlements:mocks.fetchMyEntitlements}));
vi.mock('../../../data/studyRepository',()=>({STUDY_REPOSITORY_ITEMS:[]}));
import {useOwnedReferenceBooks} from '../useOwnedReferenceBooks';
function Shelf(){const {books,loading}=useOwnedReferenceBooks({id:'me',role:'student',purchasedItems:['revoked']} as any,[{id:'remote',title:'Remote',contentType:'Book'},{id:'revoked',title:'Revoked',contentType:'Book'},{id:'other',title:'Other',contentType:'Book'}] as any);return <div>{loading?'loading':books.map(x=>x.title).join(',')}</div>}
afterEach(cleanup);
it('uses the buyer’s active cloud entitlements and excludes revoked and other-user rights',async()=>{
 mocks.fetchOrders.mockResolvedValue([]);mocks.fetchMyEntitlements.mockResolvedValue([{itemId:'remote',userId:'me',versionPinned:1,itemTitle:'Remote',sellerName:''},{itemId:'revoked',userId:'me',versionPinned:1,revokedAt:'2026-01-01',itemTitle:'Revoked',sellerName:''},{itemId:'other',userId:'someone-else',versionPinned:1,itemTitle:'Other',sellerName:''}]);
 render(<Shelf/>);await waitFor(()=>expect(screen.getByText('Remote')).toBeTruthy());expect(screen.queryByText(/Revoked|Other/)).toBeNull();
});
