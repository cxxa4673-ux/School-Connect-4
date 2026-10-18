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
          ? 'form-warn scroll-mt-24'
          : 'card-desk scroll-mt-24'
      }
    >
      <h2
        className={
          isDisclaimer
            ? 'flex items-start gap-2 text-base font-semibold text-[var(--warn-ink)]'
            : 'text-base font-semibold text-[var(--ink)]'
        }
      >
        {isDisclaimer && <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--warn-ink)]" aria-hidden="true" />}
        {section.h}
      </h2>

      {section.p?.map((para, i) => (
        <p key={i} className="mt-2 text-xs leading-relaxed text-[var(--ink-2)]">
          {para}
        </p>
      ))}

      {section.b && (
        <ul className="mt-2 space-y-1.5">
          {section.b.map((item, i) => (
            <li key={i} className="flex gap-2 text-xs leading-relaxed text-[var(--ink-2)]">
              <CheckCircle2
                className={
                  isDisclaimer
                    ? 'mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--warn-ink)]'
                    : 'mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--brand-ink)]'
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
              ? 'mt-3 rounded-[10px] p-2.5 text-xs leading-relaxed text-[var(--warn-ink)]'
              : 'inset-panel mt-3 p-2.5 text-xs leading-relaxed text-[var(--ink-2)]'
          }
        >
          {section.note}
        </p>
      )}
    </section>
  );
};

export const LegalPage: React.FC<LegalProps> = ({ kind }) => {
  const { setCurrentView, isAuthenticated, currentUser } = useApp();
  const [lang, setLang] = useState<LegalLang>(readStoredLang);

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

  return (
    <div className="mx-auto max-w-3xl space-y-5 pb-12">
      <button
        type="button"
        className="btn btn-quiet btn-sm"
        onClick={back}
      >
        <ArrowLeft className="ic" aria-hidden="true" /> {backLabel}
      </button>

      {/* Header ------------------------------------------------------------ */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="chip chip-quiet flex h-11 w-11 items-center justify-center">
            <Icon className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h1 className="card-title text-[var(--ink)]">{doc.title}</h1>
            <p className="gb-note">
              School-Connect · {KIND_LABEL[kind][lang]}
            </p>
          </div>
        </div>

        {/* Language toggle: English | हिंदी. Uses the shared Button primitive
            (stateful for the selected tab) — the button-vocabulary ratchet
            forbids raw <button> outside the ui primitives. */}
        <div role="group" aria-label={toggleLabel} className="flex items-center gap-2">
          <Languages className="ic text-[var(--muted)]" aria-hidden="true" />
          <div className="seg seg-sm">
            {LEGAL_LANGS.map((option) => {
              const active = option.id === lang;
              return (
                <button
                  key={option.id}
                  type="button"
                  className="seg-btn"
                  onClick={() => chooseLang(option.id)}
                  aria-pressed={active}
                  aria-label={option.aria}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Tagline + intro ---------------------------------------------------- */}
      <div className="inset-panel p-4">
        <p className="text-xs font-semibold text-[var(--brand-ink)]">{doc.tagline}</p>
        {doc.intro && <p className="gb-note mt-1.5">{doc.intro}</p>}
      </div>

      {/* Contact page: make the one support address impossible to miss. ------- */}
      {kind === 'contact' && (
        <div className="inset-panel p-4">
          <p className="card-eyebrow mb-0">
            {lang === 'hi' ? 'सहायता email' : 'Support email'}
          </p>
          <a
            href={`mailto:${LEGAL_CONTACT_EMAIL}`}
            className="mt-1 inline-block break-all text-lg font-semibold text-[var(--brand-ink)] underline underline-offset-4"
          >
            {LEGAL_CONTACT_EMAIL}
          </a>
          <p className="gb-note mt-1.5">
            {lang === 'hi'
              ? 'नीचे दिए subject line चुनें, ताकि आपका message सही team तक जल्दी पहुँचे।'
              : 'Use one of the subject lines below so your message reaches the right team quickly.'}
          </p>
        </div>
      )}

      {/* Contents ----------------------------------------------------------- */}
      <nav aria-label={contentsLabel} className="card-desk">
        <h2 className="card-eyebrow mb-0">{contentsLabel}</h2>
        <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
          {doc.sections.map((section) => (
            <li key={section.id}>
              <a
                href={`#legal-${doc.id}-${section.id}`}
                className={
                  section.kind === 'disclaimer'
                    ? 'text-xs text-[var(--warn-ink)] hover:underline'
                    : 'text-xs text-[var(--brand-ink)] hover:underline'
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

      {/* Footer ------------------------------------------------------------- */}
      <div className="card-desk text-center">
        <p className="gb-note">
          {updatedLabel}: <time dateTime={doc.updatedISO}>{doc.updatedLabel}</time> · School-Connect
        </p>
        <p className="gb-note mt-1.5">
          {contactLabel}{' '}
          <a
            href={`mailto:${LEGAL_CONTACT_EMAIL}`}
            className="font-semibold text-[var(--brand-ink)] underline underline-offset-2"
          >
            {LEGAL_CONTACT_EMAIL}
          </a>
        </p>
      </div>
    </div>
  );
};
