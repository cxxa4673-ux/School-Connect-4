/**
 * Stand-in for `src/context/AppContext` used ONLY by the design preview
 * (`design/vite.preview.config.ts` aliases the module to this file).
 *
 * The real provider boots auth, Supabase, sync and routing — none of which a
 * layout review needs, and all of which would make the preview page fragile.
 * The admin panels read exactly one thing from the context, so that is all
 * this exposes.
 */
import React from 'react';

export const PREVIEW_ADMIN = { id: 'admin-preview', email: 'owner@example.com', role: 'student' as const, name: 'Preview Admin' };

export const AppContext = React.createContext<unknown>(undefined);

export const useApp = () => ({ currentUser: PREVIEW_ADMIN, platformAdmin: true });
