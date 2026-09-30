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
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 select-none overflow-y-auto">
      <AccessibleDialog aria-label="School-Connect Account" onClose={() => setIsAuthModalOpen(false)} dismissible={!(false)} className="w-full max-w-lg bg-slate-900 border border-slate-700 rounded-2xl p-6 space-y-5 shadow-2xl animate-scaleUp my-auto">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white font-bold text-sm">
              SC
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">School-Connect Account</h2>
              <span className="text-xs text-slate-400">Create account or sign in</span>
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
