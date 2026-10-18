import { AccessibleDialog } from '../ui/AccessibleDialog';
import React from 'react';
import { useApp } from '../../context/AppContext';
import { X } from 'lucide-react';
import { AuthForm } from '../auth/AuthForm';
// Shared button vocabulary: five colour variants, one geometry (issue 3).
import { Button } from '../ui/Button';

/**
 * Authentication modal (opened from the Navbar "Create Custom Account" button).
 *
 * Renders the SAME shared <AuthForm /> as the full-screen LoginPage, so there is
 * only ONE login/sign-up UI. On success it simply closes the modal.
 */
export const AuthModal: React.FC = () => {
  const { isAuthModalOpen, setIsAuthModalOpen } = useApp();

  if (!isAuthModalOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center overflow-hidden bg-[var(--ink)] p-0 backdrop-blur-sm select-none sm:items-center sm:overflow-y-auto sm:p-4">
      <AccessibleDialog aria-label="School-Connect Account" onClose={() => setIsAuthModalOpen(false)} dismissible className="safe-area-pb max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-[var(--line)] bg-[var(--surface)] p-4 space-y-5 shadow-2xl animate-scaleUp sm:my-auto sm:max-h-none sm:rounded-2xl sm:p-6">
        <div className="mx-auto -mt-1 h-1 w-10 rounded-full bg-[var(--surface-2)] sm:hidden" aria-hidden="true" />
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--line)] pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[var(--brand-fill)] flex items-center justify-center text-[var(--on-brand)] font-bold text-sm">
              SC
            </div>
            <div>
              <h2 className="text-sm font-bold text-[var(--ink)]">School-Connect Account</h2>
              <span className="text-xs text-[var(--muted)]">Create account or sign in</span>
            </div>
          </div>
          <Button variant="ghost" onClick={() => setIsAuthModalOpen(false)} aria-label="Close">
            <X className="w-5 h-5" />
          </Button>
        </div>

        {/* Shared form (identical to LoginPage) */}
        <AuthForm onSuccess={() => setIsAuthModalOpen(false)} compact />
      </AccessibleDialog>
    </div>
  );
};
