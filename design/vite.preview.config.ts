/**
 * Dev-only Vite config for the Admin Console design preview.
 *
 *   npx vite --config design/vite.preview.config.ts
 *   → the preview page is served at "/" so it works behind a plain proxy.
 *
 * It is a separate file on purpose: the app's own `vite.config.ts` builds the
 * product, and nothing here may influence that bundle. Two preview-only
 * shortcuts live in this file:
 *   - `/` is rewritten to design/admin-bank-filters-preview.html;
 *   - `src/context/AppContext` is aliased to a 10-line stub, so a layout
 *     review does not have to boot auth, Supabase and routing.
 */
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, type Plugin } from 'vite';

const repoRoot = path.resolve(__dirname, '..');
// Two preview pages, chosen with `?page=role-mobile` (default: the admin
// filter preview that was already served here). Both are design-only; neither
// is part of the product bundle.
const PREVIEW_PAGE = '/design/admin-bank-filters-preview.html';
const ROLE_MOBILE_PAGE = '/design/role-mobile-preview.html';

const serveePreviewAtRoot = (): Plugin => ({
  name: 'serve-design-preview-at-root',
  configureServer(server) {
    server.middlewares.use((req, _res, next) => {
      const url = req.url || '/';
      if (url === '/' || url.startsWith('/?') || url === '/index.html') {
        req.url = url.includes('page=role-mobile') ? ROLE_MOBILE_PAGE : PREVIEW_PAGE;
      }
      next();
    });
  },
});

export default defineConfig({
  root: repoRoot,
  plugins: [react(), tailwindcss(), serveePreviewAtRoot()],
  resolve: {
    alias: [
      // The whole specifier must match: Vite replaces only the matched slice,
      // so a partial match would splice the stub path onto "../.." and break.
      { find: /^.*\/context\/AppContext$/, replacement: path.resolve(__dirname, 'previewAppContext.tsx') },
      { find: '@', replacement: repoRoot },
    ],
  },
  // The dependency pre-bundler walks EVERY .html in the repo by default,
  // including the product's `index.html` (which imports the real AppContext,
  // not the stub this config aliases). Scoping the entries to the preview
  // pages keeps a design review from failing on the product entry it is not
  // rendering — and stops the scanner from touching `index.html` at all.
  optimizeDeps: {
    entries: ['design/admin-bank-filters-preview.html', 'design/role-mobile-preview.html'],
  },
  server: {
    host: '0.0.0.0',
    // The sandbox proxies this on <port>-<id>.e2b.app.
    allowedHosts: true as const,
  },
});
