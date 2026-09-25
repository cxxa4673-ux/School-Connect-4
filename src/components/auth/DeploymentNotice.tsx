import React from 'react';
import { AlertTriangle } from 'lucide-react';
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
 */
export const DeploymentNotice: React.FC = () => {
  if (!isBackendMissing()) return null;

  const productionUrl = getProductionAppUrl();
  const elsewhere = isOnForeignOrigin();

  return (
    <div
      role="alert"
      className="p-3 bg-amber-500/10 border border-amber-500/40 text-amber-100 rounded-xl text-xs space-y-1.5"
    >
      <div className="flex items-start gap-2">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-px text-amber-400" />
        <span className="font-bold">Ye login page purane address par khula hai</span>
      </div>
      <p className="leading-relaxed text-amber-100/90">
        Is address par app ka login server nahi chal raha, isliye email ya mobile ka code yahan se
        bhej nahi sakte — chahe kitni baar “Send code” dabaiye.
      </p>
      {elsewhere && (
        <p className="leading-relaxed text-amber-100/90">
          App ka latest link kholein:{' '}
          <a
            href={productionUrl}
            className="font-semibold text-amber-200 underline break-all"
            rel="noreferrer"
          >
            {productionUrl.replace(/^https?:\/\//, '')}
          </a>
        </p>
      )}
    </div>
  );
};
