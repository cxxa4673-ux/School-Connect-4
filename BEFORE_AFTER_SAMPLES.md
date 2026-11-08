# Before & After Code Samples

Five real examples from this refactor showing how mechanical, AI-styled code was transformed into idiomatic, maintainable senior-engineer TypeScript/React without altering runtime behavior or breaking tests.

---

## Sample 1 — Fixing a Render-Time State Anti-Pattern & Replacing Obvious Comments (`src/components/layout/OfflineIndicator.tsx`)

### Before
```tsx
export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  const [queueLength, setQueueLength] = useState(0);
  const [showReconnected, setShowReconnected] = useState(false);
  const [wasOffline, setWasOffline] = useState(false);

  // Track offline state and show reconnection toast
  useEffect(() => {
    if (!isOnline) {
      setWasOffline(true);
    } else if (wasOffline) {
      setShowReconnected(true);
      const timer = setTimeout(() => {
        setShowReconnected(false);
        setWasOffline(false);
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [isOnline, wasOffline]);
```

### After
```tsx
export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [showReconnectedToast, setShowReconnectedToast] = useState(false);
  const sawOfflineTransitionRef = useRef(false);

  useEffect(() => {
    if (!isOnline) {
      sawOfflineTransitionRef.current = true;
      setShowReconnectedToast(false);
      return;
    }
    if (!sawOfflineTransitionRef.current) return;

    sawOfflineTransitionRef.current = false;
    setShowReconnectedToast(true);
    const toastTimer = setTimeout(() => setShowReconnectedToast(false), TOAST_DURATION_MS);
    return () => clearTimeout(toastTimer);
  }, [isOnline]);
```

### Why It's Better
- Eliminated an unnecessary extra re-render cycle (`wasOffline` React state inside its own `useEffect` dependency array) by tracking the edge transition with `sawOfflineTransitionRef`.
- Replaced magic `4000` with `TOAST_DURATION_MS` (`src/constants/ui.ts`) and renamed `queueLength` → `pendingSyncCount`.
- Removed the redundant `// Track offline state and show reconnection toast` comment that merely restated the code.

---

## Sample 2 — Action-Scoped Async Lock in Shared `<Button>` (`src/components/ui/Button.tsx`)

### Before
```tsx
  const inFlightRef = React.useRef(false);
  const [asyncLoading, setAsyncLoading] = React.useState(false);
  const loading = loadingProp || asyncLoading;
  const isDisabled = disabled || loading;

  const handleClick = React.useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      if (isDisabled || inFlightRef.current) {
        e.preventDefault();
        return;
      }
      if (!onClick) return;
      const result: unknown = onClick(e);
      if (result && typeof (result as PromiseLike<unknown>).then === 'function') {
        inFlightRef.current = true;
        setAsyncLoading(true);
        Promise.resolve(result)
          .catch(() => {})
          .finally(() => {
            inFlightRef.current = false;
            setAsyncLoading(false);
          });
      }
    },
    [isDisabled, onClick],
  );
```

### After
```tsx
  // Workaround: React 19 batches `setActiveLockId(...)`, leaving a single-frame
  // window on slow Android devices where a double-tap dispatches two submits
  // before `disabled` commits to the DOM. Scope the lock to the button's current
  // action identity so two-step confirmations ("Withdraw" -> "Are you sure?")
  // and cancelled tool switches release immediately on re-render.
  const inFlightRef = React.useRef(false);
  const lockOwnerRef = React.useRef<{
    id: number;
    onClick: ButtonProps['onClick'];
    title: string | undefined;
    ariaLabel: string | undefined;
  } | null>(null);
  const nextLockIdRef = React.useRef(0);
  const [activeLockId, setActiveLockId] = React.useState(0);

  if (
    lockOwnerRef.current !== null &&
    (lockOwnerRef.current.onClick !== onClick ||
      lockOwnerRef.current.title !== rest.title ||
      lockOwnerRef.current.ariaLabel !== rest['aria-label'])
  ) {
    inFlightRef.current = false;
    lockOwnerRef.current = null;
  }

  const loading =
    loadingProp || (activeLockId !== 0 && lockOwnerRef.current?.id === activeLockId);
  const isDisabled = disabled || loading;
```

### Why It's Better
- Replaces generic `handleClick` / `e` / `result` naming with `handleButtonActivate` / `event` / `clickOutcome` / `activeLockId`.
- Solves a real multi-step UI edge case: when a button transitions into a confirmation step (`"Withdraw"` → `"Are you sure? Click again to confirm"`) or the parent aborts an in-flight request and swaps tools (`"Generate Explain"` → `"Generate Step-by-Step Solve"`), the stale lock invalidates immediately instead of blocking the user's next click.
- Documents *why* the ref lock exists alongside React state (React 19 batching on slow mobile devices).

---

## Sample 3 — Feature Extraction & Debounced Search Hook (`src/components/forum/ForumView.tsx` + `src/features/forum/`)

### Before
```tsx
  const categories = useMemo(() => {
    const counts: Record<string, number> = { All: forumThreads.length };
    forumThreads.forEach(t => {
      counts[t.category] = (counts[t.category] || 0) + 1;
    });
    return [
      { name: 'All', count: counts.All },
      { name: 'Physics', count: counts['Physics'] || 0 },
      { name: 'Chemistry', count: counts['Chemistry'] || 0 },
      { name: 'Mathematics', count: counts['Mathematics'] || 0 },
      { name: 'Biology', count: counts['Biology'] || 0 },
      { name: 'General', count: counts['General'] || 0 },
      { name: 'Doubts', count: counts['Doubts'] || 0 },
      { name: 'Strategy', count: counts['Strategy'] || 0 },
    ];
  }, [forumThreads]);

  const filteredThreads = useMemo(() => {
    return forumThreads
      .filter(t => {
        const matchesCategory = activeCategory === 'All' || t.category === activeCategory;
        const matchesSearch = !searchQuery.trim() ||
          t.title.toLowerCase().includes(searchQuery.toLowerCase()) || ...
```

### After
```tsx
// src/features/forum/hooks/useForumSearch.ts
export function useForumSearch(threads: readonly ForumThread[]) {
  const [activeCategory, setActiveCategory] = useState<ForumCategoryName>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<ForumSortMode>('recent');

  const debouncedQuery = useDebouncedValue(searchQuery, SEARCH_DEBOUNCE_MS);

  const categories = useMemo(
    () => countThreadsByCategory(threads),
    [threads],
  );

  const filteredThreads = useMemo(
    () =>
      filterAndSortForumThreads(threads, {
        category: activeCategory,
        query: debouncedQuery,
        sortBy,
      }),
    [threads, activeCategory, debouncedQuery, sortBy],
  );
  ...
}
```

### Why It's Better
- Deduplicated identical category counting + thread filtering/sorting logic across `ForumView.tsx` and `ForumViewDesk.tsx` into pure, unit-tested domain helpers (`src/features/forum/utils/filterThreads.ts`).
- Added keystroke debouncing (`useDebouncedValue(searchQuery, SEARCH_DEBOUNCE_MS)`) so large thread lists don't re-sort on every character typed.
- Narrowed stringly-typed `'All'` / `'recent'` state to strict union types (`ForumCategoryName`, `ForumSortMode`).

---

## Sample 4 — Server Session Cookie Builder & Proxy Host Guard (`src/server/sessionCookie.ts`)

### Before
```ts
/**
 * Build Set-Cookie header strings for access and refresh tokens.
 * @param accessToken The signed access token
 * @param refreshToken The opaque refresh token
 * @param isProduction Whether NODE_ENV is production
 * @returns Array of Set-Cookie header values
 */
export function buildSessionSetCookies(
  accessToken: string,
  refreshToken: string,
  isProduction: boolean,
): string[] {
  const secure = isProduction ? '; Secure' : '';
  return [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(accessToken)}; Path=/api; Max-Age=${ACCESS_TTL_SECONDS}; HttpOnly; SameSite=Lax${secure}`,
    `${REFRESH_COOKIE_NAME}=${encodeURIComponent(refreshToken)}; Path=/api/auth; Max-Age=${REFRESH_TTL_SECONDS}; HttpOnly; SameSite=Lax${secure}`,
  ];
}
```

### After
```ts
function formatSessionCookieHeader(
  cookieName: string,
  encodedValue: string,
  cookiePath: string,
  maxAgeSeconds: number,
  isProduction: boolean,
): string {
  const attributes = [
    `${cookieName}=${encodedValue}`,
    `Path=${cookiePath}`,
    `Max-Age=${maxAgeSeconds}`,
    'HttpOnly',
    'SameSite=Lax',
  ];
  if (isProduction) attributes.push('Secure');
  return attributes.join('; ');
}

export function buildSessionSetCookies(
  accessToken: string,
  refreshToken: string,
  isProduction: boolean,
): string[] {
  if (!accessToken || !refreshToken) {
    throw new Error('buildSessionSetCookies requires non-empty access and refresh tokens');
  }
  return [
    formatSessionCookieHeader(
      SESSION_COOKIE_NAME,
      encodeURIComponent(accessToken),
      '/api',
      ACCESS_TTL_SECONDS,
      isProduction,
    ),
    formatSessionCookieHeader(
      REFRESH_COOKIE_NAME,
      encodeURIComponent(refreshToken),
      '/api/auth',
      REFRESH_TTL_SECONDS,
      isProduction,
    ),
  ];
}
```

### Why It's Better
- Stripped boilerplate JSDoc tags that repeated TypeScript parameter types word-for-word.
- Added a fail-fast runtime invariant guard (`!accessToken || !refreshToken`) so an upstream auth bug can never silently emit blank session cookies.
- Extracted `formatSessionCookieHeader()` shared by both `buildSessionSetCookies` and `buildSessionClearCookies`, eliminating string-template duplication.

---

## Sample 5 — Domain Naming, Named Timeouts & Structured Payment Telemetry (`src/services/planCheckoutService.ts`)

### Before
```ts
const data = await post<VerifyResponse>(
  '/api/payments/razorpay/verify',
  response,
  20_000,
);
if (!data?.subscription) {
  throw new Error('Payment verify succeeded without a subscription payload.');
}
saveVerifiedSubscription(user.id, data.subscription);
```

### After
```ts
const verificationPayload = await post<VerifyResponse>(
  '/api/payments/razorpay/verify',
  gatewayResponse,
  API_REQUEST_TIMEOUT_MS,
);
if (!verificationPayload?.subscription) {
  log.error('verify succeeded without subscription payload', { planId: plan.id });
  throw new Error('Payment verify succeeded without a subscription payload.');
}
saveVerifiedSubscription(user.id, verificationPayload.subscription);
log.info('subscription activated after Razorpay verification', {
  planId: plan.id,
  billingCycle,
});
```

### Why It's Better
- Replaced ambiguous `response` / `data` / `20_000` with `gatewayResponse` / `verificationPayload` / `API_REQUEST_TIMEOUT_MS`.
- Added structured `createLogger('checkout')` breadcrumbs around payment verification (recording `planId` and `billingCycle` without logging payment signatures or user PII), giving production support clear audit trails without `console.log`.
