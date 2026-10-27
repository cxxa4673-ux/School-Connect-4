/** @vitest-environment jsdom */
/**
 * "Start new chat karne par bhi chat purane session me hi start ho rahi hai"
 * (2026-10-27, second report — after the context-level fix shipped).
 *
 * The context was already resetting correctly; the PANEL still looked like the
 * old session, for two reasons that only show up in the rendered hub:
 *
 *   1. Every "is there a conversation?" test was written against
 *      `visibleMessages`, which always contains the greeting. So the hub kept
 *      announcing **"Continue this chat"** on a brand-new, empty thread, and
 *      listed the greeting as if it were a message you had exchanged.
 *   2. `Start Chat`'s empty-thread branch (`visibleMessages.length === 0`) could
 *      never be true, so the button always took the "reopen + re-ask" path.
 *
 * This renders the real panel inside the real provider and drives the exact
 * buttons a student presses.
 */
import React from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProvider, useApp } from '../../../context/AppContext';
import { StudyProvider } from '../../../context/StudyContext';

type SentTurn = { text: string; sender: string };
const sendAIChatMessage = vi.fn(async (_turns: SentTurn[], ..._rest: unknown[]) => ({
  text: 'Here is your plan.',
  source: 'ai' as const,
}));

vi.mock('../../../services/aiService', () => ({
  sendAIChatMessage: (...args: unknown[]) =>
    (sendAIChatMessage as unknown as (...a: unknown[]) => Promise<unknown>)(...args),
  isQuotaExhaustionError: () => false,
}));

import { ConnectAIAssistant } from '../ConnectAIAssistant';

const OLD_QUESTION = 'OLD QUESTION about ray optics';
const OLD_ANSWER = 'OLD ANSWER about lenses';

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  sessionStorage.setItem('sc_dev_demo', '1');
  sendAIChatMessage.mockClear();
  if (typeof window.matchMedia !== 'function') {
    (window as any).matchMedia = (q: string) => ({
      matches: false,
      media: q,
      onchange: null,
      addListener() {},
      removeListener() {},
      addEventListener() {},
      removeEventListener() {},
      dispatchEvent() {
        return false;
      },
    });
  }
  (window as any).HTMLMediaElement.prototype.play = vi.fn(() => Promise.resolve());
  (window as any).HTMLMediaElement.prototype.pause = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function Harness() {
  const app = useApp();
  return (
    <div>
      <button onClick={() => app.addAIMessage({ sender: 'user', text: OLD_QUESTION })}>seed-q</button>
      <button onClick={() => app.addAIMessage({ sender: 'ai', text: OLD_ANSWER })}>seed-a</button>
      <button onClick={() => app.setIsAIAssistantOpen(true)}>open-panel</button>
      <div data-testid="active-count">{app.aiMessages.length}</div>
      <div data-testid="history-count">{app.aiChatHistory.length}</div>
      <ConnectAIAssistant />
    </div>
  );
}

async function mount() {
  await act(async () => {
    render(
      <AppProvider>
        <StudyProvider>
          <Harness />
        </StudyProvider>
      </AppProvider>,
    );
  });
  fireEvent.click(screen.getByText('open-panel'));
}

/** Back from the chat view to the hub (the header's "Hub" button). */
function backToHub() {
  const hub = screen.queryByTitle('Back to Hub');
  if (hub) fireEvent.click(hub);
}

describe('a new chat looks new', () => {
  it('does NOT announce "Continue this chat" on an empty thread', async () => {
    await mount();
    // A real old conversation, then "New chat" from the chat view header: it
    // archives the old thread (History = 1) and resets the active one.
    fireEvent.click(screen.getByText('seed-q'));
    fireEvent.click(screen.getByText('seed-a'));
    fireEvent.click(screen.getByLabelText('New chat'));
    expect(screen.getByTestId('active-count').textContent).toBe('1'); // greeting only
    expect(screen.getByTestId('history-count').textContent).toBe('1');

    // Back on the hub the (now greeting-only) thread must not be presented as a
    // conversation in progress, and no old turn may still be on screen. Before
    // the fix this card said "Continue this chat" — the greeting counted as a
    // message, so every fresh chat looked like the old session it replaced.
    backToHub();
    expect(screen.queryByText(/Continue this chat/i)).toBeNull();
    // The old question may still be listed as a History title (that is the point
    // of History), but its ANSWER must not be back in the active conversation.
    expect(screen.queryByText(OLD_ANSWER)).toBeNull();
  });

  it('Start Chat with an old conversation open starts a fresh one instead of appending', async () => {
    await mount();
    fireEvent.click(screen.getByText('seed-q'));
    fireEvent.click(screen.getByText('seed-a'));
    backToHub();

    // Straight from the hub, with the old turns still active.
    fireEvent.click(screen.getByRole('button', { name: /Start Chat/i }));

    await waitFor(() => expect(sendAIChatMessage).toHaveBeenCalled());
    const texts = sendAIChatMessage.mock.calls[0]![0];
    expect(texts.some((m) => m.text.includes(OLD_QUESTION))).toBe(false);
    expect(texts.some((m) => m.text.includes(OLD_ANSWER))).toBe(false);
    // The old thread was archived, not merged into the new one.
    expect(screen.getByTestId('history-count').textContent).toBe('1');
    // And the old turns are gone from the active conversation too.
    expect(screen.queryByText(OLD_QUESTION)).toBeNull();
    expect(screen.queryByText(OLD_ANSWER)).toBeNull();
  });

  it('Start Chat on an already-empty thread just asks there', async () => {
    await mount();
    fireEvent.click(screen.getByRole('button', { name: /Start Chat/i }));

    await waitFor(() => expect(sendAIChatMessage).toHaveBeenCalled());
    const texts = sendAIChatMessage.mock.calls[0]![0];
    // Only the greeting plus the opener — no previous conversation is replayed.
    expect(texts).toHaveLength(2);
    expect(texts[texts.length - 1].sender).toBe('user');
    expect(screen.getByTestId('history-count').textContent).toBe('0');
  });
});
