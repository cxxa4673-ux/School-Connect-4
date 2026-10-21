import React from 'react';
import { useApp } from '../../context/AppContext';
import { designationTeaches } from '../../lib/designations';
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
 * palette for `.inst-campus` — one class, no fork of five screens.
 *
 * TWO LOOKS, ONE SCREEN — the `inst-campus` class.
 *
 * The skin is the VIEWER's, not the screen's. An owner-teacher or director is
 * faculty as well as staff: these are their own tools, the desk sheet is what
 * they use all day, and a cream library is the honest answer for them. A
 * principal, coordinator or administrator never opens the faculty desk at all,
 * so the same screen in the desk skin was the one place their campus theme
 * stopped. For exactly those accounts `designationTeaches` is false and this
 * host adds `.inst-campus`: the campus tokens, page head and panel type, so
 * the tools read as tabs of the console they are opened from.
 */
const InstitutionEmbeddedScreen: React.FC<{
  view?: string;
  children: React.ReactNode;
}> = ({ view, children }) => {
  const { currentUser } = useApp();
  const campusOnly = !designationTeaches(currentUser?.instituteDesignation);
  // NO `data-bs-theme` here on purpose: the console root already carries the
  // one the admin chose, and the embedded sheet's tokens are re-pointed at
  // `--rg-*` (which flip with it). Forcing "light" painted a cream page inside
  // a dark console the moment somebody switched themes.
  return (
    <div
      className={`gb-portal inst-embedded${campusOnly ? ' inst-campus' : ''}`}
      data-embedded-view={view || ''}
      data-testid="institution-embedded"
    >
      {children}
    </div>
  );
};

export default InstitutionEmbeddedScreen;
