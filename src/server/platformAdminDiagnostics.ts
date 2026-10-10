import type { Express, Request } from 'express';
import type { SupabaseClient } from '@supabase/supabase-js';

const PROBE_TIMEOUT_MS = 8000;

type DiagnosticStatus = 'healthy' | 'configured' | 'needs_configuration' | 'not_configured' | 'available' | 'error';

type DiagnosticCheck = {
  status: DiagnosticStatus;
  detail: string;
  latencyMs?: number;
};

function configuredCheck(configured: boolean, detail: string): DiagnosticCheck {
  return { status: configured ? 'configured' : 'not_configured', detail };
}

async function withinTimeout<T>(promise: PromiseLike<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Promise.resolve(promise),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('diagnostic_timeout')), PROBE_TIMEOUT_MS);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function checkDatabase(db: SupabaseClient | null): Promise<DiagnosticCheck> {
  if (!db) {
    return {
      status: 'not_configured',
      detail: 'Protected database credentials are not configured; no database read was attempted.',
    };
  }
  const startedAt = Date.now();
  try {
    const { error } = await withinTimeout(
      db.from('profiles').select('id', { head: true }).limit(1),
    );
    if (error) {
      return {
        status: 'error',
        detail: 'The protected profile-table probe failed. Check database connectivity and applied schema.',
        latencyMs: Date.now() - startedAt,
      };
    }
    return {
      status: 'healthy',
      detail: 'A protected, metadata-only database query succeeded.',
      latencyMs: Date.now() - startedAt,
    };
  } catch {
    return {
      status: 'error',
      detail: 'The protected database probe timed out or could not be reached.',
      latencyMs: Date.now() - startedAt,
    };
  }
}

async function checkStorage(db: SupabaseClient | null): Promise<DiagnosticCheck> {
  if (!db) {
    return {
      status: 'not_configured',
      detail: 'Protected storage credentials are not configured; no storage request was attempted.',
    };
  }
  const startedAt = Date.now();
  try {
    const { error } = await withinTimeout(db.storage.listBuckets());
    if (error) {
      return {
        status: 'error',
        detail: 'The storage metadata request failed. Check storage service access and project configuration.',
        latencyMs: Date.now() - startedAt,
      };
    }
    return {
      status: 'healthy',
      detail: 'Storage metadata responded; no object names or file contents were read.',
      latencyMs: Date.now() - startedAt,
    };
  } catch {
    return {
      status: 'error',
      detail: 'The storage service timed out or could not be reached.',
      latencyMs: Date.now() - startedAt,
    };
  }
}

/** Protected, read-only diagnostics. Values of secrets and user/file data are never returned. */
export function registerPlatformAdminDiagnostics(
  app: Express,
  auth: any,
  limiter: any,
  getDb: () => SupabaseClient | null,
  isPlatformAdminEmail: (email: unknown) => boolean,
  env: (name: string) => string,
) {
  app.get('/api/platform-admin/diagnostics', auth, limiter, async (req: Request, res: any) => {
    const user = (req as Request & { user?: { id?: string; email?: string } }).user;
    if (!String(user?.id || '').trim() || !isPlatformAdminEmail(user?.email)) {
      return res.status(403).json({
        ok: false,
        code: 'NOT_PLATFORM_ADMIN',
        message: 'Only an explicitly configured Platform Admin can run protected diagnostics.',
      });
    }

    let db: SupabaseClient | null = null;
    try {
      db = getDb();
    } catch {
      db = null;
    }
    const [database, storage] = await Promise.all([checkDatabase(db), checkStorage(db)]);

    const supabaseUrl = (env('SUPABASE_URL') || env('VITE_SUPABASE_URL') || '').trim();
    const supabaseAnonKey = (env('SUPABASE_ANON_KEY') || env('VITE_SUPABASE_ANON_KEY') || '').trim();
    const firebaseApiKey = env('VITE_FIREBASE_API_KEY').trim();
    const firebaseAuthDomain = env('VITE_FIREBASE_AUTH_DOMAIN').trim();
    const firebaseProjectId = (env('FIREBASE_PROJECT_ID') || env('VITE_FIREBASE_PROJECT_ID') || '').trim();
    const razorpayKeyId = (env('RAZORPAY_KEY_ID') || env('VITE_RAZORPAY_KEY_ID') || '').trim();
    const razorpaySecret = env('RAZORPAY_KEY_SECRET').trim();
    const upiVpa = (env('UPI_VPA') || env('VITE_UPI_VPA') || '').trim();
    const emailConfigured = Boolean(env('EMAIL_API_KEY').trim());
    const razorpayConfigured = Boolean(razorpayKeyId && razorpaySecret);
    const razorpayPartial = Boolean(razorpayKeyId || razorpaySecret);
    const firebasePartsConfigured = Number(Boolean(firebaseApiKey))
      + Number(Boolean(firebaseAuthDomain))
      + Number(Boolean(firebaseProjectId));

    return res.json({
      ok: true,
      checkedAt: new Date().toISOString(),
      checks: {
        database,
        storage,
        authentication: {
          supabase: configuredCheck(
            Boolean(supabaseUrl && supabaseAnonKey),
            'Reports whether the server has Supabase URL and anon-key settings; no sign-in was attempted.',
          ),
          firebase: {
            status: firebasePartsConfigured === 3 ? 'configured' : firebasePartsConfigured > 0 ? 'needs_configuration' : 'not_configured',
            detail: 'Reports Firebase browser-config presence only; no user sign-in was attempted.',
          } satisfies DiagnosticCheck,
        },
        payments: {
          razorpay: {
            status: razorpayConfigured ? 'configured' : razorpayPartial ? 'needs_configuration' : 'not_configured',
            detail: 'Checks that both Razorpay server credentials are present; no payment or gateway request was made.',
          } satisfies DiagnosticCheck,
          upi: configuredCheck(
            Boolean(upiVpa),
            'Checks whether a direct UPI VPA is configured; this does not confirm a transfer.',
          ),
          manual: {
            status: 'available',
            detail: 'Offline/manual settlement can be recorded after an external transfer; this app does not send bank transfers.',
          } satisfies DiagnosticCheck,
        },
        email: {
          status: emailConfigured ? 'configured' : 'not_configured',
          detail: emailConfigured
            ? 'Transactional email credentials are configured; no message was sent or delivery-tested.'
            : 'No transactional email API key is configured; no message was sent.',
        } satisfies DiagnosticCheck,
      },
    });
  });
}
