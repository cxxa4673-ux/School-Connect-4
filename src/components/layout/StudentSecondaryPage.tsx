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
import { StudentMobileTabs } from './studentMobile/StudentNavigationPortal';
import { useIsMobilePortal } from './studentMobile/useIsMobilePortal';
import './studentMobilePortal.css';
import './StudentSecondaryPage.css';

/** Views whose phone layout is a complete `StudentNavigationPortal` screen. */
const SELF_CONTAINED_PHONE_VIEWS = new Set<AppView>([
  'test-series',
  'chat',
  'doubt-chat',
  'ai-tools',
  'mind-maps',
]);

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
  const showExam =
    !isSchoolOnly(currentUser) && canSelectExam(currentUser.standardClass);
  const examOptions = examSwitchOptions(currentUser, availableExams);
  const mobilePortal = useIsMobilePortal();
  /**
   * Screens that draw their OWN phone frame.
   *
   * `StudentSecondaryPage` adds the secondary phone shell — `.smp-frame` plus
   * `StudentMobileTabs`. These views already render a full
   * `StudentNavigationPortal` (frame + bottom bar), so wrapping them stacked two
   * bottom bars on top of each other: `navBars=2` on Chat, AI Tools and
   * Classroom Tests. When the child owns the phone screen, hand it the whole
   * screen instead of a frame around a frame.
   */
  if (mobilePortal && SELF_CONTAINED_PHONE_VIEWS.has(view)) {
    return <StudentNavigationFrame>{children}</StudentNavigationFrame>;
  }
  return (
    <StudentNavigationFrame>
      <div className={mobilePortal ? 'smp-frame smp smp-dark' : undefined} data-testid={mobilePortal ? 'student-mobile-secondary' : undefined}>
      <main
        className={`student-secondary student-secondary--${view} ${isChat ? 'student-secondary--chat' : ''}`}
      >
        <div className="student-secondary-menu-row">
          {/* StudentNavigationFrame forwards this to the one shared sidebar. */}
          <TemplateButton
            type="button"
            className="student-secondary-menu"
            aria-label="Open navigation"
            onClick={() => {}}
          >
            <Menu size={21} aria-hidden="true" />
          </TemplateButton>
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
        <div className="student-secondary-content">{children}</div>
      </main>
      {mobilePortal && (
        <div className="smp-frame__nav">
          <StudentMobileTabs active={view} compact={false} />
        </div>
      )}
      </div>
    </StudentNavigationFrame>
  );
}
