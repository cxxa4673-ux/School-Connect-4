import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  FileText,
  IndianRupee,
  Languages,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { useIsMobilePortal } from './studentMobile/useIsMobilePortal';
import './studentMobilePortal.css';
import { ContactSupportForm } from '../features/ContactSupportForm';
import { AnalyticsPreferences } from '../../shared/components/AnalyticsPreferences';
import { LEGAL_VIEW_FOR_DOC } from '../../data/legalMeta';
import {
  LEGAL_CONTACT_EMAIL,
  LEGAL_LANGS,
  LEGAL_LANG_STORAGE_KEY,
  getLegalDoc,
  type LegalDocId,
  type LegalLang,
  type LegalSection,
} from '../../data/legalContent';

interface LegalProps {
  kind: LegalDocId;
}

/**
 * Renders one legal page (Privacy, Terms, Contact, Refund) in English or Hindi.
 *
 * The copy itself lives in `src/data/legalContent*.ts` — this file only lays it
 * out, so nobody has to touch JSX to change a sentence, and both languages
 * always render the same sections in the same order.
 *
 * Pages are reachable while signed out too (App.tsx renders them for guests),
 * which is why the back button falls back to the sign-in screen.
 */

const ICONS: Record<LegalDocId, React.ElementType> = {
  privacy: ShieldCheck,
  terms: FileText,
  contact: Mail,
  refund: IndianRupee,
};

/** Shown under the heading to make the four pages easy to tell apart. */
const KIND_LABEL: Record<LegalDocId, { en: string; hi: string }> = {
  privacy: { en: 'Privacy', hi: 'गोपनीयता' },
  terms: { en: 'Terms', hi: 'नियम' },
  contact: { en: 'Support', hi: 'सहायता' },
  refund: { en: 'Refunds', hi: 'रिफंड' },
};

function readStoredLang(): LegalLang {
  try {
    const raw = localStorage.getItem(LEGAL_LANG_STORAGE_KEY);
    if (raw === 'hi' || raw === 'en') return raw;
  } catch {
    /* private mode / storage disabled — fall back to English */
  }
  return 'en';
}

const LegalSectionBlock: React.FC<{
  docId: LegalDocId;
  section: LegalSection;
}> = ({ docId, section }) => {
  const isDisclaimer = section.kind === 'disclaimer';
  return (
    <section
      id={`legal-${docId}-${section.id}`}
      className={
        isDisclaimer
          ? 'scroll-mt-24 rounded-xl border border-amber-500/30 bg-amber-950/20 p-4 sm:p-5'
          : 'scroll-mt-24 rounded-xl border border-slate-800 bg-slate-900 p-4 sm:p-5'
      }
    >
      <h2
        className={
          isDisclaimer
            ? 'flex items-start gap-2 text-sm font-bold text-amber-200'
            : 'text-sm font-bold text-white'
        }
      >
        {isDisclaimer && <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />}
        {section.h}
      </h2>

      {section.p?.map((para, i) => (
        <p key={i} className="mt-2 text-xs leading-relaxed text-slate-300">
          {para}
        </p>
      ))}

      {section.b && (
        <ul className="mt-2 space-y-1.5">
          {section.b.map((item, i) => (
            <li key={i} className="flex gap-2 text-xs leading-relaxed text-slate-300">
              <CheckCircle2
                className={
                  isDisclaimer
                    ? 'mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400'
                    : 'mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-400'
                }
                aria-hidden="true"
              />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      )}

      {section.note && (
        <p
          className={
            isDisclaimer
              ? 'mt-3 rounded-lg border border-amber-500/20 bg-amber-950/30 p-2.5 text-xs leading-relaxed text-amber-100'
              : 'mt-3 rounded-lg border border-blue-500/20 bg-blue-950/30 p-2.5 text-xs leading-relaxed text-blue-100'
          }
        >
          {section.note}
        </p>
      )}
    </section>
  );
};

/**
 * The legal pages on a phone.
 *
 * There is no supplied design for the four legal documents, so this is the
 * phone layout written to the STUDENT phone theme (the cream/blue `smp-*`
 * tokens in `studentMobilePortal.css`) — the one palette a student sees on
 * every other screen. The desktop page was a dark slate column: opening
 * Privacy from the phone drawer dropped the reader into a different product.
 *
 * What it keeps from the desktop page, because it is the actual content:
 * the language switch (English / हिंदी), the document text and its section
 * anchors, the support address, the contact form on Contact, and the
 * analytics preferences on Privacy. What it adds is the phone shape: a sticky
 * back bar, the four documents as a switcher so a reader never has to go back
 * to the drawer, and one column of readable type.
 */
const LegalPhonePage: React.FC<{
  kind: LegalDocId;
  lang: LegalLang;
  onLang: (next: LegalLang) => void;
  onBack: () => void;
  onOpenDoc: (doc: LegalDocId) => void;
}> = ({ kind, lang, onLang, onBack, onOpenDoc }) => {
  const doc = useMemo(() => getLegalDoc(kind, lang), [kind, lang]);
  const Icon = ICONS[kind];
  const contentsLabel = lang === 'hi' ? 'इस page में क्या है' : 'On this page';
  const updatedLabel = lang === 'hi' ? 'आखिरी बार अपडेट' : 'Last updated';
  const contactLabel = lang === 'hi' ? 'कोई सवाल? हमें लिखें' : 'Questions? Write to us';
  const backLabel = lang === 'hi' ? 'वापस' : 'Back';

  return (
    <div className="smp min-h-dvh w-full" data-smp-mobile>
      <header className="smp-topbar">
        <Button
          type="button"
          variant="ghost"
          className="smp-btn smp-btn--ghost smp-btn--sm"
          onClick={onBack}
          aria-label={backLabel}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{backLabel}</span>
        </Button>
        <h1 className="min-w-0 flex-1 truncate text-sm font-bold text-smp-ink">{doc.title}</h1>
        <div role="group" aria-label={lang === 'hi' ? 'भाषा' : 'Language'} className="flex items-center gap-1">
          {LEGAL_LANGS.map((option) => {
            const active = option.id === lang;
            return (
              <Button
                key={option.id}
                variant={active ? 'primary' : 'ghost'}
                size="sm"
                stateful={active}
                onClick={() => onLang(option.id)}
                aria-pressed={active}
                aria-label={option.aria}
              >
                {option.label}
              </Button>
            );
          })}
        </div>
      </header>

      <div className="space-y-3 px-4 pb-10 pt-3">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 flex-none place-items-center rounded-xl bg-smp-brand-tint">
            <Icon className="h-5 w-5 text-smp-brand" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-smp-ink">{doc.title}</h2>
            <p className="text-xs text-smp-ink3">
              School-Connect · {KIND_LABEL[kind][lang]}
            </p>
          </div>
        </div>

        <div className="smp-card bg-smp-brand-tint p-3">
          <p className="text-xs font-semibold text-smp-brand">{doc.tagline}</p>
          {doc.intro && <p className="mt-1 text-xs leading-relaxed text-smp-ink2">{doc.intro}</p>}
        </div>

        {/* The four documents, as a phone switcher. */}
        <nav aria-label={lang === 'hi' ? 'दस्तावेज़' : 'Documents'} className="grid grid-cols-2 gap-2">
          {(['privacy', 'terms', 'contact', 'refund'] as LegalDocId[]).map((id) => {
            const active = id === kind;
            return (
              <Button
                key={id}
                type="button"
                variant={active ? 'primary' : 'secondary'}
                className="smp-btn smp-btn--block"
                stateful={active}
                aria-current={active ? 'page' : undefined}
                onClick={() => onOpenDoc(id)}
              >
                {KIND_LABEL[id][lang]}
              </Button>
            );
          })}
        </nav>

        {kind === 'contact' && (
          <div className="smp-card p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-smp-ink4">
              {lang === 'hi' ? 'सहायता email' : 'Support email'}
            </p>
            <a
              href={`mailto:${LEGAL_CONTACT_EMAIL}`}
              className="mt-1 inline-block break-all text-base font-bold text-smp-brand underline underline-offset-4"
            >
              {LEGAL_CONTACT_EMAIL}
            </a>
          </div>
        )}

        {kind === 'privacy' && <AnalyticsPreferences lang={lang} />}

        <nav aria-label={contentsLabel} className="smp-card p-3">
          <h3 className="text-xs font-bold uppercase tracking-wide text-smp-ink4">{contentsLabel}</h3>
          <ul className="mt-2 space-y-1.5">
            {doc.sections.map((section) => (
              <li key={section.id}>
                <a
                  href={`#legal-${doc.id}-${section.id}`}
                  className={`block text-xs ${
                    section.kind === 'disclaimer' ? 'text-smp-amber' : 'text-smp-ink2'
                  }`}
                >
                  {section.h}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="space-y-3">
          {doc.sections.map((section) => (
            <LegalSectionBlock key={section.id} docId={doc.id} section={section} />
          ))}
        </div>

        {doc.id === 'contact' ? <ContactSupportForm lang={lang} /> : null}

        <div className="smp-card p-3 text-center">
          <p className="text-xs text-smp-ink3">
            {updatedLabel}: <time dateTime={doc.updatedISO}>{doc.updatedLabel}</time> · School-Connect
          </p>
          <p className="mt-1.5 text-xs text-smp-ink3">
            {contactLabel}{' '}
            <a href={`mailto:${LEGAL_CONTACT_EMAIL}`} className="font-semibold text-smp-brand underline underline-offset-2">
              {LEGAL_CONTACT_EMAIL}
            </a>
          </p>
        </div>
      </div>
    </div>
  );
};

export const LegalPage: React.FC<LegalProps> = ({ kind }) => {
  const { setCurrentView, isAuthenticated, currentUser } = useApp();
  const [lang, setLang] = useState<LegalLang>(readStoredLang);
  /** Phone branch: the legal pages have no supplied design, so they get the
   * student phone theme below 768px (see `LegalPhonePage`). */
  const isPhone = useIsMobilePortal();

  const doc = useMemo(() => getLegalDoc(kind, lang), [kind, lang]);
  const Icon = ICONS[kind];

  // Changing the page should start at the top — the previous page may have been
  // scrolled halfway down when the next one opens.
  useEffect(() => {
    try {
      window.scrollTo({ top: 0, behavior: 'auto' });
    } catch {
      /* ignore — jsdom and very old browsers */
    }
  }, [kind]);

  // Tell assistive tech (and the font stack) which language the page is in.
  // The app shell itself is English, so the attribute is restored on leaving —
  // and React runs this cleanup before re-running the effect when the reader
  // switches language, so the captured `previous` stays 'en'.
  useEffect(() => {
    const root = document.documentElement;
    const previous = root.lang;
    root.lang = lang;
    return () => {
      root.lang = previous;
    };
  }, [lang]);

  const chooseLang = (next: LegalLang) => {
    setLang(next);
    try {
      localStorage.setItem(LEGAL_LANG_STORAGE_KEY, next);
    } catch {
      /* storage disabled — the choice simply does not persist */
    }
  };

  const back = () =>
    setCurrentView(
      !isAuthenticated || !currentUser
        ? 'dashboard'
        : currentUser.role === 'parent'
        ? 'parent-mirror'
        : currentUser.role === 'teacher'
        ? 'teacher-portal'
        : currentUser.role === 'institution_admin'
        ? 'institution-portal'
        : 'dashboard'
    );

  const contentsLabel = lang === 'hi' ? 'इस page में क्या है' : 'On this page';
  const updatedLabel = lang === 'hi' ? 'आखिरी बार अपडेट' : 'Last updated';
  const contactLabel = lang === 'hi' ? 'कोई सवाल? हमें लिखें' : 'Questions? Write to us';
  const toggleLabel = lang === 'hi' ? 'भाषा' : 'Language';
  const backLabel =
    lang === 'hi'
      ? isAuthenticated
        ? 'Dashboard पर वापस'
        : 'Sign in पर वापस'
      : isAuthenticated
      ? 'Back to dashboard'
      : 'Back to sign in';

  if (isPhone) {
    return (
      <LegalPhonePage
        kind={kind}
        lang={lang}
        onLang={chooseLang}
        onBack={back}
        onOpenDoc={(next) => setCurrentView(LEGAL_VIEW_FOR_DOC[next] as Parameters<typeof setCurrentView>[0])}
      />
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5 pb-12">
      <Button variant="ghost" onClick={back} className="flex items-center gap-2 text-xs text-slate-400 transition hover:text-white">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> {backLabel}
      </Button>

      {/* Header ------------------------------------------------------------ */}
      <div className="shared-legal-header flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-blue-500/30 bg-blue-600/20">
            <Icon className="h-6 w-6 text-blue-400" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">{doc.title}</h1>
            <p className="text-xs text-slate-400">
              School-Connect · {KIND_LABEL[kind][lang]}
            </p>
          </div>
        </div>

        {/* Language toggle: English | हिंदी. Uses the shared Button primitive
            (stateful for the selected tab) — the button-vocabulary ratchet
            forbids raw <button> outside the ui primitives. */}
        <div role="group" aria-label={toggleLabel} className="flex items-center gap-1">
          <Languages className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
          {LEGAL_LANGS.map((option) => {
            const active = option.id === lang;
            return (
              <Button
                key={option.id}
                variant={active ? 'primary' : 'ghost'}
                size="sm"
                stateful={active}
                onClick={() => chooseLang(option.id)}
                aria-pressed={active}
                aria-label={option.aria}
              >
                {option.label}
              </Button>
            );
          })}
        </div>
      </div>

      {/* Tagline + intro ---------------------------------------------------- */}
      <div className="rounded-xl border border-blue-500/20 bg-blue-600/10 p-4">
        <p className="text-xs font-semibold text-blue-200">{doc.tagline}</p>
        {doc.intro && <p className="mt-1.5 text-xs leading-relaxed text-blue-100/80">{doc.intro}</p>}
      </div>

      {/* Contact page: make the one support address impossible to miss. ------- */}
      {kind === 'contact' && (
        <div className="rounded-xl border border-blue-500/20 bg-blue-600/10 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-blue-300">
            {lang === 'hi' ? 'सहायता email' : 'Support email'}
          </p>
          <a
            href={`mailto:${LEGAL_CONTACT_EMAIL}`}
            className="mt-1 inline-block break-all text-lg font-bold text-white underline decoration-blue-500/40 underline-offset-4 transition hover:text-blue-200"
          >
            {LEGAL_CONTACT_EMAIL}
          </a>
          <p className="mt-1.5 text-xs leading-relaxed text-blue-100/80">
            {lang === 'hi'
              ? 'नीचे दिए subject line चुनें, ताकि आपका message सही team तक जल्दी पहुँचे।'
              : 'Use one of the subject lines below so your message reaches the right team quickly.'}
          </p>
        </div>
      )}

      {kind === 'privacy' && <AnalyticsPreferences lang={lang} />}

      {/* Contents ----------------------------------------------------------- */}
      <nav aria-label={contentsLabel} className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
        <h2 className="text-xs font-bold uppercase tracking-wide text-slate-400">{contentsLabel}</h2>
        <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
          {doc.sections.map((section) => (
            <li key={section.id}>
              <a
                href={`#legal-${doc.id}-${section.id}`}
                className={
                  section.kind === 'disclaimer'
                    ? 'text-xs text-amber-300/90 transition hover:text-amber-200'
                    : 'text-xs text-slate-400 transition hover:text-blue-300'
                }
              >
                {section.h}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      {/* Sections ----------------------------------------------------------- */}
      <div className="space-y-3">
        {doc.sections.map((section) => (
          <LegalSectionBlock key={section.id} docId={doc.id} section={section} />
        ))}
      </div>

      {doc.id === 'contact' ? <ContactSupportForm lang={lang} /> : null}

      {/* Footer ------------------------------------------------------------- */}
      <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 text-center">
        <p className="text-xs text-slate-400">
          {updatedLabel}: <time dateTime={doc.updatedISO}>{doc.updatedLabel}</time> · School-Connect
        </p>
        <p className="mt-1.5 text-xs text-slate-400">
          {contactLabel}{' '}
          <a
            href={`mailto:${LEGAL_CONTACT_EMAIL}`}
            className="font-semibold text-blue-300 underline decoration-blue-500/40 underline-offset-2 transition hover:text-blue-200"
          >
            {LEGAL_CONTACT_EMAIL}
          </a>
        </p>
      </div>
    </div>
  );
};
