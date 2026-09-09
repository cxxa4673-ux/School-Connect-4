/**
 * HttpOnly Cookie Authentication Module
 * 
 * Security Enhancement:
 * - Stores refresh tokens in HttpOnly cookies (not accessible via JavaScript)
 * - Protects against XSS attacks (malicious scripts can't steal tokens)
 * - Access tokens still in memory (short-lived, 1 hour)
 * - Refresh tokens in HttpOnly cookie (long-lived, 7 days)
 * 
 * Flow:
 * 1. User logs in → server sets HttpOnly cookie with refresh token
 * 2. Client gets access token (in memory) + refresh token (in cookie)
 * 3. On token expiry, client calls /api/auth/refresh → server reads cookie, issues new tokens
 * 4. On logout, server clears cookie
 * 
 * Benefits:
 * - XSS can't steal refresh token (HttpOnly)
 * - CSRF protected (SameSite=Strict)
 * - Secure (HTTPS only in production)
 */

import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Lazily create a Supabase service-role client for server-side auth ops.
 * Returns null when the server env isn't configured (callers handle that).
 */
let adminClient: SupabaseClient | null | undefined;

function getSupabaseAdmin(): SupabaseClient | null {
  if (adminClient !== undefined) return adminClient;
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    console.warn(
      '[auth] Supabase admin client not configured ' +
        '(missing SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY)'
    );
    adminClient = null;
    return null;
  }
  adminClient = createClient(url, serviceKey, { auth: { persistSession: false } });
  return adminClient;
}

// Cookie configuration
const COOKIE_NAME = 'sc_refresh_token';
const COOKIE_MAX_AGE = 7 * 24 * 60 * 60; // 7 days in seconds
const COOKIE_PATH = '/';

interface CookieOptions {
  httpOnly: boolean;
  secure: boolean;
  sameSite: 'strict' | 'lax' | 'none';
  maxAge: number;
  path: string;
}

/**
 * Get cookie options based on environment
 */
function getCookieOptions(): CookieOptions {
  const isProduction = process.env.NODE_ENV === 'production';
  
  return {
    httpOnly: true, // Not accessible via JavaScript
    secure: isProduction, // HTTPS only in production
    sameSite: 'strict', // CSRF protection
    maxAge: COOKIE_MAX_AGE,
    path: COOKIE_PATH,
  };
}

/**
 * Serialize cookie for Set-Cookie header
 */
function serializeCookie(name: string, value: string, options: CookieOptions): string {
  let cookie = `${name}=${value}`;
  
  if (options.httpOnly) cookie += '; HttpOnly';
  if (options.secure) cookie += '; Secure';
  if (options.sameSite) cookie += `; SameSite=${options.sameSite}`;
  if (options.maxAge) cookie += `; Max-Age=${options.maxAge}`;
  if (options.path) cookie += `; Path=${options.path}`;
  
  return cookie;
}

/**
 * Set refresh token in HttpOnly cookie
 */
export function setRefreshTokenCookie(
  res: any, // Express Response
  refreshToken: string
): void {
  const options = getCookieOptions();
  const cookie = serializeCookie(COOKIE_NAME, refreshToken, options);
  res.setHeader('Set-Cookie', cookie);
}

/**
 * Clear refresh token cookie
 */
export function clearRefreshTokenCookie(res: any): void {
  const options = { ...getCookieOptions(), maxAge: 0 };
  const cookie = serializeCookie(COOKIE_NAME, '', options);
  res.setHeader('Set-Cookie', cookie);
}

/**
 * Get refresh token from cookie
 */
export function getRefreshTokenFromCookie(req: any): string | null {
  const cookies = req.headers.cookie;
  if (!cookies) return null;

  const cookie = cookies.split(';').find((c: string) => c.trim().startsWith(`${COOKIE_NAME}=`));
  if (!cookie) return null;

  return cookie.split('=')[1]?.trim() || null;
}

/**
 * Refresh session using refresh token from cookie
 */
export async function refreshSession(refreshToken: string): Promise<{
  accessToken: string;
  refreshToken: string;
  user: any;
} | null> {
  const supabase = getSupabaseAdmin();
  if (!supabase) return null;

  try {
    const { data, error } = await supabase.auth.refreshSession({
      refresh_token: refreshToken,
    });

    if (error || !data.session) {
      console.error('[auth] Session refresh failed:', error?.message);
      return null;
    }

    return {
      accessToken: data.session.access_token,
      refreshToken: data.session.refresh_token,
      user: data.user,
    };
  } catch (error) {
    console.error('[auth] Session refresh error:', error);
    return null;
  }
}

/**
 * Middleware: Check if user has valid session
 */
export async function requireAuth(req: any, res: any, next: any): Promise<void> {
  const refreshToken = getRefreshTokenFromCookie(req);
  
  if (!refreshToken) {
    res.status(401).json({ ok: false, error: 'Not authenticated' });
    return;
  }

  const session = await refreshSession(refreshToken);
  if (!session) {
    clearRefreshTokenCookie(res);
    res.status(401).json({ ok: false, error: 'Session expired' });
    return;
  }

  // Attach user to request
  req.user = session.user;
  req.accessToken = session.accessToken;
  
  // Update cookie with new refresh token
  setRefreshTokenCookie(res, session.refreshToken);
  
  next();
}

// ============================================================================
// Express Route Handlers
// ============================================================================

/**
 * POST /api/auth/login
 * Login with email/password and set HttpOnly cookie
 */
export async function handleLogin(req: any, res: any): Promise<void> {
  const { email, password } = req.body;
  
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    res.status(500).json({ ok: false, error: 'Auth not configured' });
    return;
  }

  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !data.session) {
      res.status(401).json({ ok: false, error: error?.message || 'Login failed' });
      return;
    }

    // Set refresh token in HttpOnly cookie
    setRefreshTokenCookie(res, data.session.refresh_token);

    // Return access token (short-lived, in memory) + user info
    res.json({
      ok: true,
      accessToken: data.session.access_token,
      user: data.user,
    });
  } catch (error) {
    console.error('[auth] Login error:', error);
    res.status(500).json({ ok: false, error: 'Login failed' });
  }
}

/**
 * POST /api/auth/logout
 * Clear refresh token cookie
 */
export async function handleLogout(req: any, res: any): Promise<void> {
  const refreshToken = getRefreshTokenFromCookie(req);
  
  if (refreshToken) {
    const supabase = getSupabaseAdmin();
    if (supabase) {
      // Invalidate the refresh token server-side (best-effort — the cookie
      // clear below logs the user out even if this fails).
      try {
        await supabase.auth.admin.signOut(refreshToken);
      } catch {
        /* token may already be expired/revoked */
      }
    }
  }

  // Clear cookie
  clearRefreshTokenCookie(res);
  
  res.json({ ok: true, message: 'Logged out' });
}

/**
 * POST /api/auth/refresh
 * Refresh access token using refresh token from cookie
 */
export async function handleRefresh(req: any, res: any): Promise<void> {
  const refreshToken = getRefreshTokenFromCookie(req);
  
  if (!refreshToken) {
    res.status(401).json({ ok: false, error: 'No refresh token' });
    return;
  }

  const session = await refreshSession(refreshToken);
  
  if (!session) {
    clearRefreshTokenCookie(res);
    res.status(401).json({ ok: false, error: 'Session expired' });
    return;
  }

  // Update cookie with new refresh token
  setRefreshTokenCookie(res, session.refreshToken);

  // Return new access token
  res.json({
    ok: true,
    accessToken: session.accessToken,
    user: session.user,
  });
}

/**
 * GET /api/auth/me
 * Get current user (requires valid session)
 */
export async function handleGetMe(req: any, res: any): Promise<void> {
  // req.user is set by requireAuth middleware
  res.json({
    ok: true,
    user: req.user,
  });
}

// ============================================================================
// Client-Side Integration
// ============================================================================

/**
 * Client-side: Login and store access token in memory
 */
export async function loginWithCookie(
  email: string,
  password: string
): Promise<{ accessToken: string; user: any }> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include', // Include cookies
    body: JSON.stringify({ email, password }),
  });

  const data = await res.json();
  if (!data.ok) {
    throw new Error(data.error || 'Login failed');
  }

  // Access token is returned in response body (stored in memory)
  // Refresh token is in HttpOnly cookie (handled by browser)
  return {
    accessToken: data.accessToken,
    user: data.user,
  };
}

/**
 * Client-side: Logout and clear cookie
 */
export async function logoutWithCookie(): Promise<void> {
  await fetch('/api/auth/logout', {
    method: 'POST',
    credentials: 'include',
  });
}

/**
 * Client-side: Refresh access token
 */
export async function refreshAccessToken(): Promise<string> {
  const res = await fetch('/api/auth/refresh', {
    method: 'POST',
    credentials: 'include', // Sends HttpOnly cookie
  });

  const data = await res.json();
  if (!data.ok) {
    throw new Error(data.error || 'Refresh failed');
  }

  return data.accessToken;
}

/**
 * Client-side: Make authenticated request (auto-refresh on 401)
 */
export async function authenticatedFetch(
  url: string,
  options: RequestInit = {},
  accessToken: string
): Promise<Response> {
  // Add authorization header
  const headers = {
    ...options.headers,
    Authorization: `Bearer ${accessToken}`,
  };

  let res = await fetch(url, { ...options, headers, credentials: 'include' });

  // If 401, try to refresh token
  if (res.status === 401) {
    try {
      const newToken = await refreshAccessToken();
      headers.Authorization = `Bearer ${newToken}`;
      res = await fetch(url, { ...options, headers, credentials: 'include' });
    } catch (error) {
      // Refresh failed - redirect to login
      window.location.href = '/login';
      throw error;
    }
  }

  return res;
}
