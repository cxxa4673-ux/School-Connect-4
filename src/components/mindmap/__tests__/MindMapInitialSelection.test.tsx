/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
const app = vi.hoisted(() => ({ currentUser:{id:'me',role:'student',standardClass:'Class 12',targetExam:'JEE Main'}, currentExam:'JEE Main', marketplaceItems:[
  {id:'first',title:'First Chemistry map',contentType:'Concept Map',subject:'Chemistry',chapter:'Bonding',classLevel:'Class 12',authorName:'Teacher',url:'data:image/png;base64,AA=='},
  {id:'second',title:'Second Chemistry map',contentType:'Concept Map',subject:'Chemistry',chapter:'Bonding',classLevel:'Class 12',authorName:'Teacher',url:'data:image/png;base64,AA=='},
] }));
vi.mock('../../../context/AppContext',()=>({useApp:()=>app}));
vi.mock('../../../data/chapterKnowledge',()=>({useChapterKnowledge:()=>({items:[]})}));
vi.mock('../../../services/storeService',()=>({contentUrlFor:async (item:any)=>item.url}));
import { MindMapView } from '../MindMapView';
afterEach(cleanup);
describe('specific map handoff',()=>{
  it('opens the selected map and releases the focus when a picker changes',async()=>{
    render(<MindMapView initialMapId="second" embedded/>);
    expect((screen.getByLabelText('Subject') as HTMLSelectElement).value).toBe('Chemistry');
    expect((screen.getByLabelText('Chapter') as HTMLSelectElement).value).toBe('Bonding');
    expect(await screen.findByText('Second Chemistry map')).toBeTruthy();
    expect(screen.queryByText('First Chemistry map')).toBeNull();
    fireEvent.change(screen.getByLabelText('Subject'),{target:{value:'Physics'}});
    fireEvent.change(screen.getByLabelText('Subject'),{target:{value:'Chemistry'}});
    expect(await screen.findByText('First Chemistry map')).toBeTruthy();
    expect(screen.getByText('Second Chemistry map')).toBeTruthy();
  });
});
