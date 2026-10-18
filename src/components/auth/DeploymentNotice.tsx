import React from 'react';
import { AlertTriangle, ExternalLink } from 'lucide-react';
import { isBackendMissing } from '../../lib/config';
import { getProductionAppUrl, isOnForeignOrigin } from '../../lib/appUrl';

/**
 * "Is page par login server nahi hai" — the one deployment failure a visitor
 * cannot work around, said out loud.
 *
 * WHY IT EXISTS (the 2026-09-12 incident, still the shape of every
 * "OTP aa hi nahi raha" report that is not a provider problem):
 * This repository's GitHub repo deploys to ONE Vercel project, but the same app
 * also lives on older/stale project URLs (and in Google's index) where no
 * backend is attached — every code-sending route 404s there. The app used to
 * boot into local mode silently: a normal-looking login card, a send button,
 * and a code that could never arrive, because nothing on that host can send one.
 *
 * The boot probe (`loadRuntimeConfig`) treats a 404 from the app's own config
 * endpoint as a VERDICT, not a hiccup, and sets that flag. This component is the
 * visitor-facing half of it: it renders ONLY for that verdict (never for a
 * transient network failure — those are recoverable and say nothing about the
 * deployment), names the problem in plain words, and points at the real
 * address when the visitor is not already on it.
 *
 * Copy rules (pinned by devTextHidden.test.tsx): no env-var names, no vendor
 * names, no endpoint paths — just what happened and what to do next.
 *
 * 2026-10-02: the sentence now names ALL THREE doors. The report behind this
 * change was "Gmail, number aur Google — teeno se login nahi ho raha", filed
 * against the stale project URL. The old copy mentioned only "email ya mobile
 * ka code", so a visitor who tried Google first had no way to know that button
 * was dead for the same reason, and kept retrying it.
 */
export const DeploymentNotice: React.FC = () => {
  if (!isBackendMissing()) return null;

  const productionUrl = getProductionAppUrl();
  const elsewhere = isOnForeignOrigin();

  return (
    <div
      role="alert"
      className="p-3.5 bg-[var(--warn-soft)] border border-[var(--warn-ink)]/40 text-[var(--warn-ink)] rounded-xl text-xs space-y-2"
    >
      <div className="flex items-start gap-2">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-px text-[var(--warn-ink)]" />
        <span className="font-bold">Ye login page purane address par khula hai</span>
      </div>
      <p className="leading-relaxed text-[var(--warn-ink)]">
        Is address par app ka login server nahi chal raha, isliye yahan Gmail, mobile number aur
        Google — teeno se login kaam nahi karega. “Send code” dabane par bhi code kabhi nahi aayega,
        aur Google ke baad wapas isi page par le aayega.
      </p>
      {elsewhere && (
        <>
          <p className="leading-relaxed text-[var(--warn-ink)]">
            Sahi address par teeno methods chal rahe hain — app wahan kholein:
          </p>
          {/* ONE link on purpose (deploymentNotice.test.tsx asserts exactly one,
              labelled with the host) and nothing else clickable in this card. */}
          <a
            href={productionUrl}
            className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-transparent bg-[var(--warn-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--warn-ink)] transition-colors hover:bg-[var(--warn-soft)]"
            rel="noreferrer"
          >
            {productionUrl.replace(/^https?:\/\//, '')}
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </>
      )}
    </div>
  );
};
