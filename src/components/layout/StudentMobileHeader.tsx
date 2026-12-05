import React from 'react';
import { Menu, Moon, Sun } from 'lucide-react';
import { useApp, type AppView } from '../../context/AppContext';
import { useOptionalTheme } from '../../context/ThemeContext';
import { avatarSrc } from '../../lib/avatar';
import { Button } from '../ui/Button';

const titles: Partial<Record<AppView, string>> = {
  dashboard: 'Dashboard', 'daily-goals': 'Daily Goals', analytics: 'Study Analytics',
  study: 'Study Materials', syllabus: 'Syllabus Tracker', revise: 'Revise Hub',
  pyq: 'PYQ Bank', 'test-series': 'Classroom Tests', 'test-result': 'Test Scorecard',
  history: 'My Tests History', bookmarks: 'Saved Questions', ncert: 'NCERT & Library',
  'book-store': 'Book Store', 'mind-maps': 'Mind Maps', 'mind-map-flashcards': 'Mind Maps & Cards',
  'doubt-chat': 'Chat & Doubts', chat: 'Messages', 'ai-tools': 'AI Study Tools',
  friends: 'Friends & Peers', 'study-groups': 'Study Groups', forum: 'Discussion Forum',
  institutes: 'Explore Institutes', 'institute-profile': 'Institute Profile',
  tos: 'Terms of Service', privacy: 'Privacy Policy', contact: 'Contact & Support', refund: 'Refund Policy',
};

/** Mobile-only chrome. The existing sidebar, account and theme actions stay authoritative. */
export function StudentMobileHeader() {
  const { currentUser, currentView, toggleSidebar, setIsProfileModalOpen, isProfileModalOpen } = useApp();
  const theme = useOptionalTheme();
  if (!currentUser || currentUser.role !== 'student' || currentView === 'cbt-engine' || currentView === 'cbt-live') return null;
  const avatar = avatarSrc(currentUser.avatar);
  return <header className="student-mobile-header">
    <Button variant="ghost" className="student-mobile-header-icon" aria-label="Open student menu" onClick={toggleSidebar}><Menu size={21} aria-hidden="true" /></Button>
    <span className="student-mobile-header-title">{isProfileModalOpen ? 'Profile & Settings' : titles[currentView] || 'School-Connect'}</span>
    {theme && <Button variant="ghost" className="student-mobile-header-icon" aria-label={`Use ${theme.theme === 'dark' ? 'light' : 'dark'} appearance`} onClick={theme.toggleTheme}>{theme.theme === 'dark' ? <Sun size={19} aria-hidden="true" /> : <Moon size={19} aria-hidden="true" />}</Button>}
    <Button variant="ghost" className="student-mobile-header-profile" aria-label="Open student account" onClick={() => setIsProfileModalOpen(true)}><span aria-hidden="true">{currentUser.name?.trim().charAt(0).toUpperCase() || 'S'}</span>{avatar && <img src={avatar} alt="" onError={(event) => { event.currentTarget.hidden = true; }} />}</Button>
  </header>;
}
