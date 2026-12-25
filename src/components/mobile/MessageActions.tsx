import React from 'react';
import { Check, Copy, MessageCircle } from 'lucide-react';
import { whatsappLink } from '../../lib/parentMessages';
import { MobileButton, type MobileTone } from './MobileLayout';

/** Copy / WhatsApp pair for a message about one child. `phone` opens that parent's chat directly. */
export function MessageActions({ tone, message, about, phone }: { tone: MobileTone; message: string; about: string; phone?: string }) {
  const [state, setState] = React.useState<'idle' | 'copied' | 'failed'>('idle');
  const timer = React.useRef<number | null>(null);
  React.useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current); }, []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setState('copied');
    } catch {
      setState('failed');
    }
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState('idle'), 2500);
  };

  return (
    <div className="flex shrink-0 gap-1.5">
      <MobileButton tone={tone} variant="ghost" className="!px-2.5 sc-text-11" ariaLabel={`Copy message for ${about}`} onClick={() => void copy()}>
        {state === 'copied' ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
        <span aria-live="polite">{state === 'copied' ? 'Copied' : state === 'failed' ? 'Not copied' : 'Copy'}</span>
      </MobileButton>
      <a
        href={whatsappLink(message, phone)}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Open WhatsApp message for ${about}`}
        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#059669]/40 bg-[#059669]/10 px-2.5 py-2 sc-text-11 font-semibold !text-[#047857] no-underline dark:!text-[#6ee7b7]"
      >
        <MessageCircle size={13} aria-hidden="true" /> WhatsApp
      </a>
    </div>
  );
}
