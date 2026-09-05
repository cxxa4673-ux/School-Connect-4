/**
 * Firebase client for phone / SMS OTP sign-in.
 *
 * Design notes (these differ from a copy-paste snippet on purpose):
 *
 * 1. NO hardcoded config. `getFirebaseConfig()` reads `VITE_FIREBASE_*` from
 *    `.env` (see src/lib/config.ts). Baking one project's key into the bundle
 *    means every deployment of this repo authenticates against the same
 *    Firebase tenant, and rotation requires a code change + redeploy.
 *
 * 2. LAZY, and it never throws at import time. `initializeApp({apiKey: ''})`
 *    succeeds and then `getAuth()` throws `auth/invalid-api-key` the first time
 *    somebody touches it — but `initializeApp` with an empty config inside a
 *    module body also runs for users who are in demo mode and never wanted
 *    Firebase. So the SDK is `import()`-ed on first USE and cached, which keeps
 *    it out of the entry bundle (only loaded when the user opens the phone
 *    sign-in panel) and keeps an unconfigured build renderable.
 *
 *    `import.meta.env.VITE_FIREBASE_*` is typed (see src/vite-env.d.ts), and read
 *    here through `getFirebaseConfig()` so placeholder text never counts as a key.
 *
 * 3. ONE app instance. `initializeApp()` called twice with the same name throws
 *    `app/duplicate-app`; StrictMode double-renders and hot reloads would hit
 *    that. Everything below goes through the memoised loader.
 */

import { getFirebaseConfig, getFirebaseProjectId, isFirebaseConfigured } from './lib/config';

/**
 * The minimal surface of `firebase/auth` this app needs, typed structurally so
 * this module (and its tests) can be imported with the SDK absent.
 *
 * A verifier is opaque to us — Firebase owns it. It must be `clear()`-ed and
 * rebuilt after a failed send, because a consumed reCAPTCHA token cannot be
 * reused for a second `signInWithPhoneNumber` call.
 */
export interface FirebaseRecaptchaVerifier {
  clear(): void;
}

/** The pieces of the SDK the phone flow touches — nothing else is exposed. */
export interface FirebaseAuthModule {
  auth: unknown;
  RecaptchaVerifierCtor: new (
    container: string | HTMLElement,
    parameters: Record<string, unknown>,
    app: unknown
  ) => FirebaseRecaptchaVerifier;
  signInWithPhoneNumber(
    auth: unknown,
    phoneNumber: string,
    verifier: FirebaseRecaptchaVerifier
  ): Promise<FirebaseConfirmationResult>;
}

export interface FirebaseConfirmationResult {
  /** `smsCode` is what the user typed; `user` exists only once Firebase accepted it. */
  confirm(verificationCode: string): Promise<{
    user: { uid: string; phoneNumber?: string | null; getIdToken(forceRefresh?: boolean): Promise<string> };
  }>;
}

/** True when all six Firebase web config values are present. */
export const isFirebaseAvailable = (): boolean => isFirebaseConfigured();

/** Project id, used by the server to verify the ID token audience. */
export const firebaseProjectId = (): string => getFirebaseProjectId();

/** The cached SDK load. A rejected load is cleared so a retry can succeed. */
let cachedModule: Promise<FirebaseAuthModule> | null = null;

/**
 * Load (once) and return the Firebase auth surface.
 *
 * Throws a readable, actionable error instead of `auth/invalid-api-key` so the
 * developer sees which env vars are missing rather than guessing.
 */
export async function loadFirebaseAuth(): Promise<FirebaseAuthModule> {
  const config = getFirebaseConfig();
  if (!config) {
    throw new Error(
      'Firebase is not configured. Set VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, ' +
        'VITE_FIREBASE_PROJECT_ID, VITE_FIREBASE_STORAGE_BUCKET, VITE_FIREBASE_MESSAGING_SENDER_ID ' +
        'and VITE_FIREBASE_APP_ID in .env, then restart `npm run dev`.'
    );
  }

  if (cachedModule) return cachedModule;

  cachedModule = (async () => {
    // Dynamic imports: the Firebase SDK (app + auth) is only fetched when the
    // phone panel is actually used.
    const [{ initializeApp, getApps, getApp }, authMod] = await Promise.all([
      import('firebase/app'),
      import('firebase/auth'),
    ]);

    const app = getApps().length ? getApp() : initializeApp(config);
    const auth = authMod.getAuth(app);

    return {
      auth,
      // Firebase v10+ signature is `new RecaptchaVerifier(app, container, options)`;
      // v9 was `(container, options, app)`. Accept both by adapting here so no
      // call site has to know which major version is installed.
      RecaptchaVerifierCtor: wrapRecaptchaVerifier(authMod.RecaptchaVerifier, auth) as FirebaseAuthModule['RecaptchaVerifierCtor'],
      signInWithPhoneNumber: (
        a: unknown,
        phoneNumber: string,
        verifier: FirebaseRecaptchaVerifier
      ): Promise<FirebaseConfirmationResult> =>
        authMod.signInWithPhoneNumber(
          a as never,
          phoneNumber,
          verifier as never
        ) as Promise<FirebaseConfirmationResult>,
    };
  })().catch((err: unknown) => {
    // Do not cache a failed load: a retry after fixing .env must work without a
    // full page reload.
    cachedModule = null;
    throw err instanceof Error ? err : new Error(String(err));
  });

  return cachedModule;
}

/**
 * Adapter over the version differences in `RecaptchaVerifier`.
 * `containerId` is the element Firebase renders the invisible challenge into —
 * it MUST exist in the DOM before construction, so PhoneOtpForm mounts
 * `<div id="recaptcha-container" />` and only then calls send().
 */
function wrapRecaptchaVerifier(
  Ctor: new (...args: never[]) => unknown,
  auth: unknown
): new (container: string | HTMLElement, parameters: Record<string, unknown>, app: unknown) => FirebaseRecaptchaVerifier {
  return class BoundRecaptchaVerifier {
    private inner: { clear(): void };

    constructor(container: string | HTMLElement, parameters: Record<string, unknown>) {
      try {
        this.inner = new Ctor(auth as never, container as never, parameters as never) as { clear(): void };
      } catch {
        // Older signature (container, options, app).
        this.inner = new Ctor(container as never, parameters as never, auth as never) as { clear(): void };
      }
    }

    clear(): void {
      try {
        this.inner.clear();
      } catch {
        /* already cleared */
      }
    }
  };
}

/** Drop the cached module — used by tests and by a hard reconfigure. */
export function __resetFirebaseClientForTests(): void {
  cachedModule = null;
}
