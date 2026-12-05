import React from 'react';
import { useApp } from '../../context/AppContext';
import { Sidebar } from './Sidebar';
import { StudentMobileTabs } from './StudentMobileTabs';
import { StudentMobileHeader } from './StudentMobileHeader';
import './StudentNavigationFrame.css';
import './studentLightGenerated.css';
import './studentLightDashboard.css';
import './StudentNestedViews.css';
import './StudentMobileDesign.css';

/**
 * Reuse the app's original navigation for the standalone student screens.
 * These screens already expose a mobile "Open navigation" control. Adapt that
 * control to the shared sidebar without changing the content or maintaining a
 * second drawer state for every screen.
 */
export function StudentNavigationFrame({ children, sidebarId }: { children: React.ReactNode; sidebarId?: string }) {
  const { isSidebarOpen, toggleSidebar } = useApp();
  const onPageClick = (event: React.MouseEvent<HTMLDivElement>) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const button = target.closest('button[aria-label="Open navigation"]');
    if (!button || !event.currentTarget.contains(button)) return;
    event.preventDefault();
    event.stopPropagation();
    toggleSidebar();
  };

  return (
    <div className={`student-navigation-frame ${isSidebarOpen ? 'student-navigation-open' : ''}`}>
      <Sidebar sidebarId={sidebarId} />
      <div className="student-navigation-body"><StudentMobileHeader /><div className="student-navigation-content" onClickCapture={onPageClick}>{children}</div><StudentMobileTabs /></div>
    </div>
  );
}
