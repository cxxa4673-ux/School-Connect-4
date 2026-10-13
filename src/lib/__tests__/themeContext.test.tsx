/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ThemeProvider, useTheme } from '../../context/ThemeContext';

const ThemeProbe: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  return <button onClick={toggleTheme}>Current theme: {theme}</button>;
};

beforeEach(() => {
  localStorage.clear();
  document.documentElement.classList.remove('dark', 'light', 'theme-ready');
  document.documentElement.style.removeProperty('color-scheme');
});

afterEach(() => {
  cleanup();
  document.documentElement.classList.remove('dark', 'light', 'theme-ready');
  document.documentElement.style.removeProperty('color-scheme');
});

describe('ThemeProvider root theme ownership', () => {
  it('keeps exactly one theme class as the user switches modes', async () => {
    // Simulate a stale class left behind by the old preference manager.
    document.documentElement.classList.add('dark', 'light');
    render(<ThemeProvider><ThemeProbe /></ThemeProvider>);

    await waitFor(() => {
      expect(document.documentElement.classList.contains('dark')).toBe(true);
      expect(document.documentElement.classList.contains('light')).toBe(false);
    });

    fireEvent.click(screen.getByRole('button', { name: 'Current theme: dark' }));
    await waitFor(() => {
      expect(document.documentElement.classList.contains('light')).toBe(true);
      expect(document.documentElement.classList.contains('dark')).toBe(false);
      expect(document.documentElement.style.colorScheme).toBe('light');
    });
    expect(localStorage.getItem('sc_theme_v2')).toBe('light');

    fireEvent.click(screen.getByRole('button', { name: 'Current theme: light' }));
    await waitFor(() => {
      expect(document.documentElement.classList.contains('dark')).toBe(true);
      expect(document.documentElement.classList.contains('light')).toBe(false);
      expect(document.documentElement.style.colorScheme).toBe('dark');
    });
    expect(localStorage.getItem('sc_theme_v2')).toBe('dark');
  });

  it('updates theme-color and color-scheme meta tags when theme changes', async () => {
    document.head.innerHTML =
      '<meta name="theme-color" content="#020617" /><meta name="color-scheme" content="dark light" />';
    render(<ThemeProvider><ThemeProbe /></ThemeProvider>);

    fireEvent.click(screen.getByRole('button', { name: 'Current theme: dark' }));
    await waitFor(() => {
      expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe('#f8fafc');
      expect(document.querySelector('meta[name="color-scheme"]')?.getAttribute('content')).toBe('light');
    });

    fireEvent.click(screen.getByRole('button', { name: 'Current theme: light' }));
    await waitFor(() => {
      expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe('#020617');
      expect(document.querySelector('meta[name="color-scheme"]')?.getAttribute('content')).toBe('dark');
    });
  });
});
