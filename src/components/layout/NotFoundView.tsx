import React from 'react';
import { useApp } from '../../context/AppContext';
import { SearchX, House, ArrowLeft } from 'lucide-react';
import { Button } from '../ui/Button';

/**
 * 404-style empty-state for unknown views / not-found routes.
 * Shown whenever a route isn't mapped in App.tsx, so the app never renders a
 * blank screen. Provides a clear "Go Home" action.
 */
export const NotFoundView: React.FC = () => {
  const { setCurrentView, currentUser } = useApp();

  // Role-aware home: a parent/teacher/admin landing on a bad URL must return
  // to THEIR portal, not the student dashboard.
  const handleHome = () => {
    if (typeof window !== 'undefined' && window.location.pathname !== '/') {
      window.history.replaceState(null, '', '/');
    }
    switch (currentUser?.role) {
      case 'parent':
        setCurrentView('parent-mirror');
        break;
      case 'teacher':
        setCurrentView('teacher-portal');
        break;
      case 'institution_admin':
        setCurrentView('institution-portal');
        break;
      default:
        setCurrentView('dashboard');
    }
  };
  const handleBack = () => {
    if (window.history.length > 1) window.history.back();
    else handleHome();
  };

  return (
    <div className="min-h-[60vh] flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-2xl p-8 text-center space-y-5 shadow-2xl">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center">
          <SearchX className="w-7 h-7 text-blue-400" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-white">404 · Page not found</h1>
          <p className="text-sm text-slate-400 mt-2">
            The page you're looking for doesn't exist or has moved. Check the URL
            or head back to your dashboard.
          </p>
        </div>
        <div className="flex gap-3 justify-center">
          <Button variant="ghost"
            onClick={handleHome}
            className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm"
          >
            <House className="w-4 h-4" />
            Go Home
          </Button>
          <Button variant="ghost"
            onClick={handleBack}
            className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold text-sm"
          >
            <ArrowLeft className="w-4 h-4" />
            Go Back
          </Button>
        </div>
      </div>
    </div>
  );
};
