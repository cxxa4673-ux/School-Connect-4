import React from 'react';
import { TeacherMobileShell } from '../../layout/teacherMobile/TeacherMobileShell';

/**
 * The phone frame for a shared screen opened from the faculty desk.
 *
 * Library, AI tools, the store, the forum and the syllabus tracker are shared
 * screens: they own their own layout and their own handlers. The desk's job on
 * a phone is only to keep the faculty chrome around them and give a way back —
 * pushing them through this frame means none of those screens needs a second,
 * teacher-specific phone implementation.
 */
export function TeacherPhoneFrame({
  title,
  onBack,
  children,
}: {
  title: string;
  onBack: () => void;
  children: React.ReactNode;
}) {
  return (
    <TeacherMobileShell title={title} onBack={onBack} hideNav>
      {children}
    </TeacherMobileShell>
  );
}
