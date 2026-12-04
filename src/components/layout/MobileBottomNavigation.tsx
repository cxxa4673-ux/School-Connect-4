import React from 'react';
import { useApp, AppView } from '../../context/AppContext';
import { LayoutDashboard, BookOpen, Sparkles, Users, GraduationCap, Building2, MessageCircle, Library, Settings } from 'lucide-react';
import { Button } from '../ui/Button';
import { NO_ASSISTANT_VIEWS } from '../../lib/assistantVisibility';
import { isViewAllowedForRole } from '../../lib/viewRoute';
import { seesPYQ } from '../../lib/trackRules';
import { prefetchView } from '../../lib/viewPrefetch';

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
  // ---- Role-specific labels + destinations -------------------------------
  // Har role ka "study" tab asal me alag kaam karta hai; label ab usi kaam ko
  // bolta hai. Pehle ek hi "Syllabus"/"Tests" label sab par tha.
  const studyLabel =
    currentUser.role === 'student' ? 'Study' : currentUser.role === 'institution_admin' ? 'Tests' : 'Syllabus';
  const chatLabel = currentUser.role === 'teacher' ? 'Doubts' : 'Chat';
  // Admin ke paas Library view nahi (role allow-list use leta hai) — unke liye
  // us jagah "Setup" (Exams & Classes) sabse zyada kaam ki destination hai.
  const libraryTab =
    currentUser.role === 'institution_admin'
      ? { id: 'mobile-nav-setup-tab', label: 'Setup', view: 'institution-settings' as AppView }
      : { id: 'mobile-nav-library-tab', label: 'Library', view: 'ncert' as AppView };
  const isSetupActive =
    currentUser.role === 'institution_admin' &&
    ['institution-settings', 'institution-payments', 'institution-public-profile', 'institution-join-requests'].includes(
      currentView,
    );

  return (
    <nav
      id="mobile-bottom-navigation-bar"
      aria-label="Mobile Navigation"
      className="fixed bottom-0 inset-x-0 z-40 md:hidden bg-slate-950/95 backdrop-blur-xl border-t border-slate-800/80 px-1 py-1 flex items-end justify-stretch gap-0.5 shadow-2xl safe-area-pb select-none transition-all duration-300"
    >
      {/* 1. HOME TAB */}
      {/* the bar's own tabs are the same Button
          vocabulary as everything else, but laid out as an icon-over-label
          column. `variant` carries the state and `aria-current` announces it, so
          the active tab is no longer colour-only. */}
      <Button
        id="mobile-nav-home-tab"
        variant={isHomeActive ? 'primary' : 'ghost'}
        onClick={() => setCurrentView(homeView)}
        onTouchStart={() => prefetchView(homeView)}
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
        </div>
        <span className="text-xs tracking-tight mt-1">
          {currentUser.role === 'parent' ? 'Child' : currentUser.role === 'teacher' ? 'Faculty' : currentUser.role === 'institution_admin' ? 'Campus' : 'Home'}
        </span>
      </Button>

      {/* 2. STUDY / PYQs / TESTS TAB — non-students see a "Syllabus" label, so
          the tap must actually open the syllabus (it used to open PYQs).
          institution_admins have no 'syllabus' view (the role
          allow-list in viewRoute.ts rejects it and the tap silently bounced home);
          for admins the tab now opens their Tests workspace and says so. */}
      <Button
        id="mobile-nav-study-tab"
        variant={isStudyActive ? 'primary' : 'ghost'}
        // A school-only student (`seesPYQ` false) has no PYQ screen: the tap
        // used to open it anyway and the role/track guard bounced them home
        // with a refusal notice. Send them to the syllabus tracker instead.
        onClick={() =>
          setCurrentView(
            currentUser.role === 'student'
              ? seesPYQ(currentUser)
                ? 'pyq'
                : 'syllabus'
              : currentUser.role === 'institution_admin'
                ? 'pyq'
                : 'syllabus',
          )
        }
        onTouchStart={() => {
          // Warm both possible destinations — the role/track decides which one
          // the tap actually opens, and both chunks are small.
          prefetchView('pyq');
          prefetchView('syllabus');
        }}
        aria-current={isStudyActive ? 'page' : undefined}
        size="sm"
        className="min-w-0 flex-1 flex-col gap-0.5"
      >
        <div className="relative flex items-center justify-center">
          <BookOpen className="w-5 h-5" />
        </div>
        <span className="text-xs tracking-tight mt-1">{studyLabel}</span>
      </Button>

      {/* Only offer the assistant on views where the shell mounts it. */}
      {!NO_ASSISTANT_VIEWS.has(currentView) && (
      /* A raised, circular centre action — its shape is the control, like the
         call discs in CallOverlay, so it stays a marked glyph cell. It is also
         Connect AI's front door on a phone, so it wears the same role family as
         the panel it opens (student cyan, parent emerald, teacher forest, campus
         teal) instead of the old neon teal→blue gradient. */
      <Button variant="ghost"
        id="mobile-nav-ai-mentor-tab"
        type="button"
        data-glyph-cell=""
        data-ai-role={currentUser.role}
        onClick={() => setIsAIAssistantOpen(true)}
        onTouchStart={() => prefetchView('ai-mentor')}
        className="ai-theme group relative -mt-4 flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center active:scale-95"
        title="Open Connect AI Mentor"
        aria-label="Open Connect AI Mentor"
      >
        {/* Glow Ring */}
        <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-[var(--ai-brand-fill)] via-[var(--ai-brand)] to-[var(--ai-brand-strong)] flex items-center justify-center text-[var(--ai-on-brand)] shadow-md shadow-[var(--ai-brand)]/25 ring-2 ring-slate-950 group-hover:scale-105 transition-all duration-200 border border-white/40">
          <Sparkles className="w-6 h-6" />
        </div>
        <span className="mt-0.5 text-xs font-bold tracking-tight text-[var(--ai-brand)]">
          AI
        </span>
      </Button>
      )}

      {/* 4. CHAT TAB */}
      <Button
        id="mobile-nav-chat-tab"
        variant={isChatActive ? 'primary' : 'ghost'}
        onClick={() => setCurrentView('doubt-chat')}
        onTouchStart={() => prefetchView('doubt-chat')}
        aria-current={isChatActive ? 'page' : undefined}
        size="sm"
        className="min-w-0 flex-1 flex-col gap-0.5"
      >
        <div className="relative flex items-center justify-center">
          <MessageCircle className="w-5 h-5" />
        </div>
        <span className="text-xs tracking-tight mt-1">{chatLabel}</span>
      </Button>

      {/* 5. LIBRARY TAB — yahan pehle PROFILE tha, par wo bekaar tha: profile
          top-bar ke avatar aur sidebar dono se ek tap me khulta hai, aur bottom
          bar me ek hi jagah bachti hai to wahan asli destination honi chahiye.
          Library ("Library is the base") wahi jagah hai: NCERT books + school
          material + Book Store/Meri Study ke raste. Parents ke paas Library
          nahi hoti (role allow-list), isliye unke liye ye tab dikhta hi nahi —
          unka profile bhi top bar me hai. */}
      {isViewAllowedForRole(libraryTab.view, currentUser.role) && (
        <Button
          id={libraryTab.id}
          variant={(currentUser.role === 'institution_admin' ? isSetupActive : isLibraryActive) ? 'primary' : 'ghost'}
          onClick={() => setCurrentView(libraryTab.view)}
          onTouchStart={() => prefetchView(libraryTab.view)}
          aria-current={
            (currentUser.role === 'institution_admin' ? isSetupActive : isLibraryActive) ? 'page' : undefined
          }
          size="sm"
          className="min-w-0 flex-1 flex-col gap-0.5"
        >
          <div className="relative flex items-center justify-center">
            {currentUser.role === 'institution_admin' ? <Settings className="w-5 h-5" /> : <Library className="w-5 h-5" />}
          </div>
          <span className="text-xs tracking-tight mt-1">{libraryTab.label}</span>
        </Button>
      )}
    </nav>
  );
};
