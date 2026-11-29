/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StudentNavigationFrame } from '../StudentNavigationFrame';

const state = vi.hoisted(() => ({isSidebarOpen: false, toggleSidebar: vi.fn()}));
vi.mock('../../../context/AppContext', () => ({useApp: () => state}));
vi.mock('../Sidebar', () => ({Sidebar: () => <aside id="core-navigation-sidebar">Original navigation</aside>}));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('StudentNavigationFrame', () => {
  it('keeps the original sidebar and forwards page menu buttons to it', () => {
    const localOpen = vi.fn();
    render(<StudentNavigationFrame><main><button aria-label="Open navigation" onClick={localOpen}><span>Menu icon</span></button><button onClick={localOpen}>Content action</button></main></StudentNavigationFrame>);
    expect(screen.getByText('Original navigation')).toBeTruthy();
    fireEvent.click(screen.getByText('Menu icon'));
    expect(state.toggleSidebar).toHaveBeenCalledTimes(1);
    expect(localOpen).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Content action'));
    expect(localOpen).toHaveBeenCalledTimes(1);
  });
});
