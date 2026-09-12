/**
 * @dev-text-gated-downstream
 * Firebase config missing hone par throw hone wali error me env-var naam jaan-boojh kar hain (deployer ko batana zaroori hai); ye error authService/phoneAuthService me catch hokar UI tak sirf `displayError()` sanitizer se pahunchti hai.
 *
 * Contract: dev-facing string UI tak SIRF sanitizer se pahunchti hai —
 * `displayError()` / `userFacingMessage()` / `forViewer()`
 * (src/lib/userFacingError.ts). Bina sanitizer ke render karna nahi —
 * devTextHidden.test.tsx pakad lega.
 */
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

/** The pieces of the SDK the phone + Google flows touch. */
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
  /** Google popup sign-in. Uses the same lazy Firebase app/auth instance. */
  signInWithGooglePopup(): Promise<FirebaseGoogleUser>;
  /** Google redirect sign-in; the browser navigates to Google and back. */
  signInWithGoogleRedirect(): Promise<void>;
  /** Read the result after a redirect sign-in completes. */
  getGoogleRedirectResult(): Promise<FirebaseGoogleUser | null>;
  /**
   * The Firebase user this browser still has persisted (Firebase keeps its own
   * session in IndexedDB, independent of our `sc_auth_session`), or null.
   * Used to silently re-mint a Supabase session — see
   * `upgradeLocalSessionToSupabase()` in services/authService.
   */
  getPersistedUser(): Promise<FirebasePersistedUser | null>;
  /** End the Firebase session (app sign-out must not leave one behind). */
  signOutFirebase(): Promise<void>;
}

/** A persisted Firebase identity plus the provider that created it. */
export interface FirebasePersistedUser extends FirebaseGoogleUser {
  phoneNumber?: string | null;
  /**
   * `'google.com'`, `'phone'`, … — decides WHICH server bridge can turn this
   * identity into a Supabase session (`/api/auth/google-session` vs
   * `/api/auth/phone-session`). Empty when Firebase reports no provider.
   */
  providerId: string;
}

export interface FirebaseConfirmationResult {
  /** `smsCode` is what the user typed; `user` exists only once Firebase accepted it. */
  confirm(verificationCode: string): Promise<{
    user: { uid: string; phoneNumber?: string | null; getIdToken(forceRefresh?: boolean): Promise<string> };
  }>;
}

/** Same minimal surface for the Google popup flow. */
export interface FirebaseGoogleUser {
  uid: string;
  email?: string | null;
  displayName?: string | null;
  photoURL?: string | null;
  /**
   * Fresh Firebase ID token for this Google sign-in. Populated by the popup
   * flow (it is signed in, so getIdToken works); the redirect flow can also
   * obtain it but hands it over separately. The server verifies its signature
   * to mint the app/Supabase session — this UID/token is the ONLY credential
   * that leaves the browser, never a derived password.
   */
  idToken?: string;
}

/** True when all six Firebase web config values are present. */
export const isFirebaseAvailable = (): boolean => isFirebaseConfigured();

/** Project id, used by the server to verify the ID token audience. */
export const firebaseProjectId = (): string => getFirebaseProjectId();

/**
 * Warm the Firebase SDK before the user clicks the Google button. A popup
 * opened during an async `import()` after the click loses the browser's user
 * activation, which is exactly what produces `auth/popup-blocked`. Preloading
 * keeps the popup open inside the click handler.
 */
export function preloadFirebaseAuth(): Promise<FirebaseAuthModule | null> | null {
  if (!isFirebaseConfigured()) return null;
  return loadFirebaseAuth().catch(() => null);
}

/**
 * `firebase/auth`'s `onAuthStateChanged`, typed for this module.
 *
 * The `auth` parameter is `never` on purpose: the SDK declares it as `Auth`,
 * and a function that accepts `Auth` is assignable to one that accepts `never`
 * (never is assignable to everything), which is how this structural module
 * keeps working without importing the SDK's own types at the top level.
 */
type OnAuthStateChanged = (
  auth: never,
  next: (user: FirebaseUserLike | null) => void,
  error?: (err: unknown) => void,
  completed?: () => void
) => () => void;

/** The slice of a Firebase `User` this module reads. */
interface FirebaseUserLike {
  uid: string;
  email?: string | null;
  displayName?: string | null;
  photoURL?: string | null;
  phoneNumber?: string | null;
  providerId?: string;
  providerData?: Array<{ providerId?: string } | null>;
  getIdToken(forceRefresh?: boolean): Promise<string>;
}

/**
 * Wait for Firebase to finish reading its OWN persisted session.
 *
 * `auth.currentUser` is null in the same tick as `getAuth()` — the SDK loads
 * the stored user out of IndexedDB asynchronously — so reading it immediately
 * reports "no user" for a user who IS signed in. The first
 * `onAuthStateChanged` callback fires once that read settles; this waits for it
 * behind a hard deadline so a slow or broken IndexedDB can never hang a caller
 * (the app-boot path uses this, and boot must not stall).
 */
function waitForPersistedUser(
  authMod: { onAuthStateChanged: OnAuthStateChanged },
  auth: unknown,
  timeoutMs = 2000
): Promise<FirebaseUserLike | null> {
  const read = (): FirebaseUserLike | null => {
    try {
      return ((auth as { currentUser?: FirebaseUserLike | null })?.currentUser as FirebaseUserLike | null) ?? null;
    } catch {
      return null;
    }
  };

  return new Promise((resolve) => {
    let settled = false;
    let unsubscribe: (() => void) | null = null;
    const finish = (user: FirebaseUserLike | null) => {
      if (settled) return;
      settled = true;
      try {
        if (unsubscribe) unsubscribe();
      } catch {
        /* already torn down */
      }
      resolve(user);
    };
    try {
      unsubscribe = authMod.onAuthStateChanged(
        auth as never,
        (user) => finish(user),
        () => finish(read()),
        () => finish(read())
      );
    } catch {
      finish(read());
      return;
    }
    setTimeout(() => finish(read()), timeoutMs);
  });
}

/**
 * The Firebase identity this browser still holds, or null.
 *
 * WHY THIS EXISTS — the "website apne aap logout ho jaata hai" fix:
 * a Google/phone sign-in whose server bridge could not mint a Supabase token
 * leaves the app signed in with a DEVICE-ONLY session (no Supabase JWT). The
 * session watchdog then found nothing to validate and signed the user out —
 * on every load, forever. Firebase, however, still has the real persisted
 * identity, so the app can ask it for a fresh ID token and re-run the bridge
 * instead of throwing the user out. Never throws; null means "no upgrade
 * available right now".
 */
export async function getPersistedFirebaseUser(): Promise<FirebasePersistedUser | null> {
  if (!isFirebaseConfigured()) return null;
  try {
    const fb = await loadFirebaseAuth();
    return await fb.getPersistedUser();
  } catch {
    return null;
  }
}

/**
 * End Firebase's own persisted session. Called from the app's sign-out so a
 * logout really logs out — leaving Firebase signed in would let the next boot
 * silently re-mint a session for an account the user (or the server) just left.
 */
export async function signOutOfFirebase(): Promise<void> {
  if (!isFirebaseConfigured()) return;
  try {
    const fb = await loadFirebaseAuth();
    await fb.signOutFirebase();
  } catch {
    /* SDK not loadable / nothing persisted — the app session is already gone */
  }
}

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
      signInWithGooglePopup: async () => {
        const provider = new authMod.GoogleAuthProvider();
        const result = await authMod.signInWithPopup(auth, provider);
        let idToken = '';
        try {
          idToken = await result.user.getIdToken();
        } catch {
          /* the local session still works without the bridge token */
        }
        return {
          uid: result.user.uid,
          email: result.user.email,
          displayName: result.user.displayName,
          photoURL: result.user.photoURL,
          idToken,
        };
      },
      signInWithGoogleRedirect: async () => {
        const provider = new authMod.GoogleAuthProvider();
        await authMod.signInWithRedirect(auth, provider);
      },
      getGoogleRedirectResult: async () => {
        const result = await authMod.getRedirectResult(auth);
        if (!result || !result.user) return null;
        let idToken = '';
        try {
          idToken = await result.user.getIdToken();
        } catch {
          /* the local session still works without the bridge token */
        }
        return {
          uid: result.user.uid,
          email: result.user.email,
          displayName: result.user.displayName,
          photoURL: result.user.photoURL,
          idToken,
        };
      },
      getPersistedUser: async () => {
        const user = await waitForPersistedUser(authMod, auth);
        if (!user) return null;
        let idToken = '';
        try {
          idToken = await user.getIdToken();
        } catch {
          /* offline / revoked — the caller reports "cannot upgrade right now" */
        }
        return {
          uid: user.uid,
          email: user.email,
          displayName: user.displayName,
          photoURL: user.photoURL,
          phoneNumber: user.phoneNumber,
          providerId: String(
            (user.providerData && user.providerData[0] && user.providerData[0].providerId) ||
              user.providerId ||
              ''
          ),
          idToken,
        };
      },
      signOutFirebase: async () => {
        try {
          await authMod.signOut(auth);
        } catch {
          /* nothing persisted, or offline — the app session is already gone */
        }
      },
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
 *
 * IMPORTANT: the wrapper must expose the whole ApplicationVerifier surface,
 * not just `clear()`. The SDK's phone flow (a) asserts `verifier.type ===
 * 'recaptcha'` before sending, (b) pulls the token via `verify(action)`, and
 * (c) UNCONDITIONALLY calls `verifier?._reset()` in its finally block (a
 * private method of the real RecaptchaVerifier, present in v9+). Missing
 * members turn every send into "verifier._reset is not a function" and mask
 * the underlying error — so every member is delegated.
 */
function wrapRecaptchaVerifier(
  Ctor: new (...args: never[]) => unknown,
  auth: unknown
): new (container: string | HTMLElement, parameters: Record<string, unknown>, app: unknown) => FirebaseRecaptchaVerifier {
  return class BoundRecaptchaVerifier {
    private inner: {
      clear(): void;
      type: string;
      verify(action?: string, isReauthEnabled?: boolean): Promise<string>;
      _reset?(): void;
    };

    constructor(container: string | HTMLElement, parameters: Record<string, unknown>) {
      try {
        this.inner = new Ctor(auth as never, container as never, parameters as never) as BoundRecaptchaVerifier['inner'];
      } catch {
        // Older signature (container, options, app).
        this.inner = new Ctor(container as never, parameters as never, auth as never) as BoundRecaptchaVerifier['inner'];
      }
    }

    /** The SDK asserts `verifier.type === 'recaptcha'` before it will send. */
    get type(): string {
      return this.inner.type;
    }

    /** Token fetch — e.g. `verify('sendVerificationCode')` in the phone flow. */
    verify(action?: string, isReauthEnabled?: boolean): Promise<string> {
      return this.inner.verify(action, isReauthEnabled);
    }

    clear(): void {
      try {
        this.inner.clear();
      } catch {
        /* already cleared */
      }
    }

    /** Called by the SDK in its finally block; falls back to clear(). */
    _reset(): void {
      try {
        if (typeof this.inner._reset === 'function') this.inner._reset();
        else this.clear();
      } catch {
        /* already consumed */
      }
    }
  };
}

/** Drop the cached module — used by tests and by a hard reconfigure. */
export function __resetFirebaseClientForTests(): void {
  cachedModule = null;
}
