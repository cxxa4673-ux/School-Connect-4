/** @vitest-environment jsdom */
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { UserProfile } from '../../../types';
import { TeacherProfileOverview } from '../TeacherProfileOverview';

const teacher: UserProfile = {
  id: 'teacher-42',
  name: 'Asha Sen',
  email: 'asha@example.test',
  role: 'teacher',
  accountType: 'independent',
  schoolConnectId: 'SC-TEA-2042',
  avatar: '',
  createdAt: '2026-01-01T00:00:00.000Z',
  designation: 'Senior Faculty',
  subjects: ['Physics', 'Mathematics'],
  experience: '8 years',
  qualifications: 'M.Sc. Physics',
  availability: 'Weekdays, 4–7 pm',
  institutionName: 'Riverbend Academy',
};

describe('TeacherProfileOverview', () => {
  it.each(['light', 'dark'] as const)('shows the real teacher profile in %s theme', (theme) => {
    render(
      <TeacherProfileOverview
        profile={teacher}
        theme={theme}
        isEditing={false}
        copied={false}
        onEdit={vi.fn()}
        onCopyId={vi.fn()}
      />,
    );

    const overview = screen.getByTestId('teacher-profile-overview');
    expect(overview.getAttribute('data-profile-theme')).toBe(theme);
    expect(screen.getByText('Asha Sen')).toBeTruthy();
    expect(screen.getByText('Senior Faculty')).toBeTruthy();
    expect(screen.getByText('Riverbend Academy')).toBeTruthy();
    expect(screen.getByText('Physics, Mathematics')).toBeTruthy();
    expect(screen.getByText('8 years')).toBeTruthy();
    expect(screen.getByText('M.Sc. Physics')).toBeTruthy();
    expect(screen.getByText('Weekdays, 4–7 pm')).toBeTruthy();
    expect(screen.getByText('SC-TEA-2042')).toBeTruthy();
    expect(screen.queryByText('Tests taken')).toBeNull();
  });

  it('keeps profile actions live and labels missing teaching data honestly', () => {
    const onEdit = vi.fn();
    const onCopyId = vi.fn();
    render(
      <TeacherProfileOverview
        profile={{ ...teacher, subjects: [], subject: undefined, experience: '', qualifications: '', availability: '' }}
        theme="light"
        isEditing={false}
        copied={false}
        onEdit={onEdit}
        onCopyId={onCopyId}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    fireEvent.click(screen.getByRole('button', { name: 'Copy School-Connect ID' }));
    expect(onEdit).toHaveBeenCalledOnce();
    expect(onCopyId).toHaveBeenCalledOnce();
    expect(screen.getAllByText('Not added yet')).toHaveLength(4);
    expect(screen.queryByLabelText('Teaching subjects')).toBeNull();
  });
});
