import React from 'react';
import { isDevPanelEnabled } from '../../lib/devPanel';

/**
 * `<DevOnly>` — render this block ONLY for whoever is deploying/debugging.
 *
 * The app accumulated a lot of copy that was written for the person fixing a
 * deployment (Google Cloud Console steps, `VITE_*` env-var names, provider
 * verdicts, `/api/...` endpoint names, "demo inbox" chips) and then shipped to
 * every visitor on the login page. Wrapping such a block in `<DevOnly>` keeps it
 * available exactly where it is useful — a local dev build or a tab opened with
 * `?dev=1` — and removes it completely for real users.
 *
 * The gate is evaluated per render (not at import time) so a test can flip it.
 */
export const DevOnly: React.FC<{ children: React.ReactNode }> = ({ children }) =>
  isDevPanelEnabled() ? <>{children}</> : null;

/** The mirror of `<DevOnly>`: what a normal visitor sees instead. */
export const NotDev: React.FC<{ children: React.ReactNode }> = ({ children }) =>
  isDevPanelEnabled() ? null : <>{children}</>;

export default DevOnly;
