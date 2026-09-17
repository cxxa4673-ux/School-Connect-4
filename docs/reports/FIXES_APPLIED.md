# Fixes Applied: Auto-Logout & Permission Denied Issues

## Problems Identified

### Problem 1: Automatic Logout (baar baar logout ho jaata hai)
**Root Cause:** The session revalidation system was too aggressive and didn't distinguish between:
- **Network errors** (temporary, session still valid)
- **Auth errors** (session actually invalid/expired)

Every 60 seconds, the app called `getUser()` which makes a network request. If the network was slow or temporarily unavailable, the app would immediately log the user out - even though their session was still valid.

**Additional Issue:** The `subscribeAuth` handler would immediately set `isAuthenticated(false)` whenever it received a null session event, without checking if it was a transient token refresh race or an actual sign-out.

### Problem 2: Permission Denied for Questions Table
**Root Cause:** Migration 004 implemented column-level security on the `questions` table to prevent cheating:
```sql
REVOKE SELECT ON questions FROM anon, authenticated;
GRANT SELECT (id, test_id, subject, chapter, topic, exam_type, year, shift_or_set,
              question_text, question_type, options, difficulty, tags)
      ON questions TO anon, authenticated;
```

The app was trying to do `select('*')` on the `questions` table, which failed because:
1. Table-level SELECT was revoked
2. Only specific columns were granted back
3. PostgREST rejected the wildcard query

**Additional Issue:** The app was trying to upsert questions for ALL users, but Migration 005 restricted INSERT/UPDATE to teachers/institution_admins only. Student users would always get "permission denied" errors that showed up in the sync banner.

### Problem 3: Retry Button Caused Logout
**Root Cause:** The SyncErrorBanner's retry button called `window.location.reload()`, which:
1. Triggered a full page reload
2. Re-ran auth hydration
3. Could trigger session revalidation during a network issue
4. Potentially logged the user out

---

## Fixes Implemented

### 1. Smarter Session Revalidation (`src/services/authService.ts`)
**Changed:** `revalidateSession()` now distinguishes between network errors and auth errors.

**Before:**
```typescript
const { data, error } = await supabase.auth.getUser();
if (error || !data.user) {
  return { valid: false, reason: error?.message || 'No user' };
}
```

**After:**
```typescript
const { data, error } = await supabase.auth.getUser();
if (error) {
  const isAuthError = /invalid.*(token|claim|jwt|session)|user.*not found|session.*expired|not.*authenticated/i.test(msg);
  if (isAuthError) {
    return { valid: false, reason: error.message };
  }
  // Network error - session is probably still valid
  return { valid: true, transient: true, reason: error.message };
}
```

**Result:** Network timeouts, 500 errors, DNS failures no longer cause logout. Only explicit auth failures (invalid token, expired session, user not found) trigger logout.

### 2. Grace Period for Session Validation (`src/context/AppContext.tsx`)
**Changed:** Added a grace period - only logout after 3 consecutive failures, not 1.

**Before:**
```typescript
const { valid, reason } = await revalidateSession();
if (cancelled || valid) return;
// Immediate logout on first failure
await signout();
setIsAuthenticated(false);
```

**After:**
```typescript
const { valid, reason, transient } = await revalidateSession();
if (valid) {
  consecutiveFailures = 0;
  return;
}
consecutiveFailures++;
if (consecutiveFailures < MAX_FAILURES_BEFORE_LOGOUT) return;
// Only logout after 3 consecutive failures
await signout();
```

**Also Changed:**
- Increased check interval from 60 seconds to 2 minutes (less aggressive)
- Added 5-second delay before first check (gives session time to hydrate)

**Result:** A single network hiccup no longer kicks the user out. The session must fail 3 times in a row (6 minutes) before logout.

### 3. Event-Aware Auth Handler (`src/lib/supabase.ts` & `src/context/AppContext.tsx`)
**Changed:** `subscribeAuth` now passes the event type, and the handler uses it to distinguish transient events.

**Before:**
```typescript
export function subscribeAuth(
  onSession: (session: Session | null) => void
): () => void {
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    onSession(session);  // Event type discarded
  });
}
```

**After:**
```typescript
export function subscribeAuth(
  onSession: (session: Session | null, event: AuthChangeEvent) => void
): () => void {
  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    onSession(session, event as AuthChangeEvent);
  });
}
```

**Handler Logic:**
```typescript
if (hasSeenSession && event !== 'SIGNED_OUT' && event !== 'INITIAL_SESSION') {
  // We had a valid session, and this isn't an explicit sign-out
  // Likely a transient race - defer to revalidation poll
  return;
}
// Genuine sign-out or no session ever
setIsAuthenticated(false);
```

**Result:** Token refresh races and transient null sessions no longer cause immediate logout.

### 4. Read from Safe View (`src/services/dataService.ts`)
**Changed:** Questions are now fetched from `questions_safe` view instead of the `questions` table.

**Added:**
```typescript
const READ_VIEW_MAP: Partial<Record<CollectionKey, string>> = {
  questions: 'questions_safe',
};
```

**Modified `fetchCollection`:**
```typescript
const readSource = READ_VIEW_MAP[collection] || table;
let query = supabase.from(readSource).select('*')
```

**Result:** Reading questions now works because the view only exposes the columns that were granted. Writes still go to the base table (which is correct).

### 5. Skip Question Writes for Students (`src/context/AppContext.tsx`)
**Changed:** Questions are only upserted for teachers/institution_admins.

**Before:**
```typescript
useEffect(() => {
  upsertCollection('questions', questions as unknown as Record<string, unknown>[]);
}, [questions]);
```

**After:**
```typescript
useEffect(() => {
  // Migration 005 restricts question writes to teachers/institution_admins only
  if (currentUser.role !== 'teacher' && currentUser.role !== 'institution_admin') return;
  upsertCollection('questions', questions as unknown as Record<string, unknown>[]);
}, [questions, currentUser.role]);
```

**Result:** Students no longer trigger "permission denied" errors when the questions state changes. The sync banner won't show permanent errors that nothing can fix.

### 6. Soft Retry Instead of Page Reload (`src/components/layout/SyncErrorBanner.tsx`)
**Changed:** Retry button now does a soft retry without reloading the page.

**Before:**
```typescript
onClick={() => {
  refreshSyncErrors();
  window.location.reload();  // Full page reload - dangerous!
}}
```

**After:**
```typescript
const handleRetry = async () => {
  if (retrying) return;
  setRetrying(true);
  try {
    refreshSyncErrors();  // Soft retry - no auth re-hydration
  } finally {
    setTimeout(() => setRetrying(false), 1500);
  }
};
```

**Result:** Clicking retry no longer risks logging the user out.

### 7. Actually Re-fetch on Retry (`src/context/AppContext.tsx` & `src/services/dataService.ts`)
**Changed:** `refreshSyncErrors` now triggers a real re-fetch instead of just re-reading the error map.

**Added to `dataService.ts`:**
```typescript
export function clearAllCollectionErrors(): void {
  collectionErrors.clear();
}
```

**Modified `AppContext.tsx`:**
```typescript
const [syncRetryCount, setSyncRetryCount] = useState(0);
const refreshSyncErrors = () => {
  clearAllCollectionErrors();  // Clear stale errors
  setDataSyncErrors({});
  setSyncRetryCount((c) => c + 1);  // Trigger re-fetch
};
```

**Added to hydration useEffect:**
```typescript
}, [currentUser.id, currentUser.role, currentUser.institutionId, currentUser.accountType, syncRetryCount]);
```

**Result:** Clicking retry now actually re-fetches all data from the backend and clears the banner if successful.

---

## Summary

### What Users Will Experience Now:

1. **No more random logouts** - Network hiccups, slow connections, and temporary server issues no longer kick users out. The session must fail 3 times in a row (over 6 minutes) before logout.

2. **Questions load correctly** - Students can now see questions without "permission denied" errors. The app reads from the safe view that only exposes non-answer columns.

3. **Clean sync banner** - Students no longer see permanent "permission denied for questions" errors in the sync banner (those errors were caused by the app trying to write questions as a student, which RLS correctly blocks).

4. **Retry actually works** - Clicking "Retry" on the sync banner now re-fetches data without reloading the page, so it won't trigger auth issues.

5. **Better error messages** - The app now distinguishes between "network is down" (transient, keep session) and "session expired" (real auth failure, need to re-login).

### Technical Improvements:

- Session validation is 2x less aggressive (2 min instead of 1 min)
- Grace period prevents false-positive logouts
- Column-level security works correctly with the app's data layer
- Role-based write permissions are respected
- Error tracking is properly cleared on retry
- No more dangerous full-page reloads on retry

All fixes are backward compatible and don't change the user interface or workflow.
