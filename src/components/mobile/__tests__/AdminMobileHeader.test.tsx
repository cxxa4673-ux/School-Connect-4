import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AdminMobileHeader } from '../AdminMobileHeader';

describe('AdminMobileHeader', () => {
  it('renders workspace areas and the selected area modules as real navigation', () => {
    const onSelectArea = vi.fn();
    const onSelectModule = vi.fn();
    render(
      <AdminMobileHeader
        onExitAdmin={vi.fn()}
        areas={[
          { id: 'overview', label: 'Overview' },
          { id: 'people', label: 'People' },
          { id: 'learning', label: 'Learning' },
          { id: 'communications', label: 'Notices' },
          { id: 'operations', label: 'Operations' },
          { id: 'insights', label: 'Insights' },
        ]}
        activeArea="people"
        onSelectArea={onSelectArea}
        modules={[
          { id: '__hub__', label: 'People hub' },
          { id: 'users', label: 'Users & roles' },
          { id: 'institutes', label: 'Institutes' },
        ]}
        activeModule="users"
        onSelectModule={onSelectModule}
      />,
    );

    const areas = screen.getByRole('navigation', { name: 'Admin workspaces' });
    const modules = screen.getByRole('navigation', { name: 'Admin modules' });
    fireEvent.click(withinButton(areas, 'Learning'));
    fireEvent.click(withinButton(modules, 'Institutes'));

    expect(onSelectArea).toHaveBeenCalledWith('learning');
    expect(onSelectModule).toHaveBeenCalledWith('institutes');
  });
});

function withinButton(container: HTMLElement, label: string): HTMLButtonElement {
  const button = Array.from(container.querySelectorAll('button')).find((item) => item.textContent?.includes(label));
  if (!button) throw new Error(`Missing navigation button: ${label}`);
  return button as HTMLButtonElement;
}
