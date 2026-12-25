/** Quick Search and the bell: the two controls every phone topbar shares. */
import React from 'react';
import { Award, Bell, BookOpen, Building2, Layers, MapPin, MessageCircle, Moon, Search, Settings, Sparkles, Sun, UserRound, type LucideIcon } from 'lucide-react';
import { useApp, type AppView } from '../../context/AppContext';
import { NO_ASSISTANT_VIEWS } from '../../lib/assistantVisibility';
import { canUserAccessView } from '../../lib/viewRoute';
import { MOBILE_TONES, MobileButton, MobileIconButton, MobilePillStrip, MobileSearch, type MobileTone } from './MobileLayout';
import { MobileSheet } from './MobileSheet';
import { MOBILE_MODULES } from './mobileModules';
import { demoInstituteListings } from '../../lib/demoInstitutes';
import { openInstituteProfile } from '../discovery/discoveryHelpers';
import { fetchPublicInstitutions } from '../../services/discoveryService';
import type { PublicInstitutionListing } from '../../types';
import { useMobileAlerts, type MobileAlertCat } from './mobileAlerts';

export interface QuickSearchEntry {
  id: string;
  cat: string;
  title: string;
  sub: string;
  icon?: LucideIcon;
  onSelect: () => void;
}

export interface MobileQuickActionsProps {
  tone: MobileTone;
  /** Screens only this role's shell can open (its own tabs). */
  entries?: QuickSearchEntry[];
  /** Lists `entries` in place of the app's own modules (the admin console). */
  only?: boolean;
  theme?: 'dark' | 'light';
  onToggleTheme?: () => void;
  onOpenSettings?: () => void;
}

const ALERT_ICON: Record<MobileAlertCat, LucideIcon> = { Tests: Award, Doubts: MessageCircle, Campus: Building2, Study: Layers };
const PER_GROUP = 6;

function ResultRow({ tone, icon: Icon, title, sub, tag, dot, id, onClick }: { tone: MobileTone; icon: LucideIcon; title: string; sub: string; tag?: string; dot?: boolean; id?: string; onClick: () => void }) {
  const t = MOBILE_TONES[tone];
  return (
    <MobileButton tone={tone} variant="ghost" full id={id} onClick={onClick} className={`!justify-start !gap-2.5 !p-2.5 !text-left !font-normal ${t.text}`}>
      <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${t.accentSoft}`}><Icon size={16} aria-hidden="true" /></span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{title}</span>
        <span className={`block truncate sc-text-10 ${t.muted}`}>{sub}</span>
      </span>
      {tag && <span className={`shrink-0 rounded-full border px-2 py-0.5 sc-text-10 font-semibold ${t.hairline} ${t.muted}`}>{tag}</span>}
      {dot && <span className="h-2 w-2 shrink-0 rounded-full bg-rose-500" aria-label="Unread" />}
    </MobileButton>
  );
}

function QuickSearchSheet({ tone, entries = [], only, theme, onToggleTheme, onOpenSettings, onClose }: MobileQuickActionsProps & { onClose: () => void }) {
  const app = useApp();
  const { currentUser, currentView, setCurrentView } = app;
  const [query, setQuery] = React.useState('');
  const [cat, setCat] = React.useState('All');
  const listsInstitutes = Boolean(!only && currentUser && canUserAccessView(currentUser, 'institutes'));
  const [institutes, setInstitutes] = React.useState<PublicInstitutionListing[]>([]);
  React.useEffect(() => {
    if (!listsInstitutes) return undefined;
    const demo = demoInstituteListings();
    if (demo) { setInstitutes(demo); return undefined; }
    let live = true;
    // Search still works without the directory, so a failed load only leaves this group out.
    fetchPublicInstitutions().then((res) => { if (live && res.ok && res.data) setInstitutes(res.data.institutions); }).catch(() => undefined);
    return () => { live = false; };
  }, [listsInstitutes]);
  const act = (run: () => void) => () => {
    onClose();
    run();
  };
  const open = (view: AppView) => () => setCurrentView(view);

  const index: QuickSearchEntry[] = [...entries];
  if (!only && currentUser) {
    const named = new Set(entries.map((entry) => entry.title));
    MOBILE_MODULES.filter((module) => module.view !== 'admin-console' && !named.has(module.title) && canUserAccessView(currentUser, module.view)).forEach((module) =>
      index.push({ id: module.view, cat: 'Modules', title: module.title, sub: module.sub, icon: module.icon, onSelect: open(module.view) }),
    );
    if (canUserAccessView(currentUser, 'syllabus')) {
      (app.syllabus || []).forEach((chapter) =>
        index.push({ id: `chapter-${chapter.id}`, cat: 'Chapters', title: chapter.name, sub: `${chapter.subject} · ${chapter.standardClass}`, icon: MapPin, onSelect: open('syllabus') }),
      );
    }
    institutes.forEach((inst) =>
      index.push({ id: `institute-${inst.id}`, cat: 'Institutes', title: inst.name, sub: [inst.type, inst.city].filter(Boolean).join(' · '), icon: Building2, onSelect: () => openInstituteProfile(inst.id, setCurrentView as never) }),
    );
    (app.channels || []).forEach((channel) =>
      index.push({ id: `chat-${channel.id}`, cat: 'Chats', title: channel.title, sub: channel.subtitle || channel.lastMessage || 'Chat', icon: MessageCircle, onSelect: () => { app.setActiveChannelId?.(channel.id); setCurrentView('doubt-chat'); } }),
    );
    if (canUserAccessView(currentUser, 'book-store')) {
      (app.marketplaceItems || []).forEach((item) =>
        index.push({ id: `book-${item.id}`, cat: 'Books', title: item.title, sub: [item.subject, item.price].filter(Boolean).join(' · '), icon: BookOpen, onSelect: open('book-store') }),
      );
    }
  }
  if (currentUser && !only && app.setIsAIAssistantOpen && !NO_ASSISTANT_VIEWS.has(currentView)) {
    index.push({ id: 'mobile-header-ai-mentor', cat: 'Actions', title: 'Ask Connect AI', sub: 'Open the AI mentor', icon: Sparkles, onSelect: () => app.setIsAIAssistantOpen(true) });
  }
  if (onToggleTheme) {
    index.push({ id: 'action-theme', cat: 'Actions', title: `Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`, sub: 'Appearance', icon: theme === 'dark' ? Sun : Moon, onSelect: onToggleTheme });
  }
  if (onOpenSettings) index.push({ id: 'action-settings', cat: 'Actions', title: 'Notification settings', sub: 'Reminders and alerts', icon: Settings, onSelect: onOpenSettings });
  if (app.setIsProfileModalOpen) index.push({ id: 'action-profile', cat: 'Actions', title: 'Profile & settings', sub: 'Your account', icon: UserRound, onSelect: () => app.setIsProfileModalOpen(true) });

  const cats = ['All', ...new Set(index.map((entry) => entry.cat))];
  const needle = query.trim().toLowerCase();
  const matches = index.filter((entry) => (cat === 'All' || entry.cat === cat) && (!needle || `${entry.title} ${entry.sub} ${entry.cat}`.toLowerCase().includes(needle)));
  // "All" shows a taste of each group so sixty chapters cannot bury the chats.
  const taken = new Map<string, number>();
  const shown = matches.filter((entry) => {
    const n = taken.get(entry.cat) || 0;
    taken.set(entry.cat, n + 1);
    return cat === 'All' && entry.cat !== 'Modules' && entry.cat !== 'Actions' ? n < PER_GROUP : n < 60;
  });

  return (
    <MobileSheet tone={tone} title="Quick Search" onClose={onClose}>
      <div className="space-y-3 text-xs">
        <MobileSearch type="search" aria-label="Quick search" placeholder="Search modules, chapters, books, chats..." value={query} onChange={(event) => setQuery(event.target.value)} />
        <MobilePillStrip items={cats.map((name) => ({ id: name, label: name, active: cat === name }))} onSelect={setCat} />
        <div className="space-y-1.5">
          {shown.map((entry) => (
            <ResultRow key={entry.id} id={entry.id === 'mobile-header-ai-mentor' ? entry.id : undefined} tone={tone} icon={entry.icon || Layers} title={entry.title} sub={entry.sub} tag={entry.cat} onClick={act(entry.onSelect)} />
          ))}
          {!shown.length && <p className={`p-6 text-center ${MOBILE_TONES[tone].muted}`}>No matching results found.</p>}
        </div>
      </div>
    </MobileSheet>
  );
}

function AlertsSheet({ tone, onClose, state }: { tone: MobileTone; onClose: () => void; state: ReturnType<typeof useMobileAlerts> }) {
  const app = useApp();
  const { alerts, unread, seen, markRead } = state;
  const [filter, setFilter] = React.useState('All');
  const list = alerts.filter((alert) => filter === 'All' || (filter === 'Unread' ? !seen.has(alert.id) : alert.cat === filter));
  const cats = ['All', 'Unread', ...new Set(alerts.map((alert) => alert.cat))];
  return (
    <MobileSheet tone={tone} title={`Notifications${unread.length ? ` (${unread.length} new)` : ''}`} onClose={onClose}>
      <div className="space-y-3 text-xs">
        <div className="flex items-center justify-between gap-2">
          <MobilePillStrip items={cats.map((name) => ({ id: name, label: name, active: filter === name }))} onSelect={setFilter} />
          {unread.length > 0 && (
            <MobileButton tone={tone} variant="ghost" onClick={() => markRead(alerts.map((alert) => alert.id))} className="shrink-0 !border-0 !bg-transparent !px-1 sc-text-11">Mark all read</MobileButton>
          )}
        </div>
        <div className="space-y-1.5">
          {list.map((alert) => (
            <ResultRow
              key={alert.id}
              tone={tone}
              icon={ALERT_ICON[alert.cat]}
              title={alert.title}
              sub={alert.body}
              dot={!seen.has(alert.id)}
              onClick={() => {
                markRead([alert.id]);
                onClose();
                if (alert.id.startsWith('parent:')) return app.setIsProfileModalOpen?.(true);
                if (alert.channelId) app.setActiveChannelId?.(alert.channelId);
                app.setCurrentView(alert.view);
              }}
            />
          ))}
          {!list.length && <p className={`p-6 text-center ${MOBILE_TONES[tone].muted}`}>{alerts.length ? 'Nothing in this filter.' : 'You are all caught up.'}</p>}
        </div>
      </div>
    </MobileSheet>
  );
}

export function MobileQuickActions(props: MobileQuickActionsProps) {
  const { tone } = props;
  const [sheet, setSheet] = React.useState<'search' | 'alerts' | null>(null);
  const alerts = useMobileAlerts();
  const count = alerts.unread.length;
  return (
    <>
      <MobileIconButton tone={tone} ariaLabel="Quick search" onClick={() => setSheet('search')} className={`!h-8 !w-8 ${MOBILE_TONES[tone].muted}`}>
        <Search size={16} aria-hidden="true" />
      </MobileIconButton>
      <MobileIconButton tone={tone} ariaLabel={count ? `Notifications, ${count} new` : 'Notifications'} onClick={() => setSheet('alerts')} className="relative !h-8 !w-8">
        <Bell size={16} aria-hidden="true" />
        {count > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 sc-text-10 !leading-none font-bold text-[#ffffff]" aria-hidden="true">
            {count > 9 ? '9+' : count}
          </span>
        )}
      </MobileIconButton>
      {sheet === 'search' && <QuickSearchSheet {...props} onClose={() => setSheet(null)} />}
      {sheet === 'alerts' && <AlertsSheet tone={tone} state={alerts} onClose={() => setSheet(null)} />}
    </>
  );
}
