/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { StudentLegalPage } from '../StudentLegalPage';
const nav=vi.hoisted(()=>vi.fn());
vi.mock('../../../context/AppContext',()=>({useApp:()=>({setCurrentView:nav}),useOptionalApp:()=>undefined}));
vi.mock('../../layout/LegalPages',()=>({LegalPage:({kind}:{kind:string})=><div>Legal document: {kind}</div>}));
afterEach(()=>{cleanup();nav.mockClear()});
describe('Student legal design',()=>{it('shows the real document slot and navigates between all four policies',()=>{render(<StudentLegalPage kind="privacy"/>);expect(screen.getByText('Legal document: privacy')).toBeTruthy();expect(screen.getByRole('button',{name:'Privacy policy'}).getAttribute('aria-current')).toBe('page');fireEvent.click(screen.getByRole('button',{name:'Contact support'}));expect(nav).toHaveBeenCalledWith('contact');});});
