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
  // Vercel (and other hosts) inject env vars as process.env at build time, not
  // as .env files. `loadEnv` alone would miss them and bake '' into the bundle,
  // which is exactly the "redirect_uri_mismatch" / "Firebase not configured"
  // failure users see after deploy. `process.env` is read as the fallback.
  const pick = (key: string) => (env as Record<string, string>)[key] || (process.env[key] as string) || '';

  return {
    plugins: [react(), tailwindcss()],
    define: {
      // No hardcoded fallbacks here either: they overrode an empty .env and kept
      // the app permanently in Supabase mode, so demo/local mode was unreachable.
      // Every VITE_ var that influences the bundle must be listed here, otherwise
      // a Vercel build would ship without it and silently break Google/SMS login.
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(pick('VITE_SUPABASE_URL')),
      'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(pick('VITE_SUPABASE_ANON_KEY')),
      'import.meta.env.VITE_FIREBASE_API_KEY': JSON.stringify(pick('VITE_FIREBASE_API_KEY')),
      'import.meta.env.VITE_FIREBASE_AUTH_DOMAIN': JSON.stringify(pick('VITE_FIREBASE_AUTH_DOMAIN')),
      'import.meta.env.VITE_FIREBASE_PROJECT_ID': JSON.stringify(pick('VITE_FIREBASE_PROJECT_ID')),
      'import.meta.env.VITE_FIREBASE_STORAGE_BUCKET': JSON.stringify(pick('VITE_FIREBASE_STORAGE_BUCKET')),
      'import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID': JSON.stringify(pick('VITE_FIREBASE_MESSAGING_SENDER_ID')),
      'import.meta.env.VITE_FIREBASE_APP_ID': JSON.stringify(pick('VITE_FIREBASE_APP_ID')),
      'import.meta.env.VITE_ANALYTICS_KEY': JSON.stringify(pick('VITE_ANALYTICS_KEY')),
      'import.meta.env.VITE_ANALYTICS_PROVIDER': JSON.stringify(pick('VITE_ANALYTICS_PROVIDER')),
      'import.meta.env.VITE_SENTRY_DSN': JSON.stringify(pick('VITE_SENTRY_DSN')),
      'import.meta.env.VITE_REQUIRE_ANALYTICS_CONSENT': JSON.stringify(pick('VITE_REQUIRE_ANALYTICS_CONSENT')),
      'import.meta.env.VITE_TURNSTILE_SITE_KEY': JSON.stringify(pick('VITE_TURNSTILE_SITE_KEY')),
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
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Middleware mode still opens Vite's standalone 24678 WebSocket listener
      // when HMR is false. Disable the socket entirely so preview tooling sees
      // the HTTP application port as the only previewable server.
      ws: process.env.DISABLE_HMR === 'true' ? false : undefined,
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
    build: {
      // Keep source maps private ('hidden') when uploading to Sentry so bundle code is not exposed publicly.
      sourcemap: process.env.SENTRY_UPLOAD_SOURCEMAPS === 'true' ? 'hidden' : false,
      // The entry chunk is deliberately the one place above ~1 MB raw: it holds
      // the shell (AppContext state hub, nav, providers). Everything else is
      // split. 1200 kB keeps the warning meaningful (a real regression still
      // trips it) without crying wolf on every build of the shell.
      chunkSizeWarningLimit: 1200,
      rollupOptions: {
        output: {
          // Split heavy third-party libraries into their own cached chunks so the
          // shared app bundle stays small (better first-load + repeat-load).
          // NOTE: recharts is deliberately NOT listed here. Object-form
          // manualChunks anchors made Rollup hoist a static recharts import
          // into the ENTRY graph (recharts got modulepreload'd on first
          // paint — ~440 KB wasted on every visit). Left to itself, Rollup
          // already shares recharts between the lazy screens that use it
          // (dashboards, analytics, PYQ pages) in one cached chunk.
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
