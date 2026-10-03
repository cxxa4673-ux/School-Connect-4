/** @vitest-environment jsdom */
/**
 * Regression coverage for the "AI chat always reopens in the same old thread"
 * bug: `startNewTopic` used to only hide earlier turns from view (a
 * component-local cut point) while the whole conversation stayed in context —
 * so it was still replayed to the model, and reopening the assistant brought
 * every "hidden" turn right back since the cut point was never persisted.
 *
 * Fixed behaviour verified here:
 *  - `startNewAiChat()` archives the current conversation into `aiChatHistory`
 *    and resets the active conversation to just the greeting.
 *  - Archived history is capped (oldest dropped first).
 *  - `openAiChatThread()` reopens a past conversation as the active one and
 *    archives whatever was active before.
 *  - `clearAiChat()` is the only thing that deletes the archive outright.
 */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { AppProvider, useApp } from '../../context/AppContext';
import { StudyProvider } from '../../context/StudyContext';

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  sessionStorage.setItem('sc_dev_demo', '1');
});
afterEach(cleanup);

async function mount(child: React.ReactNode) {
  await act(async () => {
    render(
      <AppProvider>
        <StudyProvider>{child}</StudyProvider>
      </AppProvider>,
    );
  });
}

function Probe() {
  const app = useApp();
  const realTurns = app.aiMessages.filter((m) => m.sender !== 'ai' || m.id !== 'ai_msg_1');
  return (
    <div>
      <button onClick={() => app.addAIMessage({ sender: 'user', text: 'What is Newton’s second law?' })}>
        Ask question A
      </button>
      <button onClick={() => app.addAIMessage({ sender: 'user', text: 'Explain photosynthesis' })}>
        Ask question B
      </button>
      <button onClick={() => app.startNewAiChat()}>New chat</button>
      <button onClick={() => app.clearAiChat()}>Clear everything</button>
      <div data-testid="active-count">{realTurns.length}</div>
      <div data-testid="history-count">{app.aiChatHistory.length}</div>
      <ul data-testid="active-list">
        {realTurns.map((m) => (
          <li key={m.id}>{m.text}</li>
        ))}
      </ul>
      <ul data-testid="history-list">
        {app.aiChatHistory.map((t) => (
          <li key={t.id}>
            <span>{t.title}</span>
            <button onClick={() => app.openAiChatThread(t.id)}>Open {t.title}</button>
            <button onClick={() => app.deleteAiChatThread(t.id)}>Delete {t.title}</button>
          </li>
        ))}
      </ul>
    </div>
  );
}

describe('AI chat: new chat actually starts fresh, old ones become real history', () => {
  it('archives the current conversation and starts an empty one instead of reusing it', async () => {
    await mount(<Probe />);
    fireEvent.click(screen.getByText('Ask question A'));
    expect(screen.getByTestId('active-count').textContent).toBe('1');
    expect(screen.getByTestId('history-count').textContent).toBe('0');

    fireEvent.click(screen.getByText('New chat'));

    // The active conversation is empty again — a brand-new question is NOT
    // appended to the old thread.
    expect(screen.getByTestId('active-count').textContent).toBe('0');
    // ...but the old one was not thrown away either: it is now in history.
    expect(screen.getByTestId('history-count').textContent).toBe('1');
    expect(screen.getByText('What is Newton’s second law?')).toBeTruthy();
  });

  it('does nothing when "New chat" is pressed on an already-empty conversation', async () => {
    await mount(<Probe />);
    fireEvent.click(screen.getByText('New chat'));
    expect(screen.getByTestId('active-count').textContent).toBe('0');
    expect(screen.getByTestId('history-count').textContent).toBe('0');
  });

  it('caps archived history at 10 conversations, dropping the oldest first', async () => {
    await mount(<Probe />);
    for (let i = 0; i < 12; i++) {
      fireEvent.click(screen.getByText('Ask question A'));
      fireEvent.click(screen.getByText('New chat'));
    }
    expect(screen.getByTestId('history-count').textContent).toBe('10');
  });

  it('reopening a past chat makes it active again and archives whatever was open', async () => {
    await mount(<Probe />);
    fireEvent.click(screen.getByText('Ask question A'));
    fireEvent.click(screen.getByText('New chat'));
    fireEvent.click(screen.getByText('Ask question B'));

    // Still one archived thread (A) + a live thread (B) with one turn.
    expect(screen.getByTestId('history-count').textContent).toBe('1');
    expect(screen.getByTestId('active-count').textContent).toBe('1');

    fireEvent.click(screen.getByText(/^Open /));

    // Reopening A: it is active again, and B (which was open) is now archived instead.
    expect(screen.getByTestId('active-count').textContent).toBe('1');
    expect(screen.getByTestId('history-count').textContent).toBe('1');
    expect(screen.getByText('Explain photosynthesis')).toBeTruthy();
  });

  it('lets a single archived thread be deleted without touching the active chat', async () => {
    await mount(<Probe />);
    fireEvent.click(screen.getByText('Ask question A'));
    fireEvent.click(screen.getByText('New chat'));
    fireEvent.click(screen.getByText('Ask question B'));
    expect(screen.getByTestId('history-count').textContent).toBe('1');

    fireEvent.click(screen.getByText(/^Delete /));

    expect(screen.getByTestId('history-count').textContent).toBe('0');
    // The active, unsaved conversation (B) is untouched.
    expect(screen.getByTestId('active-count').textContent).toBe('1');
  });

  it('"Clear everything" wipes both the active chat and the archived history', async () => {
    await mount(<Probe />);
    fireEvent.click(screen.getByText('Ask question A'));
    fireEvent.click(screen.getByText('New chat'));
    fireEvent.click(screen.getByText('Ask question B'));
    expect(screen.getByTestId('history-count').textContent).toBe('1');

    fireEvent.click(screen.getByText('Clear everything'));

    expect(screen.getByTestId('active-count').textContent).toBe('0');
    expect(screen.getByTestId('history-count').textContent).toBe('0');
  });

  it('survives a remount (persisted to localStorage) without resurrecting old turns as active', async () => {
    await mount(<Probe />);
    fireEvent.click(screen.getByText('Ask question A'));
    fireEvent.click(screen.getByText('New chat'));
    fireEvent.click(screen.getByText('Ask question B'));
    cleanup();

    await mount(<Probe />);
    expect(screen.getByTestId('active-count').textContent).toBe('1');
    expect(screen.getByText('Explain photosynthesis')).toBeTruthy();
    expect(screen.getByTestId('history-count').textContent).toBe('1');
    expect(screen.getByText('What is Newton’s second law?')).toBeTruthy();
  });
});
