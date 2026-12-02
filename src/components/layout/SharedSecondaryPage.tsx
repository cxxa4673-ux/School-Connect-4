import React from 'react';
import { useApp, type AppView } from '../../context/AppContext';
import './StudentSecondaryPage.css';
import './SharedSecondaryPage.css';
import './TeacherAITools.css';

/** Student workspace geometry inside the current role's own navigation shell. */
export function SharedSecondaryPage({ view, children }: { view: AppView; children: React.ReactNode }) {
  const { currentUser } = useApp();
  const chat = view === 'chat' || view === 'doubt-chat';
  return <div className={`student-secondary student-secondary--${view} ${chat ? 'student-secondary--chat' : ''} shared-secondary shared-secondary--${currentUser.role}`}> 
    <div className="student-secondary-content">{children}</div>
  </div>;
}
