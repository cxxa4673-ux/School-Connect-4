import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';

export default defineConfig(({mode}) => {
  // `dotenv` is only imported by server.ts, so a bare `vite build` (which is what
  // `npm run build` and the Docker image run) sees an EMPTY process.env. Reading
  // `process.env` directly here therefore baked '' into the bundle and shipped a
  // demo-mode app even when .env was filled in correctly — the deployed site then
  // failed Google sign-in with "needs a connected Supabase project" while local
  // dev worked. `loadEnv` reads the same .env / .env.[mode] files Vite itself
  // uses, with real process.env values still taking precedence over them.
  const env = loadEnv(mode, process.cwd(), 'VITE_');

  return {
    plugins: [react(), tailwindcss()],
    define: {
      // No hardcoded fallbacks here either: they overrode an empty .env and kept
      // the app permanently in Supabase mode, so demo/local mode was unreachable.
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(env.VITE_SUPABASE_URL || ''),
      'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(env.VITE_SUPABASE_ANON_KEY || ''),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      host: '0.0.0.0',
      // Allow preview/proxy hosts (e.g. <port>-<sandbox>.e2b.app) to reach the dev server.
      allowedHosts: true as const,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
    build: {
      rollupOptions: {
        output: {
          // Split heavy third-party libraries into their own cached chunks so the
          // shared app bundle stays small (better first-load + repeat-load).
          manualChunks: {
            react: ['react', 'react-dom'],
            lucide: ['lucide-react'],
            motion: ['motion'],
            supabase: ['@supabase/supabase-js'],
          },
        },
      },
    },
  };
});
