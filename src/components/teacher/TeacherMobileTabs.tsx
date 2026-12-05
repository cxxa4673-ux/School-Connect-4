import React from 'react';
import { Home, Users, ClipboardCheck, MessageSquare, MoreHorizontal } from 'lucide-react';
import type { AppView } from '../../context/AppContext';
import { Button } from '../ui/Button';
import type { TeacherTab } from './TeacherPortalShell';

interface Props {
  activeTab: TeacherTab;
  activeView?: AppView | null;
  onTabChange: (tab: TeacherTab) => void;
  onOpenChat: () => void;
  onOpenMore: (opener: HTMLElement) => void;
}

/** Phone navigation uses the desk's existing destinations and access checks. */
export function TeacherMobileTabs({ activeTab, activeView, onTabChange, onOpenChat, onOpenMore }: Props) {
  const current = activeView
    ? (['doubt-chat', 'chat', 'study-groups', 'forum'].includes(activeView) ? 'doubts' : 'more')
    : activeTab === 'overview' ? 'desk'
      : activeTab === 'create-test' ? 'cbt' : 'batches';
  const tabs = [
    { id: 'desk', label: 'Desk', Icon: Home, action: () => onTabChange('overview') },
    { id: 'batches', label: 'Batches', Icon: Users, action: () => onTabChange('batches') },
    { id: 'cbt', label: 'CBT Studio', Icon: ClipboardCheck, action: () => onTabChange('create-test') },
    { id: 'doubts', label: 'Doubts', Icon: MessageSquare, action: onOpenChat },
    { id: 'more', label: 'More', Icon: MoreHorizontal, action: (element: HTMLElement) => onOpenMore(element) },
  ];
  return <nav className="teacher-mobile-tabs" aria-label="Teacher mobile navigation">
    {tabs.map(({ id, label, Icon, action }) => <Button key={id} variant="ghost" className="teacher-mobile-tab" aria-current={current === id ? 'page' : undefined} onClick={(event) => action(event.currentTarget)}><Icon size={19} aria-hidden="true" /><span>{label}</span></Button>)}
  </nav>;
}
