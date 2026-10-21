import React from 'react';
// The shared screens are built on the desk's class vocabulary; load its sheet
// alongside this host (see the module for the routing of that dependency).
import '../../styles/institutionDeskSheets';

/**
 * Host for the shared screens the campus rail opens INSIDE the console.
 *
 * Before this, clicking Library / Book store / AI tools / Explore institutes
 * navigated out of the Registrar console and into the app's shared dark frame:
 * the rail vanished, the palette flipped, and the click read as "I left the
 * school". The faculty desk already solved this by rendering those bodies in
 * its own page slot; the console now does the same.
 *
 * The bodies themselves are the desk variants (`LibraryDesk`, `BookStoreDesk`,
 * …) because they are token-driven and carry no dark Tailwind at all. Their
 * sheet is scoped to `.gb-portal` and speaks the Gradebook's token names, so
 * `institutionPortalExtras.css` re-points those tokens at the Registrar
 * palette for `.inst-embedded` only — one class, no fork of five screens.
 */
const InstitutionEmbeddedScreen: React.FC<{
  view?: string;
  children: React.ReactNode;
}> = ({ view, children }) => (
  // NO `data-bs-theme` here on purpose: the console root already carries the
  // one the admin chose, and the embedded sheet's tokens are re-pointed at
  // `--rg-*` (which flip with it). Forcing "light" painted a cream page inside
  // a dark console the moment somebody switched themes.
  <div
    className="gb-portal inst-embedded"
    data-embedded-view={view || ''}
    data-testid="institution-embedded"
  >
    {children}
  </div>
);

export default InstitutionEmbeddedScreen;
