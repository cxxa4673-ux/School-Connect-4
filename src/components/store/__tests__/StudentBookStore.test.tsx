/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ResourceItem } from '../../../types';
const state = vi.hoisted(() => ({ currentUser: { id:'stu-1', name:'Student', role:'student', purchasedItems:[] as string[] }, marketplaceItems: [] as ResourceItem[], setCurrentView:vi.fn(), updateUserProfile:vi.fn(), updateMarketplaceItem:vi.fn(), setIsProfileModalOpen:vi.fn() }));
vi.mock('../../../context/AppContext', () => ({ useApp: () => state }));
import { StudentBookStore } from '../StudentBookStore';
const book = (id:string, title:string, tag:string, featured:boolean): ResourceItem => ({id,title,tag,featured,price:'Free',downloads:0,rating:0,authorName:'Teacher',createdAt:'2026-01-01',contentType:'Book',storeVisible:true,approvalStatus:'approved',topics:['electrostatics']});
beforeEach(() => { state.currentUser.role = 'student'; state.currentUser.purchasedItems = []; localStorage.clear(); state.marketplaceItems = [book('1','Physics Guide','JEE Main',true),book('2','Class 10 Maths','School',false)]; vi.clearAllMocks(); });
afterEach(cleanup);
describe('student bookstore design', () => {
  it('displays featured catalogue items, and keeps wallet/cart honest', () => {
    render(<StudentBookStore />);
    expect(screen.getByRole('heading',{name:'Featured Books'})).toBeTruthy();
    expect(screen.getByRole('button',{name:/Physics Guide.*View details/})).toBeTruthy();
    // The header carries no cart: books are bought directly from their cards.
    expect(screen.queryByRole('button',{name:'My Cart'})).toBeNull();
    expect(screen.getByText('Unavailable')).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Open profile'}));
    expect(state.setIsProfileModalOpen).toHaveBeenCalledWith(true);
    fireEvent.click(screen.getByRole('button',{name:'Collapse sidebar'}));
    expect(document.querySelector('.bs-shell')?.classList.contains('collapsed')).toBe(true);
    fireEvent.click(screen.getByRole('button',{name:'Open navigation'}));
    expect(document.querySelector('.bs-shell')?.classList.contains('collapsed')).toBe(false);
    fireEvent.click(screen.getByRole('button',{name:'Entrance Exams'}));
    expect(screen.queryByText('Class 10 Maths')).toBeNull();
    fireEvent.change(screen.getByRole('textbox',{name:'Book Store me dhoondo'}),{target:{value:'electrostatics'}});
    expect(screen.getAllByText('Physics Guide').length).toBeGreaterThan(0);
  });
  it('opens the existing detail flow from a featured book', () => {
    render(<StudentBookStore />);
    fireEvent.click(screen.getByRole('button',{name:/Physics Guide.*View details/}));
    expect(within(screen.getByRole('dialog',{name:'Physics Guide'})).getByRole('heading', {name:'Physics Guide'})).toBeTruthy();
  });
  it('shows actual listing details, handles keyboard focus and does not invent sample content', () => {
    state.marketplaceItems = [{...book('1','Physics Guide','JEE Main',true), price:'₹250', subject:'Physics', description:'A real listing description', totalRatings:3, rating:4.5}];
    render(<StudentBookStore />);
    const trigger = screen.getByRole('button',{name:/Physics Guide.*View details/});
    trigger.focus();
    fireEvent.click(trigger);
    const dialog = screen.getByRole('dialog',{name:'Physics Guide'});
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(document.activeElement).toBe(dialog);
    expect(within(dialog).getByText('₹250')).toBeTruthy();
    expect(within(dialog).getByText('A real listing description')).toBeTruthy();
    expect(within(dialog).getByText('4.5')).toBeTruthy();
    expect(within(dialog).getByText('No written reviews available yet.')).toBeTruthy();
    expect(within(dialog).getByText(/Sample preview is not available/)).toBeTruthy();
    expect(within(dialog).getByRole('button',{name:'Kharido ₹250'})).toBeTruthy();
    fireEvent.keyDown(document, {key:'Escape'});
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });
  it('claims a free resource through the real order flow from its dialog', async () => {
    render(<StudentBookStore />);
    fireEvent.click(screen.getByRole('button',{name:/Physics Guide.*View details/}));
    const dialog = screen.getByRole('dialog',{name:'Physics Guide'});
    fireEvent.click(within(dialog).getByRole('button',{name:'Free me lo'}));
    await waitFor(() => expect(within(dialog).getByRole('button',{name:/Meri Study me padho/})).toBeTruthy());
    expect(within(dialog).getByRole('status').textContent).toContain('Meri Study');
    expect(JSON.parse(localStorage.getItem('sc_store_orders_v1_stu-1') || '[]')[0].status).toBe('paid');
  });
  it('keeps a paid purchase pending rather than granting access immediately', async () => {
    state.marketplaceItems = [{...book('1','Physics Guide','JEE Main',true), price:'₹250'}];
    render(<StudentBookStore />);
    fireEvent.click(screen.getByRole('button',{name:/Physics Guide.*View details/}));
    const dialog = screen.getByRole('dialog',{name:'Physics Guide'});
    fireEvent.click(within(dialog).getByRole('button',{name:'Kharido ₹250'}));
    await waitFor(() => expect(within(dialog).getByText(/Payment pending/)).toBeTruthy());
    expect(within(dialog).queryByRole('button',{name:/Meri Study me padho/})).toBeNull();
    expect(JSON.parse(localStorage.getItem('sc_store_orders_v1_stu-1') || '[]')[0].status).toBe('pending');
  });
  it('shows unavailable prices honestly and does not offer an order', () => {
    state.marketplaceItems = [{...book('1','Physics Guide','JEE Main',true), price:'Contact seller'}];
    render(<StudentBookStore />);
    fireEvent.click(screen.getByRole('button',{name:/Physics Guide.*View details/}));
    const dialog = screen.getByRole('dialog',{name:'Physics Guide'});
    expect(within(dialog).getByRole('button',{name:'Price unavailable'}).hasAttribute('disabled')).toBe(true);
    expect(within(dialog).queryByRole('button',{name:/Free me lo/})).toBeNull();
  });
  it('shows real free listings and opens their existing detail flow without inventing PDF downloads', () => {
    state.marketplaceItems.push({...book('3','Paid Book','School',false), price:'250'}, {...book('4','Unknown Price','School',false), price:'Contact seller'});
    render(<StudentBookStore />);
    expect(screen.getByRole('heading',{name:'Free Resources'})).toBeTruthy();
    expect(screen.getByRole('button',{name:'View free resource: Class 10 Maths'})).toBeTruthy();
    expect(screen.queryByRole('button',{name:'View free resource: Paid Book'})).toBeNull();
    expect(screen.queryByRole('button',{name:'View free resource: Unknown Price'})).toBeNull();
    fireEvent.click(screen.getByRole('button',{name:'View free resource: Class 10 Maths'}));
    expect(screen.getByRole('dialog',{name:'Class 10 Maths'})).toBeTruthy();
    expect(screen.getByRole('button',{name:/Sell My Books/}).hasAttribute('disabled')).toBe(true);
  });
  it('paginates featured books and expands both sections', () => {
    state.marketplaceItems = Array.from({length:7}, (_,i) => book(String(i), `Featured ${i}`, 'School', true));
    render(<StudentBookStore />);
    expect(screen.queryByRole('button',{name:/Featured 6.*View details/})).toBeNull();
    fireEvent.click(screen.getByRole('button',{name:'Next featured books'}));
    expect(screen.getByRole('button',{name:/Featured 6.*View details/})).toBeTruthy();
    fireEvent.click(within(screen.getByRole('heading',{name:'Featured Books'}).parentElement!).getByRole('button',{name:'View All'}));
    expect(screen.getByRole('button',{name:/Featured 0.*View details/})).toBeTruthy();
    fireEvent.click(within(screen.getByRole('heading',{name:'Free Resources'}).parentElement!).getByRole('button',{name:'View All'}));
    expect(screen.getByRole('button',{name:'View free resource: Featured 6'})).toBeTruthy();
  });

  it.each(['teacher', 'institution_admin'])('embeds the student catalog for %s without dead study links', (role) => {
    state.currentUser.role = role;
    state.currentUser.purchasedItems = ['1'];
    render(<StudentBookStore embedded />);
    expect(document.querySelector(`.bs-role-${role}`)).toBeTruthy();
    expect(screen.queryByRole('button', {name:'Open navigation'})).toBeNull();
    expect(screen.queryByRole('button', {name:'Open profile'})).toBeNull();
    expect(screen.getByRole('heading', {name:'Featured Books'})).toBeTruthy();
    expect(screen.getByRole('button', {name:/Nayi book/})).toBeTruthy();
    expect(screen.queryByRole('button', {name:'My Study ↗'})).toBeNull();
    fireEvent.click(screen.getByRole('button', {name:'Open seller panel'}));
    expect(state.setCurrentView).toHaveBeenCalledWith('seller-panel');
    fireEvent.click(screen.getByRole('button', {name:/Physics Guide.*View details/}));
    const dialog = screen.getByRole('dialog', {name:'Physics Guide'});
    expect(within(dialog).getByRole('button', {name:/File kholo/})).toBeTruthy();
    expect(within(dialog).queryByRole('button', {name:/Meri Study me padho/})).toBeNull();
  });

});
