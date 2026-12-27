/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../services/freeaiStudyService', () => ({
  runStudyTool: vi.fn(async () => ({ ok: false, message: 'not used in this test' })),
}));
vi.mock('../../../services/freeaiService', () => ({
  freeaiTts: vi.fn(async () => new Blob(['audio'])),
}));
vi.mock('../../../context/StudyContext', () => ({
  useStudy: () => ({ addFlashcard: vi.fn(() => ({ id: 'card-1' })) }),
}));

const quickPrompt = vi.hoisted(() => vi.fn());
vi.mock('../../../context/AppContext', () => ({
  useApp: () => ({
    currentUser: { id: 'teacher-1', name: 'Role Check', role: 'teacher', standardClass: 'Class 11', targetExam: 'JEE Main' },
    syllabus: [{ subject: 'Physics', standardClass: 'Class 11' }],
    testAttempts: [],
    questions: [{ subject: 'Mathematics' }],
    aiMessages: [
      { id: 'm1', sender: 'ai', text: 'Hello, ask me a doubt.' },
      { id: 'm2', sender: 'user', text: 'Explain Newton laws' },
    ],
    isAILoading: false,
    triggerAIQuickPrompt: quickPrompt,
    setIsAIAssistantOpen: vi.fn(),
  }),
}));

import { AITools } from '../AITools';
import { AITools as AIToolsDesk } from '../AIToolsDesk';

beforeEach(() => {
  quickPrompt.mockReset();
  (window as any).HTMLMediaElement.prototype.play = vi.fn(() => Promise.resolve());
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ providers: [] }) }) as unknown as Response));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('AI Tools segmented control on desktop', () => {
  it.each([
    ['AITools (app shell)', AITools],
    ['AIToolsDesk (desk shell)', AIToolsDesk],
  ])('%s: desk opens on study tools, chat is one click away on the same thread', (_label, Page) => {
    const { container } = render(<Page />);
    expect(screen.getByRole('button', { name: 'Connect AI Chat' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Study Tools/ })).toBeTruthy();
    expect(screen.queryByTestId('desk-inline-ai-chat')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Connect AI Chat' }));
    expect(screen.getByTestId('desk-inline-ai-chat')).toBeTruthy();
    // Regression: gb-portal-scoped template classes (.card-desk etc.) are
    // unstyled outside the teacher desk — the chat must style itself.
    const chat = screen.getByTestId('desk-inline-ai-chat');
    expect(chat.querySelector('.card-desk, .inset-panel, .form-control')).toBeNull();
    expect(container.querySelector('[data-testid="desk-inline-ai-chat"] section')).toBeTruthy();
    expect(screen.getByText('Explain Newton laws')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Ask Connect AI'), { target: { value: 'What is momentum?' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(quickPrompt).toHaveBeenCalledWith('What is momentum?', { fresh: false, stay: true });
  });
});
