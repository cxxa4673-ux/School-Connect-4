/**
 * Every screen the phone chrome can name or jump to: the topbar title of a
 * shared screen and the "Modules" group of Quick Search read the same list, so
 * the two can never call one page by two names.
 */
import {
  Award, BarChart3, Bookmark, BookOpen, Building2, CalendarDays, CheckSquare, Compass, FileQuestion,
  GraduationCap, History, IndianRupee, Layers, LayoutGrid, Library, Link2, MapPin, MessageCircle, MessagesSquare,
  PlusCircle, RotateCcw, Settings, ShieldCheck, Sparkles, Store, Timer, UserPlus, Users, Globe,
  type LucideIcon,
} from 'lucide-react';
import type { AppView } from '../../context/AppContext';

export interface MobileModule {
  view: AppView;
  title: string;
  sub: string;
  icon: LucideIcon;
}

export const MOBILE_MODULES: MobileModule[] = [
  { view: 'dashboard', title: 'Dashboard', sub: 'Streak, goals and subject progress', icon: LayoutGrid },
  { view: 'pyq', title: 'Previous Year Questions', sub: 'Chapter-wise archive and custom tests', icon: FileQuestion },
  { view: 'ncert', title: 'Library', sub: 'NCERT books and school material', icon: Library },
  { view: 'syllabus', title: 'Syllabus Tracker', sub: 'Topic-wise progress', icon: MapPin },
  { view: 'test-series', title: 'Classroom Tests', sub: 'Timed CBT papers and results', icon: Timer },
  { view: 'mind-map-flashcards', title: 'Mind Map & Flashcards', sub: 'Active recall cards and visual maps', icon: Layers },
  { view: 'revise', title: 'Revise', sub: 'Weak topics, formulas and mistakes', icon: RotateCcw },
  { view: 'study', title: 'Study', sub: 'Focus timer, notes and planner', icon: BookOpen },
  { view: 'analytics', title: 'Analytics & Readiness', sub: 'Trends, heatmap, speed and accuracy', icon: BarChart3 },
  { view: 'history', title: 'My Tests History', sub: 'Every attempt and its score', icon: History },
  { view: 'bookmarks', title: 'Bookmark Questions', sub: 'Saved questions', icon: Bookmark },
  { view: 'daily-goals', title: 'Daily Goals & Targets', sub: "Today's targets", icon: CheckSquare },
  { view: 'ai-tools', title: 'AI Tools', sub: 'Tutor, formula helper and study tools', icon: Sparkles },
  { view: 'book-store', title: 'Book Store', sub: 'Buy notes and books', icon: Store },
  { view: 'seller-panel', title: 'Meri Books / Bikri', sub: 'Your listings and earnings', icon: IndianRupee },
  { view: 'friends', title: 'Friends', sub: 'Requests and study partners', icon: UserPlus },
  { view: 'study-groups', title: 'Study Groups', sub: 'Shared rooms', icon: Users },
  { view: 'forum', title: 'Discussion Forum', sub: 'Questions and answers', icon: MessagesSquare },
  { view: 'institutes', title: 'Explore Institutes', sub: 'Institutes, batches and reviews', icon: Compass },
  { view: 'doubt-chat', title: 'Chat', sub: 'Messages and doubts', icon: MessageCircle },
  { view: 'parent-mirror', title: 'Parent Mirror', sub: "Your child's day at a glance", icon: Users },
  { view: 'parent-reports', title: 'AI Progress Guard', sub: 'Weekly progress report', icon: ShieldCheck },
  { view: 'parent-tests', title: 'CBT Scorecards', sub: "Your child's test results", icon: Award },
  { view: 'parent-link', title: 'Link Child', sub: 'Linked accounts and requests', icon: Link2 },
  { view: 'teacher-portal', title: 'Teacher Desk', sub: 'Classes, doubts and grading', icon: GraduationCap },
  { view: 'teacher-batches', title: 'My Batches', sub: 'Rosters of your classes', icon: Users },
  { view: 'teacher-create-test', title: 'CBT Studio', sub: 'Create and publish papers', icon: PlusCircle },
  { view: 'institution-portal', title: 'Campus Console', sub: 'Campus at a glance', icon: Building2 },
  { view: 'institution-students', title: 'Enrolled Students', sub: 'Student roster', icon: Users },
  { view: 'institution-faculty', title: 'Faculty', sub: 'Teachers on campus', icon: GraduationCap },
  { view: 'institution-batches', title: 'Batches', sub: 'Classes and capacity', icon: Layers },
  { view: 'institution-tests', title: 'Examinations', sub: 'Campus papers and ranks', icon: Award },
  { view: 'institution-attendance', title: 'Attendance', sub: 'Daily register', icon: CheckSquare },
  { view: 'institution-timetable', title: 'Timetable', sub: 'Weekly periods', icon: CalendarDays },
  { view: 'institution-public-profile', title: 'Public Profile', sub: 'Your listing', icon: Globe },
  { view: 'institution-join-requests', title: 'Join Requests', sub: 'Students waiting to join', icon: UserPlus },
  { view: 'institution-payments', title: 'Payments & Seats', sub: 'Licence and fees', icon: IndianRupee },
  { view: 'institution-settings', title: 'Campus Settings', sub: 'Exams, classes and branding', icon: Settings },
];

export const mobileViewTitle = (view: string | null | undefined): string | undefined =>
  MOBILE_MODULES.find((module) => module.view === (view === 'chat' ? 'doubt-chat' : view))?.title;

/**
 * The teacher desk keeps its tabs inside one view, so the dock cannot read the
 * open tab from `currentView`. The desk reports it here.
 */
let openDeskTab = 'overview';
const deskTabListeners = new Set<() => void>();
export const setOpenDeskTab = (tab: string): void => {
  if (tab === openDeskTab) return;
  openDeskTab = tab;
  deskTabListeners.forEach((listener) => listener());
};
export const getOpenDeskTab = (): string => openDeskTab;
export const subscribeDeskTab = (listener: () => void): (() => void) => {
  deskTabListeners.add(listener);
  return () => {
    deskTabListeners.delete(listener);
  };
};
