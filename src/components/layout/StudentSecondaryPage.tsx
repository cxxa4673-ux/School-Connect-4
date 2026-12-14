import { TemplateButton } from '../ui/TemplateButton';
import React from 'react';
import { Menu, Moon, Sparkles, Sun, UserRound } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useOptionalTheme } from '../../context/ThemeContext';
import { NO_ASSISTANT_VIEWS } from '../../lib/assistantVisibility';
import {
  canSelectExam,
  examSwitchOptions,
  isSchoolOnly,
} from '../../lib/trackRules';
import type { ExamType } from '../../types';
import type { AppView } from '../../context/AppContext';
import { StudentNavigationFrame } from './StudentNavigationFrame';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileIconButton } from '../mobile/MobileLayout';
import './StudentSecondaryPage.css';

const STUDENT_SECONDARY_TITLES: Partial<Record<AppView, string>> = {
  'test-series': 'Test Series',
  'test-result': 'Test Result',
  'doubt-chat': 'Chat',
  chat: 'Chat',
  'ai-tools': 'AI Tools',
  'mind-maps': 'Mind Maps',
  'seller-panel': 'Seller Panel',
  contact: 'Support',
  privacy: 'Privacy',
  tos: 'Terms',
  refund: 'Refunds',
};

/** A shared themed workspace for student views without a supplied template. */
export function StudentSecondaryPage({
  view,
  children,
}: {
  view: AppView;
  children: React.ReactNode;
}) {
  const isChat = view === 'doubt-chat' || view === 'chat';
  const theme = useOptionalTheme();
  const {
    setIsProfileModalOpen,
    isAIAssistantOpen,
    setIsAIAssistantOpen,
    currentUser,
    currentExam,
    availableExams,
    setCurrentExam,
    enrollExam,
  } = useApp();
  const isMobileViewport = useIsMobileViewport();
  const showExam =
    !isSchoolOnly(currentUser) && canSelectExam(currentUser.standardClass);
  const examOptions = examSwitchOptions(currentUser, availableExams);
  return (
    <StudentNavigationFrame>
      {isMobileViewport && (
        <div className={isChat ? 'md:hidden h-full flex flex-col overflow-hidden' : 'md:hidden h-full overflow-y-auto overscroll-y-contain pb-24 space-y-3'}>
          <div className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-slate-200 bg-white/95 px-3 py-2.5 backdrop-blur-md dark:border-slate-800 dark:bg-[#020617]/95">
            <div className="flex min-w-0 items-center gap-2">
              <MobileIconButton
                className="student-secondary-menu"
                aria-label="Open navigation"
                onClick={() => {}}
              >
                <Menu size={21} aria-hidden="true" />
              </MobileIconButton>
              <span className="truncate text-[15px] font-semibold">
                {STUDENT_SECONDARY_TITLES[view] || 'Workspace'}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              {showExam && (
                <select
                  className="rounded-lg border border-slate-200 bg-slate-100 px-1.5 py-1 sc-text-10 font-medium dark:border-slate-800 dark:bg-[#0b1120]"
                  aria-label="Current exam"
                  value={currentExam}
                  onChange={(event) => {
                    const exam = event.target.value as ExamType;
                    if (examOptions.more.includes(exam)) enrollExam(exam);
                    else setCurrentExam(exam);
                  }}
                >
                  {[...new Set([currentExam, ...examOptions.enrolled, ...examOptions.more])].map((exam) => (
                    <option key={exam} value={exam}>{exam}</option>
                  ))}
                </select>
              )}
              {!NO_ASSISTANT_VIEWS.has(view) && (
                <MobileIconButton
                  className="student-secondary-action"
                  aria-label="Connect AI tutor"
                  aria-pressed={isAIAssistantOpen}
                  onClick={() => setIsAIAssistantOpen(!isAIAssistantOpen)}
                >
                  <Sparkles size={18} aria-hidden="true" />
                </MobileIconButton>
              )}
              {theme && (
                <MobileIconButton
                  className="student-secondary-action"
                  aria-label={`Switch to ${theme.theme === 'dark' ? 'light' : 'dark'} theme`}
                  onClick={theme.toggleTheme}
                >
                  {theme.theme === 'dark' ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
                </MobileIconButton>
              )}
              <MobileIconButton
                className="student-secondary-action"
                aria-label="Open profile"
                onClick={() => setIsProfileModalOpen(true)}
              >
                <UserRound size={18} aria-hidden="true" />
              </MobileIconButton>
            </div>
          </div>
          <div className={isChat ? 'student-secondary-content flex-1 min-h-0 overflow-hidden' : 'student-secondary-content'}>{children}</div>
        </div>
      )}
      <main
        className={`student-secondary student-secondary--${view} ${isChat ? 'student-secondary--chat' : ''}`}
      >
        <div className="hidden md:block">
        <div className="student-secondary-menu-row sc-mob-stu-sec-topbar">
          <div className="sc-mob-stu-sec-brand">
            {/* StudentNavigationFrame forwards this to the one shared sidebar. */}
            <TemplateButton
              type="button"
              className="student-secondary-menu"
              aria-label="Open navigation"
              onClick={() => {}}
            >
              <Menu size={21} aria-hidden="true" />
            </TemplateButton>
            <span className="sc-mob-only sc-mob-stu-sec-title">
              {STUDENT_SECONDARY_TITLES[view] || 'Workspace'}
            </span>
          </div>
          <div className="student-secondary-actions">
            {showExam && (
              <select
                className="student-secondary-exam"
                aria-label="Current exam"
                value={currentExam}
                onChange={(event) => {
                  const exam = event.target.value as ExamType;
                  if (examOptions.more.includes(exam)) enrollExam(exam);
                  else setCurrentExam(exam);
                }}
              >
                <optgroup label="Your exams">
                  {[...new Set([currentExam, ...examOptions.enrolled])].map(
                    (exam) => (
                      <option key={exam} value={exam}>
                        {exam}
                      </option>
                    ),
                  )}
                </optgroup>
                {examOptions.more.length > 0 && (
                  <optgroup label="Add another exam">
                    {examOptions.more.map((exam) => (
                      <option key={exam} value={exam}>
                        {exam}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            )}
            {!NO_ASSISTANT_VIEWS.has(view) && (
              <TemplateButton
                type="button"
                className="student-secondary-action"
                aria-label="Connect AI tutor"
                aria-pressed={isAIAssistantOpen}
                onClick={() => setIsAIAssistantOpen(!isAIAssistantOpen)}
              >
                <Sparkles size={18} aria-hidden="true" />
              </TemplateButton>
            )}
            {theme && (
              <TemplateButton
                type="button"
                className="student-secondary-action"
                aria-label={`Switch to ${theme.theme === 'dark' ? 'light' : 'dark'} theme`}
                onClick={theme.toggleTheme}
              >
                {theme.theme === 'dark' ? (
                  <Sun size={18} aria-hidden="true" />
                ) : (
                  <Moon size={18} aria-hidden="true" />
                )}
              </TemplateButton>
            )}
            <TemplateButton
              type="button"
              className="student-secondary-action"
              aria-label="Open profile"
              onClick={() => setIsProfileModalOpen(true)}
            >
              <UserRound size={18} aria-hidden="true" />
            </TemplateButton>
          </div>
        </div>
        </div>
        <div className="student-secondary-content">{!isMobileViewport && children}</div>
      </main>
    </StudentNavigationFrame>
  );
}
