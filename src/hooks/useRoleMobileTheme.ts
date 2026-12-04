import React from 'react';
import { useApp } from '../context/AppContext';
import { useTheme } from '../context/ThemeContext';
import {
  ROLE_MOBILE_ROOT_ATTRIBUTE,
  mobileThemeRole,
  roleMobileVariables,
} from '../lib/mobileRoleTheme';

/**
 * Publish the signed-in role's phone palette on `<html>`.
 *
 * WHY A DOM EFFECT AND NOT A WRAPPER COMPONENT
 * --------------------------------------------
 * The mobile chrome that needs these tokens — the Navbar, the fixed bottom tab
 * bar, the off-canvas drawer, the role consoles' topbar strips — are rendered
 * in four different branches of `AppShell` and, for dialogs, into portals under
 * `<body>`. A React wrapper would have to be re-mounted in each branch (and
 * would miss the portals). A document-level attribute is read by every one of
 * them, works while a branch is swapping screens, and costs one attribute write
 * per role/theme change.
 *
 * It writes NOTHING when the user is not signed in or has no role yet: the
 * sign-in screen keeps the neutral app palette, which is the correct identity
 * for a page that has not been claimed by a role.
 *
 * `html.light` is applied by ThemeProvider BEFORE paint, so reading the theme
 * during the effect always sees the value the stylesheet will use; the palette
 * is re-written on every theme flip, which is why the effect depends on it.
 */
export function useRoleMobileTheme(): void {
  const { currentUser, isAuthenticated } = useApp();
  const { theme } = useTheme();

  const role = isAuthenticated && currentUser?.role ? mobileThemeRole(currentUser.role) : null;
  const mode: 'dark' | 'light' = theme === 'light' ? 'light' : 'dark';

  React.useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    const body = document.body;

    if (!role) {
      root.removeAttribute(ROLE_MOBILE_ROOT_ATTRIBUTE);
      body?.removeAttribute(ROLE_MOBILE_ROOT_ATTRIBUTE);
      return;
    }

    const variables = roleMobileVariables(role, mode);
    root.setAttribute(ROLE_MOBILE_ROOT_ATTRIBUTE, role);
    body?.setAttribute(ROLE_MOBILE_ROOT_ATTRIBUTE, role);
    for (const [name, value] of Object.entries(variables)) {
      root.style.setProperty(name, value);
      body?.style.setProperty(name, value);
    }

    // The `theme-ready` class animates colour transitions app-wide; on a phone
    // the palette swap is instant by design (no flash of the previous role's
    // colour when a lens switch happens on the role sheet).
    return () => {
      // A sign-out (or a lens that clears the user) must not leave the old
      // role's colours painted on the login screen.
      root.removeAttribute(ROLE_MOBILE_ROOT_ATTRIBUTE);
      body?.removeAttribute(ROLE_MOBILE_ROOT_ATTRIBUTE);
      for (const name of Object.keys(variables)) {
        root.style.removeProperty(name);
        body?.style.removeProperty(name);
      }
    };
  }, [role, mode]);
}
