/** The phone design's bottom sheet: title bar, close button, scrolling body. */
import React from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { AccessibleDialog } from '../ui/AccessibleDialog';
import { MOBILE_TONES, MobileIconButton, MobileToneContext, type MobileTone } from './MobileLayout';

export function MobileSheet({ tone, title, onClose, children }: { tone: MobileTone; title: string; onClose: () => void; children: React.ReactNode }) {
  const t = MOBILE_TONES[tone];
  // The topbar has a backdrop filter, which would trap a fixed child inside it.
  return createPortal(
    <div data-mobile-chrome="" data-mobile-tone={tone} className="fixed inset-0 z-[70] flex items-end justify-center md:hidden">
      <div className="absolute inset-0 bg-black/70" onClick={onClose} aria-hidden="true" />
      <AccessibleDialog
        onClose={onClose}
        aria-label={title}
        className={`sc-mob-sheet relative flex max-h-[86dvh] w-full flex-col p-4 outline-none ${t.card} ${t.text}`}
      >
        <div className={`flex items-center justify-between gap-2 border-b pb-2.5 ${t.hairline}`}>
          <h2 className="truncate text-sm font-bold">{title}</h2>
          <MobileIconButton tone={tone} ariaLabel="Close" onClick={onClose} className="!h-7 !w-7 !rounded-lg">
            <X size={16} />
          </MobileIconButton>
        </div>
        <div className="mt-3 min-h-0 [scrollbar-width:none] flex-1 overflow-y-auto pb-2">
          <MobileToneContext.Provider value={tone}>{children}</MobileToneContext.Provider>
        </div>
      </AccessibleDialog>
    </div>,
    document.body,
  );
}
