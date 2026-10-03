import React from 'react';
import { useApp, AppView } from '../../context/AppContext';
import { LayoutDashboard, BookOpen, Sparkles, Users, GraduationCap, Building2, MessageCircle, Library } from 'lucide-react';
import { Button } from '../ui/Button';
import { NO_ASSISTANT_VIEWS } from '../../lib/assistantVisibility';
import { isViewAllowedForRole } from '../../lib/viewRoute';

export const MobileBottomNavigation: React.FC = () => {
  const { currentView, setCurrentView, currentUser, setIsAIAssistantOpen } = useApp();

  // If in active full CBT test simulation mode, hide the bottom bar for 100%
  // focus. `startCBTTest` routes to 'cbt-engine' (not only 'cbt-live'), so both
  // views must hide it — otherwise a stray tab-tap could yank a student out of
  // a running, timed exam.
  if (currentView === 'cbt-live' || currentView === 'cbt-engine') return null;

  
  // Calculate role-appropriate home destination
  const getHomeView = (): AppView => {
    switch (currentUser.role) {
      case 'parent':
        return 'parent-mirror';
      case 'teacher':
        return 'teacher-portal';
      case 'institution_admin':
        return 'institution-portal';
      case 'student':
      default:
        return 'dashboard';
    }
  };

  // Determine active states
  const homeView = getHomeView();
  // The parent's overview, reports, scorecards and child-link manager are all
  // sections of one portal, so the mobile Home destination remains highlighted
  // while moving between its routed panels.
  const isParentPortalView = ['parent-mirror', 'parent-reports', 'parent-link', 'parent-tests'].includes(currentView);
  const isHomeActive =
    currentView === homeView ||
    (currentUser.role === 'parent' && isParentPortalView) ||
    (currentUser.role === 'student' && currentView === 'dashboard');
  // 'ncert' yahan nahi hai — Library ka apna tab hai (warna dono highlight hote).
  const isStudyActive = ['pyq', 'test-series', 'study', 'revise', 'mind-maps', 'syllabus', 'history', 'bookmarks'].includes(currentView);
  const isChatActive = ['doubt-chat', 'chat', 'teacher-doubts'].includes(currentView);
  // Library page = NCERT Hub + School Library. Book Store / seller panel bhi
  // wahin se khulte hain, isliye un par bhi Library highlighted rehti hai.
  const isLibraryActive = ['ncert', 'book-store', 'seller-panel'].includes(currentView);

  return (
    <nav
      id="mobile-bottom-navigation-bar"
      aria-label="Mobile Navigation"
      className="fixed bottom-0 inset-x-0 z-40 md:hidden bg-slate-950/95 backdrop-blur-xl border-t border-slate-800/80 px-1 py-1 flex items-end justify-stretch gap-0.5 shadow-2xl safe-area-pb select-none transition-all duration-300"
    >
      {/* 1. HOME TAB */}
      {/* Audit #11/#14 (mobile): the bar's own tabs are the same Button
          vocabulary as everything else, but laid out as an icon-over-label
          column. `variant` carries the state and `aria-current` announces it, so
          the active tab is no longer colour-only. */}
      <Button
        id="mobile-nav-home-tab"
        variant={isHomeActive ? 'primary' : 'ghost'}
        onClick={() => setCurrentView(homeView)}
        aria-current={isHomeActive ? 'page' : undefined}
        size="sm"
        className="min-w-0 flex-1 flex-col gap-0.5"
      >
        <div className="relative flex items-center justify-center">
          {currentUser.role === 'parent' ? (
            <Users className="w-5 h-5" />
          ) : currentUser.role === 'teacher' ? (
            <GraduationCap className="w-5 h-5" />
          ) : currentUser.role === 'institution_admin' ? (
            <Building2 className="w-5 h-5" />
          ) : (
            <LayoutDashboard className="w-5 h-5" />
          )}
          {isHomeActive && (
            <span className="absolute -bottom-1 w-1.5 h-1.5 rounded-full bg-cyan-400 shadow-sm shadow-cyan-400 animate-pulse" />
          )}
        </div>
        <span className="text-xs tracking-tight mt-1">
          {currentUser.role === 'parent' ? 'Child' : currentUser.role === 'teacher' ? 'Faculty' : currentUser.role === 'institution_admin' ? 'Campus' : 'Home'}
        </span>
      </Button>

      {/* 2. STUDY / PYQs / TESTS TAB — non-students see a "Syllabus" label, so
          the tap must actually open the syllabus (it used to open PYQs).
          FIX(2026-09-19/N-3): institution_admins have no 'syllabus' view (the role
          allow-list in viewRoute.ts rejects it and the tap silently bounced home);
          for admins the tab now opens their Tests workspace and says so. */}
      <Button
        id="mobile-nav-study-tab"
        variant={isStudyActive ? 'primary' : 'ghost'}
        onClick={() => setCurrentView(currentUser.role === 'student' ? (currentUser.targetExam ? 'pyq' : 'syllabus') : currentUser.role === 'institution_admin' ? 'pyq' : 'syllabus')}
        aria-current={isStudyActive ? 'page' : undefined}
        size="sm"
        className="min-w-0 flex-1 flex-col gap-0.5"
      >
        <div className="relative flex items-center justify-center">
          <BookOpen className="w-5 h-5" />
          {isStudyActive && (
            <span className="absolute -bottom-1 w-1.5 h-1.5 rounded-full bg-cyan-400 shadow-sm shadow-cyan-400 animate-pulse" />
          )}
        </div>
        <span className="text-xs tracking-tight mt-1">
          {currentUser.role === 'student' ? 'Study' : currentUser.role === 'institution_admin' ? 'Tests' : 'Syllabus'}
        </span>
      </Button>

      {/* Only offer the assistant on views where the shell mounts it. */}
      {!NO_ASSISTANT_VIEWS.has(currentView) && (
      /* A raised, circular centre action — its shape is the control, like the
         call discs in CallOverlay, so it stays a marked glyph cell. */
      <Button variant="ghost"
        id="mobile-nav-ai-mentor-tab"
        type="button"
        data-glyph-cell=""
        onClick={() => setIsAIAssistantOpen(true)}
        className="group relative -mt-4 flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center active:scale-95"
        title="Open Connect AI Mentor"
        aria-label="Open Connect AI Mentor"
      >
        {/* Glow Ring */}
        <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-teal-500 via-cyan-500 to-blue-600 flex items-center justify-center text-white shadow-lg shadow-cyan-500/40 ring-4 ring-slate-950 group-hover:scale-105 transition-all duration-200 border border-white/40">
          <Sparkles className="w-6 h-6 animate-pulse text-amber-300" />
        </div>
        <span className="mt-0.5 text-xs font-bold tracking-tight text-cyan-300">
          AI
        </span>
      </Button>
      )}

      {/* 4. CHAT TAB */}
      <Button
        id="mobile-nav-chat-tab"
        variant={isChatActive ? 'primary' : 'ghost'}
        onClick={() => setCurrentView('doubt-chat')}
        aria-current={isChatActive ? 'page' : undefined}
        size="sm"
        className="min-w-0 flex-1 flex-col gap-0.5"
      >
        <div className="relative flex items-center justify-center">
          <MessageCircle className="w-5 h-5" />
          {isChatActive && (
            <span className="absolute -bottom-1 w-1.5 h-1.5 rounded-full bg-cyan-400 shadow-sm shadow-cyan-400 animate-pulse" />
          )}
        </div>
        <span className="text-xs tracking-tight mt-1">Chat</span>
      </Button>

      {/* 5. LIBRARY TAB — yahan pehle PROFILE tha, par wo bekaar tha: profile
          top-bar ke avatar aur sidebar dono se ek tap me khulta hai, aur bottom
          bar me ek hi jagah bachti hai to wahan asli destination honi chahiye.
          Library ("Library is the base") wahi jagah hai: NCERT books + school
          material + Book Store/Meri Study ke raste. Parents ke paas Library
          nahi hoti (role allow-list), isliye unke liye ye tab dikhta hi nahi —
          unka profile bhi top bar me hai. */}
      {isViewAllowedForRole('ncert', currentUser.role) && (
        <Button
          id="mobile-nav-library-tab"
          variant={isLibraryActive ? 'primary' : 'ghost'}
          onClick={() => setCurrentView('ncert')}
          aria-current={isLibraryActive ? 'page' : undefined}
          size="sm"
          className="min-w-0 flex-1 flex-col gap-0.5"
        >
          <div className="relative flex items-center justify-center">
            <Library className="w-5 h-5" />
            {isLibraryActive && (
              <span className="absolute -bottom-1 w-1.5 h-1.5 rounded-full bg-cyan-400 shadow-sm shadow-cyan-400 animate-pulse" />
            )}
          </div>
          <span className="text-xs tracking-tight mt-1">Library</span>
        </Button>
      )}
    </nav>
  );
};
