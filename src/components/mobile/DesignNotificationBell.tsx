/**
 * Header bell + bottom sheet from the modular mobile design.
 * The list is the account's real platform inbox; "read" is remembered per
 * account on this device.
 */
import React from 'react';
import { createPortal } from 'react-dom';
import { Bell, Settings, X } from 'lucide-react';
import { useOptionalApp } from '../../context/AppContext';
import { useEscapeClose } from '../../lib/useEscapeClose';
import { fetchMyPlatformNotifications, type PlatformNotification } from '../../services/platformNotificationService';
import { MobileButton, MobileIconButton, MOBILE_TONES, type MobileTone } from './MobileLayout';

const LOOKBACK_MS = 30 * 24 * 60 * 60 * 1000;

const readKey = (userId: string) => `sc_bell_read_${userId.replace(/[^\w-]/g, '')}`;

function loadRead(userId: string): string[] {
  try {
    const value = JSON.parse(localStorage.getItem(readKey(userId)) || '[]');
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export function DesignNotificationBell({ tone, onOpenSettings }: { tone: MobileTone; onOpenSettings?: () => void }) {
  const user = useOptionalApp()?.currentUser;
  const [open, setOpen] = React.useState(false);
  const [items, setItems] = React.useState<PlatformNotification[]>([]);
  const [read, setRead] = React.useState<string[]>([]);
  const [failed, setFailed] = React.useState(false);
  useEscapeClose(open, () => setOpen(false));

  const load = React.useCallback(async () => {
    if (!user?.id) return;
    try {
      const result = await fetchMyPlatformNotifications(new Date(Date.now() - LOOKBACK_MS).toISOString(), {
        id: user.id,
        email: user.email,
        role: user.role,
      });
      setFailed(!result.ok);
      if (result.ok && result.data) setItems(result.data.notifications);
    } catch {
      setFailed(true);
    }
  }, [user?.id, user?.email, user?.role]);

  React.useEffect(() => {
    setItems([]);
    setRead(user?.id ? loadRead(user.id) : []);
    void load();
  }, [user?.id, load]);

  const unread = items.filter((n) => !read.includes(n.id)).length;
  const t = MOBILE_TONES[tone];

  const markAll = () => {
    const ids = items.map((n) => n.id);
    setRead(ids);
    try {
      if (user?.id) localStorage.setItem(readKey(user.id), JSON.stringify(ids));
    } catch {
      /* storage unavailable — the badge returns on the next visit */
    }
  };

  return (
    <>
      <MobileIconButton
        tone={tone}
        ariaLabel={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        onClick={() => {
          setOpen(true);
          void load();
        }}
        className="relative"
      >
        <Bell size={16} />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 sc-text-10 font-bold text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </MobileIconButton>
      {open &&
        createPortal(
          // A portal: the sticky header's backdrop-filter would otherwise trap
          // this `fixed` layer inside the header box.
          <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/60 p-3 md:hidden" onClick={() => setOpen(false)}>
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Notifications"
              onClick={(e) => e.stopPropagation()}
              className={`sc-sheet-up w-full max-w-md space-y-3 p-4 text-xs ${t.card} ${t.text}`}
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold">Notifications ({unread} new)</h2>
                <div className="flex items-center gap-1.5">
                  <MobileButton tone={tone} variant="ghost" onClick={markAll} disabled={!unread}>
                    Mark all read
                  </MobileButton>
                  {onOpenSettings && (
                    <MobileIconButton
                      tone={tone}
                      ariaLabel="Notification settings"
                      onClick={() => {
                        setOpen(false);
                        onOpenSettings();
                      }}
                    >
                      <Settings size={15} />
                    </MobileIconButton>
                  )}
                  <MobileIconButton tone={tone} ariaLabel="Close notifications" onClick={() => setOpen(false)}>
                    <X size={15} />
                  </MobileIconButton>
                </div>
              </div>
              <div className="max-h-[50dvh] space-y-2 overflow-y-auto">
                {items.length === 0 ? (
                  <p className={`py-4 text-center ${t.muted}`}>
                    {failed ? 'Notifications could not be loaded. Please try again.' : 'No notifications yet.'}
                  </p>
                ) : (
                  items.map((n) => (
                    <div key={n.id} className={`p-2.5 ${t.cardSoft}`}>
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-bold">{n.title}</div>
                        <span className={`shrink-0 sc-text-10 ${t.muted}`}>
                          {new Date(n.created_at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
                        </span>
                      </div>
                      <div className={t.muted}>{n.body}</div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
