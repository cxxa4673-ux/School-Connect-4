/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
const state = vi.hoisted(() => ({
  currentUser: { id:'student', name:'Student', email:'a@example.com', role:'student', schoolConnectId:'SC-STU-1111', institutionId:'' },
  setCurrentView: vi.fn(), isAuthenticated:true,
  fetch:vi.fn(), join:vi.fn(), review:vi.fn(), demo:vi.fn(), demoReviews:vi.fn(), demoFaculty:vi.fn(),
}));
vi.mock('../../../context/AppContext', () => ({ useApp: () => state }));
vi.mock('../../../services/discoveryService', () => ({ fetchPublicInstitutionDetail:state.fetch, sendJoinRequest:state.join, postInstitutionReview:state.review }));
vi.mock('../../../lib/demoInstitutes', () => ({ demoInstituteListings:state.demo, demoInstituteReviews:state.demoReviews, demoInstituteFaculty:state.demoFaculty }));
vi.mock('../../../lib/seo', () => ({ useSEOMeta:() => {} }));
import { StudentInstituteProfile } from '../StudentInstituteProfile';
const institute = { id:'inst1', name:'Real Academy', schoolConnectId:'SC-INS-1234', city:'Kolkata', state:'West Bengal', type:'Coaching', logo:'', contactPhone:'9999999999', verified:false, about:'Actual description', facilities:['CBT lab'], batches:[{ id:'b1', name:'Physics Batch', targetExam:'JEE Main', standardClass:'Class 12', schedule:'Weekends', totalSeats:40, studentCount:32, fees:'4500' }] };
const reviews = [{ id:'r1', institutionId:'inst1', authorId:'stu', authorName:'Real Reader', authorRole:'student', rating:4, text:'Helpful teachers and classes.', createdAt:'2026-01-01T00:00:00Z' }];
beforeEach(() => { vi.clearAllMocks(); state.currentUser.role='student'; state.currentUser.institutionId=''; state.demo.mockReturnValue(null); state.demoFaculty.mockReturnValue(null); state.demoReviews.mockReturnValue(null); state.fetch.mockResolvedValue({ ok:true,data:{ institution:institute, reviews } }); state.join.mockResolvedValue({ok:true}); state.review.mockResolvedValue({ok:true}); window.history.replaceState({}, '', '/?view=institute-profile&ins=inst1'); });
afterEach(cleanup);
describe('student institute profile', () => {
  it.each(['teacher','institution_admin'])('embeds the profile for %s without student join controls', async role => {
    state.currentUser.role = role;
    render(<StudentInstituteProfile embedded />);
    expect(await screen.findByRole('heading', {name:'Real Academy'})).toBeTruthy();
    expect(document.querySelector(`.sip-role-${role}`)).toBeTruthy();
    expect(screen.queryByRole('button',{name:'Open navigation'})).toBeNull();
    expect(screen.queryByRole('button',{name:'Request to Join'})).toBeNull();
    expect(screen.getByText('Contact: 9999999999')).toBeTruthy();
    expect(screen.getByRole('link',{name:'WhatsApp enquiry'})).toBeTruthy();
  });

  it('displays published information, expandable batches and honest faculty empty state', async () => {
    render(<StudentInstituteProfile />);
    expect(await screen.findByRole('heading', {name:'Real Academy'})).toBeTruthy();
    expect(screen.getByText('Self-listed')).toBeTruthy();
    expect(screen.getByText(/8 seats left/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:/View Batch/}));
    expect(screen.getByText('₹4500')).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Faculty'}));
    expect(screen.getByText(/Faculty details have not been published/)).toBeTruthy();
    expect(screen.queryByText('Dr. Arvind Sharma')).toBeNull();
    fireEvent.click(screen.getByRole('button',{name:'Reviews (1)'}));
    expect(screen.getByText('Real Reader')).toBeTruthy();
    expect(screen.getByText('100%')).toBeTruthy();
    expect(screen.queryByRole('button',{name:'Write a Review'})).toBeNull();
  });
  it('sends join requests through the service and only shows sent after success', async () => {
    let resolve!: (value:any) => void;
    state.join.mockReturnValue(new Promise(r => { resolve = r; }));
    render(<StudentInstituteProfile />); await screen.findByText('Real Academy');
    fireEvent.click(screen.getByRole('button',{name:'Request to Join'}));
    const dialog = screen.getByRole('dialog',{name:'Request to Join'});
    fireEvent.change(within(dialog).getByLabelText(/Message/),{target:{value:'Interested in physics'}});
    fireEvent.click(within(dialog).getByRole('button',{name:'Send request'}));
    expect(state.join).toHaveBeenCalledWith('inst1','Interested in physics',expect.objectContaining({id:'student'}));
    expect(screen.queryByText('Request Sent')).toBeNull();
    resolve({ok:true});
    await waitFor(() => expect(screen.getByText('Request Sent')).toBeTruthy());
    expect(screen.queryByRole('dialog')).toBeNull();
  });
  it('reports join errors and allows retry and close', async () => {
    state.join.mockResolvedValueOnce({ok:false,message:'Not available'});
    render(<StudentInstituteProfile />); await screen.findByText('Real Academy');
    fireEvent.click(screen.getByRole('button',{name:'Request to Join'}));
    fireEvent.click(screen.getByRole('button',{name:'Send request'}));
    expect((await screen.findByRole('alert')).textContent).toBe('Not available');
    fireEvent.keyDown(document,{key:'Escape'});
    expect(screen.queryByRole('dialog')).toBeNull();
  });
  it('allows only an enrolled account to validate and submit a review', async () => {
    state.currentUser.institutionId='SC-INS-1234';
    render(<StudentInstituteProfile />); await screen.findByText('Real Academy');
    fireEvent.click(screen.getByRole('button',{name:'Reviews (1)'}));
    fireEvent.click(screen.getByRole('button',{name:'Write a Review'}));
    fireEvent.click(screen.getByRole('button',{name:'Submit review'}));
    expect(screen.getByRole('alert').textContent).toMatch(/at least 10 characters/);
    fireEvent.click(screen.getByRole('button',{name:'5 stars'}));
    fireEvent.change(screen.getByLabelText('Your experience'),{target:{value:'Excellent teaching and support'}});
    fireEvent.click(screen.getByRole('button',{name:'Submit review'}));
    await waitFor(() => expect(state.review).toHaveBeenCalledWith('inst1',5,'Excellent teaching and support',expect.objectContaining({id:'student'})));
    await waitFor(() => expect(screen.getByText('Review saved. Thank you!')).toBeTruthy());
  });
  it('offers labelled example faculty and functional subject filtering only for demo', async () => {
    state.demo.mockReturnValue([institute]); state.demoReviews.mockReturnValue([]);
    state.demoFaculty.mockReturnValue([{id:'d1',name:'Example Teacher',subject:'Physics',experience:'10 years'}, {id:'d2',name:'Example Chemist',subject:'Chemistry',experience:'8 years'}]);
    render(<StudentInstituteProfile />); await screen.findByText('Real Academy');
    expect(state.fetch).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button',{name:'Faculty'}));
    expect(screen.getByText(/Example faculty shown for this demo/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Physics'}));
    expect(screen.getByText('Example Teacher')).toBeTruthy();
    expect(screen.queryByText('Example Chemist')).toBeNull();
  });
  it('reports profile errors and retries; back clears the selected institute', async () => {
    state.fetch.mockResolvedValueOnce({ok:false,message:'Service unavailable'});
    render(<StudentInstituteProfile />);
    expect(await screen.findByText('Service unavailable')).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Try again'}));
    await screen.findByText('Real Academy');
    fireEvent.click(screen.getByRole('button',{name:'Back to Explore Institutes'}));
    expect(state.setCurrentView).toHaveBeenCalledWith('institutes');
    expect(new URLSearchParams(window.location.search).has('ins')).toBe(false);
  });
});
