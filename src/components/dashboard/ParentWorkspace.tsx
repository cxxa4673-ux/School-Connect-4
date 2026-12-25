import React, { useState } from 'react';
import { ArrowLeft, Bell, Menu, Moon, Plus, Sun } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useOptionalTheme } from '../../context/ThemeContext';
import { NotificationSettings } from '../settings/NotificationSettings';
import { Button } from '../ui/Button';
import './ParentWorkspace.css';

/** Parent-only chrome for shared views: the underlying views and permissions stay intact. */
export function ParentWorkspace({ children, view }: { children: React.ReactNode; view: string }) {
  const { toggleSidebar, setCurrentView } = useApp();
  const theme = useOptionalTheme();
  const [notifications, setNotifications] = useState(false);
  const chat = view === 'chat' || view === 'doubt-chat';
  return <div className={`parent-workspace ${chat ? 'parent-workspace-chat' : ''}`} data-parent-view={view}>
    {/* Phones already have the app bar (menu, search, bell): only the way back to the scorecards is added. */}
    <div className={`parent-workspace-top ${view === 'test-result' ? '' : 'max-md:!hidden'}`}>
      <Button variant="ghost" className="po-menu max-md:!hidden" aria-label="Open navigation" onClick={toggleSidebar}><Menu size={20}/></Button>
      {view === 'test-result' && <Button variant="ghost" onClick={() => setCurrentView('parent-tests')}><ArrowLeft size={15}/> Back to scorecards</Button>}
      <div className="parent-workspace-actions max-md:!hidden"><Button variant="secondary" onClick={() => setCurrentView('parent-link')}><Plus size={16}/> Link Child</Button>
        {theme && <Button variant="ghost" aria-label={`Switch to ${theme.theme === 'dark' ? 'light' : 'dark'} theme`} onClick={theme.toggleTheme}><Sun size={16}/><Moon size={16}/></Button>}
        <Button variant="ghost" aria-label="Notification settings" aria-expanded={notifications} onClick={() => setNotifications(!notifications)}><Bell size={18}/></Button>
      </div>
    </div>
    {notifications && <aside className="parent-workspace-notifications" aria-label="Notification settings"><NotificationSettings /></aside>}
    <div className="parent-embedded">{children}</div>
  </div>;
}
