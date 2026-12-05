import React from 'react';
import { BookOpen, Home, MessageSquare, Sparkles, Target } from 'lucide-react';
import { useApp, type AppView } from '../../context/AppContext';
import { NO_ASSISTANT_VIEWS } from '../../lib/assistantVisibility';
import { seesPYQ } from '../../lib/trackRules';
import { Button } from '../ui/Button';

/** Mobile shortcut bar: the existing router and assistant remain authoritative. */
export function StudentMobileTabs() {
  const { currentUser, currentView, setCurrentView, setIsAIAssistantOpen, isAIAssistantOpen } = useApp();
  if (!currentUser || currentUser.role !== 'student' || currentView === 'cbt-engine' || currentView === 'cbt-live') return null;
  const practice: AppView = seesPYQ(currentUser) ? 'pyq' : 'syllabus';
  const tabs: Array<{ label: string; Icon: typeof Home; views: string[]; action: () => void; active?: boolean }> = [
    { label: 'Home', Icon: Home, views: ['dashboard', 'daily-goals'], action: () => setCurrentView('dashboard') },
    { label: 'Practice', Icon: Target, views: ['pyq', ...(practice === 'syllabus' ? ['syllabus'] : []), 'test-series', 'history', 'bookmarks', 'analytics', 'revise', 'test-result'], action: () => setCurrentView(practice) },
    { label: 'AI Mentor', Icon: Sparkles, views: ['ai-tools'], active: isAIAssistantOpen, action: () => NO_ASSISTANT_VIEWS.has(currentView) ? setCurrentView('ai-tools') : setIsAIAssistantOpen(true) },
    { label: 'Messages', Icon: MessageSquare, views: ['chat', 'doubt-chat', 'friends', 'forum', 'study-groups'], action: () => setCurrentView('doubt-chat') },
    { label: 'Library', Icon: BookOpen, views: ['study', 'ncert', ...(practice !== 'syllabus' ? ['syllabus'] : []), 'mind-maps', 'mind-map-flashcards', 'book-store'], action: () => setCurrentView('ncert') },
  ];
  return <nav className="student-mobile-tabs" aria-label="Student mobile navigation">
    {tabs.map(({ label, Icon, views, action, active }) => {
      const selected = active || (!isAIAssistantOpen && views.includes(currentView));
      return <Button key={label} variant="ghost" type="button" aria-current={selected ? 'page' : undefined} onClick={action} className="student-mobile-tab"><Icon size={19} aria-hidden="true" /><span>{label}</span></Button>;
    })}
  </nav>;
}
