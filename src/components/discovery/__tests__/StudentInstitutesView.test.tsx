/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { PublicInstitutionListing } from '../../../types';
const state = vi.hoisted(() => ({ currentUser: { id:'student', name:'Student', role:'student', avatar:'' }, setCurrentView: vi.fn(), viewAttemptResult: vi.fn(), fetch: vi.fn() }));
vi.mock('../../../context/AppContext', () => ({ useApp: () => state }));
vi.mock('../../../services/discoveryService', () => ({ fetchPublicInstitutions: state.fetch }));
vi.mock('../../../lib/demoInstitutes', () => ({ demoInstituteListings: () => null }));
vi.mock('../../../lib/seo', () => ({ useSEOMeta: () => {} }));
import { StudentInstitutesView } from '../StudentInstitutesView';
const makeListing = (id: string, name: string, type: string, city: string, verified: boolean): PublicInstitutionListing => ({ id, name, type, city, verified, logo:'', schoolConnectId:id, contactPhone:'', batches:[{id: 'b', name:'Maths', targetExam:'JEE Main'}] });
beforeEach(() => { vi.clearAllMocks(); state.currentUser.role='student'; window.history.replaceState({}, '', '/?view=institutes'); });
afterEach(cleanup);
describe('student institute directory', () => {
  it('filters real listings and opens the selected profile', async () => {
    state.fetch.mockResolvedValue({ok:true,data:{institutions:[makeListing('1','Acme School','School','Kolkata',false),makeListing('2','Bright Coaching','Coaching','Delhi',true)]}});
    render(<StudentInstitutesView />);
    expect(await screen.findByText('Acme School')).toBeTruthy();
    expect(screen.getByText('Self-listed')).toBeTruthy();
    expect(screen.getByText('Platform verified')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', {name:'Coaching'}));
    expect(screen.queryByText('Acme School')).toBeNull();
    expect(screen.getByText('Bright Coaching')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', {name:'Connect'}));
    expect(state.setCurrentView).toHaveBeenCalledWith('institute-profile');
    expect(new URLSearchParams(window.location.search).get('ins')).toBe('2');
  });
  it('reports backend errors rather than fabricating listings and supports retry', async () => {
    state.fetch.mockResolvedValueOnce({ok:false,message:'Service unavailable'}).mockResolvedValueOnce({ok:true,data:{institutions:[]}});
    render(<StudentInstitutesView />);
    expect(await screen.findByText('Service unavailable')).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Try again'}));
    await waitFor(() => expect(screen.getByText('No institutes listed yet')).toBeTruthy());
  });
});


describe('directory shared with other roles', () => {
  it.each(['parent', 'teacher', 'institution_admin'])('%s keeps the student structure, role shell and existing refresh action', async role => {
    state.currentUser.role = role;
    const listing = makeListing('1', 'Acme School', 'School', 'Kolkata', false);
    listing.contactPhone = '9876543210';
    listing.batches![0].fees = '4500';
    state.fetch.mockResolvedValue({ ok:true, data:{ institutions:[listing] } });
    const { container } = render(<StudentInstitutesView embedded />);
    expect(await screen.findByText('Acme School')).toBeTruthy();
    expect(screen.getByText(/₹4500.*98765/)).toBeTruthy();
    expect(container.querySelector('.th-sidebar')).toBeNull();
    expect(screen.queryByLabelText('Notifications')).toBeNull();
    fireEvent.click(screen.getByRole('button', {name:'Refresh institutes'}));
    await waitFor(() => expect(state.fetch).toHaveBeenCalledTimes(2));
    fireEvent.click(screen.getByRole('button', {name:/^Connect$/}));
    expect(state.setCurrentView).toHaveBeenCalledWith('institute-profile');
  });
});
