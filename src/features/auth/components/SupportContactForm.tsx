import React, { useState } from 'react';
import { CheckCircle2, Send } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { LEGAL_CONTACT_EMAIL, type LegalLang } from '../../../data/legalContent';
import { useAsyncAction } from '../../../shared/hooks/useAsyncAction';
import { useFormDraft } from '../../../shared/hooks/useFormDraft';
import { submitSupportTicket } from '../api/authApi';
import {
  contactSupportSchema,
  validateWithSchema,
  type ContactSupportInput,
} from '../validation';

const INITIAL_SUPPORT_DRAFT: ContactSupportInput = {
  name: '',
  email: '',
  category: 'account',
  message: '',
};

export const SupportContactForm: React.FC<{ lang?: LegalLang }> = ({ lang = 'en' }) => {
  const {
    values: supportDraft,
    updateField,
    clearDraft,
    hasRestoredDraft,
  } = useFormDraft<ContactSupportInput>('contact_support', INITIAL_SUPPORT_DRAFT);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isTicketSent, setIsTicketSent] = useState(false);

  const {
    run: submitTicketWithLock,
    loading: isSubmittingTicket,
    error: submitError,
    clearError,
  } = useAsyncAction(async () => {
    const validationOutcome = validateWithSchema(contactSupportSchema, supportDraft);
    if (!validationOutcome.ok || !validationOutcome.data) {
      setFieldErrors(validationOutcome.fieldErrors);
      return;
    }
    setFieldErrors({});

    const ticketResponse = await submitSupportTicket(validationOutcome.data);
    if (!ticketResponse.ok) {
      throw new Error(ticketResponse.error);
    }

    clearDraft();
    setIsTicketSent(true);
  });

  const isHindiLocale = lang === 'hi';

  function handleSupportSubmit(formEvent: React.FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    clearError();
    void submitTicketWithLock();
  }

  if (isTicketSent) {
    return (
      <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-5 space-y-3">
        <div className="flex items-center gap-2 text-emerald-300 font-bold text-sm">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {isHindiLocale ? 'आपका संदेश भेज दिया गया है।' : 'Your message has been sent.'}
          </span>
        </div>
        <p className="text-xs text-slate-300">
          {isHindiLocale
            ? 'हमारी सहायता टीम जल्द ही आपके ईमेल पर उत्तर देगी।'
            : 'Our support team will reply to your email address shortly.'}
        </p>
        <Button variant="secondary" onClick={() => setIsTicketSent(false)}>
          {isHindiLocale ? 'नया संदेश भेजें' : 'Send another message'}
        </Button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSupportSubmit}
      noValidate
      className="rounded-xl border border-slate-800 bg-slate-900 p-4 sm:p-5 space-y-3.5"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-white">
          {isHindiLocale ? 'सहायता टीम को संदेश लिखें' : 'Send a direct support message'}
        </h2>
        {hasRestoredDraft ? (
          <span className="text-xs text-slate-400">
            {isHindiLocale ? 'ड्राफ़्ट सुरक्षित है' : 'Draft restored'}
          </span>
        ) : null}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block space-y-1">
          <span className="text-xs font-semibold text-slate-300">
            {isHindiLocale ? 'आपका नाम' : 'Your name'}
          </span>
          <input
            type="text"
            value={supportDraft.name}
            disabled={isSubmittingTicket}
            onChange={(e) => updateField('name', e.target.value)}
            placeholder={isHindiLocale ? 'पूरा नाम' : 'Full name'}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-blue-500 focus:outline-none disabled:opacity-60"
          />
          {fieldErrors.name ? (
            <span className="text-xs text-rose-400">{fieldErrors.name}</span>
          ) : null}
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-semibold text-slate-300">
            {isHindiLocale ? 'ईमेल पता' : 'Email address'}
          </span>
          <input
            type="email"
            value={supportDraft.email}
            disabled={isSubmittingTicket}
            onChange={(e) => updateField('email', e.target.value)}
            placeholder={`you@example.com (${LEGAL_CONTACT_EMAIL})`}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-blue-500 focus:outline-none disabled:opacity-60"
          />
          {fieldErrors.email ? (
            <span className="text-xs text-rose-400">{fieldErrors.email}</span>
          ) : null}
        </label>
      </div>

      <label className="block space-y-1">
        <span className="text-xs font-semibold text-slate-300">
          {isHindiLocale ? 'विषय' : 'Topic'}
        </span>
        <select
          value={supportDraft.category}
          disabled={isSubmittingTicket}
          onChange={(e) =>
            updateField('category', e.target.value as ContactSupportInput['category'])
          }
          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-blue-500 focus:outline-none disabled:opacity-60"
        >
          <option value="account">
            {isHindiLocale ? 'खाता और साइन-इन' : 'Account & Sign-in'}
          </option>
          <option value="billing">
            {isHindiLocale ? 'भुगतान और रसीद' : 'Billing & Receipts'}
          </option>
          <option value="academic">
            {isHindiLocale ? 'मॉक टेस्ट और अध्ययन सामग्री' : 'Mock Tests & Study Material'}
          </option>
          <option value="institution">
            {isHindiLocale ? 'संस्थान और बैच' : 'Institution & Batches'}
          </option>
          <option value="other">{isHindiLocale ? 'अन्य सहायता' : 'Other Support'}</option>
        </select>
      </label>

      <label className="block space-y-1">
        <span className="text-xs font-semibold text-slate-300">
          {isHindiLocale ? 'विवरण' : 'How can we help?'}
        </span>
        <textarea
          rows={3}
          value={supportDraft.message}
          disabled={isSubmittingTicket}
          onChange={(e) => updateField('message', e.target.value)}
          placeholder={
            isHindiLocale
              ? 'अपनी समस्या लिखें...'
              : 'Describe what happened so we can help quickly...'
          }
          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-blue-500 focus:outline-none disabled:opacity-60"
        />
        {fieldErrors.message ? (
          <span className="text-xs text-rose-400">{fieldErrors.message}</span>
        ) : null}
      </label>

      {submitError ? <p className="text-xs text-rose-400">{submitError}</p> : null}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <Button variant="ghost" onClick={clearDraft} disabled={isSubmittingTicket}>
          {isHindiLocale ? 'फ़ॉर्म साफ़ करें' : 'Clear draft'}
        </Button>
        <Button variant="primary" type="submit" loading={isSubmittingTicket}>
          <Send className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            {isSubmittingTicket
              ? isHindiLocale
                ? 'भेजा जा रहा है…'
                : 'Sending…'
              : isHindiLocale
                ? 'संदेश भेजें'
                : 'Send message'}
          </span>
        </Button>
      </div>
    </form>
  );
};

export const ContactSupportForm = SupportContactForm;
