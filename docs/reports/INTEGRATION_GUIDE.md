# 🔌 Integration Guide - How to Use New Features

## ✅ Quick Start - 5 Minutes Setup

### Step 1: Initialize on App Load

Add this to your `App.tsx` or main component:

```typescript
import { useEffect } from 'react';
import { preferencesManager } from './lib/preferences';
import { offlineSync } from './services/offlineSync';

function App() {
  useEffect(() => {
    // Initialize preferences when user logs in
    if (currentUser) {
      preferencesManager.init(currentUser.id);
      preferencesManager.applyAll(); // Apply theme, font size, etc.
    }
  }, [currentUser]);

  return (
    <>
      {/* Add offline indicator */}
      <OfflineIndicator />
      {/* Rest of your app */}
    </>
  );
}
```

### Step 2: Add Offline Indicator

Import and add the offline indicator component:

```typescript
import { OfflineIndicator } from './components/layout/OfflineIndicator';

function App() {
  return (
    <>
      <OfflineIndicator />
      {/* Your existing app components */}
    </>
  );
}
```

### Step 3: Add Preferences Settings UI

Add the preferences settings component to your settings page:

```typescript
import { UserPreferencesSettings } from './components/settings/UserPreferencesSettings';

function SettingsPage() {
  return (
    <div className="max-w-2xl mx-auto p-6">
      <h1 className="text-2xl font-bold mb-6">Settings</h1>
      
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
        <h2 className="text-xl font-semibold mb-4">Preferences</h2>
        <UserPreferencesSettings />
      </div>
    </div>
  );
}
```

---

## 📦 Feature Integration Examples

### 1. Cache Questions for Offline Use

In your questions fetching logic:

```typescript
import { questionsCache, cacheTestQuestions } from './lib/cacheManager';

// When loading questions for a test
async function loadTestQuestions(testId: string) {
  const questions = await questionsCache.get(testId, async () => {
    // This runs only if cache is stale or missing
    const response = await fetch(`/api/tests/${testId}/questions`);
    const data = await response.json();
    return data.questions;
  });
  
  return questions;
}

// After fetching, cache for offline
async function fetchAndCacheTest(testId: string) {
  const questions = await fetch(`/api/tests/${testId}/questions`).then(r => r.json());
  
  // Cache for offline use
  await cacheTestQuestions(testId, questions);
  
  return questions;
}
```

### 2. Auto-Save Test Attempts

In your test-taking component:

```typescript
import { useEffect } from 'react';
import { saveTestAttemptDraft, loadTestAttemptDraft, deleteTestAttemptDraft } from './lib/drafts';
import { queueTestSubmission } from './services/offlineSync';

function TestTakingComponent({ testId, userId }) {
  const [answers, setAnswers] = useState({});
  const [timeSpent, setTimeSpent] = useState(0);
  const [currentQuestion, setCurrentQuestion] = useState(0);

  // Load saved draft on mount
  useEffect(() => {
    async function loadDraft() {
      const draft = await loadTestAttemptDraft(userId, testId);
      if (draft) {
        const resume = confirm(`You have an in-progress test (${Object.keys(draft.answers).length} questions answered). Resume?`);
        if (resume) {
          setAnswers(draft.answers);
          setTimeSpent(draft.timeSpent);
          setCurrentQuestion(draft.currentQuestionIndex);
        }
      }
    }
    loadDraft();
  }, [userId, testId]);

  // Auto-save every 30 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      saveTestAttemptDraft({
        testId,
        userId,
        answers,
        timeSpent,
        currentQuestionIndex: currentQuestion,
        markedForReview: [],
        startedAt: Date.now() - timeSpent * 1000,
        lastSavedAt: Date.now(),
      });
    }, 30000); // 30 seconds

    return () => clearInterval(interval);
  }, [answers, timeSpent, currentQuestion, testId, userId]);

  // Submit test
  async function submitTest() {
    const attempt = {
      testId,
      userId,
      answers,
      timeSpent,
      submittedAt: Date.now(),
    };

    try {
      // Try to submit online
      await fetch('/api/tests/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(attempt),
      });
      
      // Delete draft after successful submit
      await deleteTestAttemptDraft(userId, testId);
      alert('Test submitted successfully!');
    } catch (error) {
      // Offline - queue for later
      await queueTestSubmission(attempt);
      alert('Test saved! Will submit when back online.');
    }
  }

  return (
    <div>
      {/* Your test UI */}
      <button onClick={submitTest}>Submit Test</button>
    </div>
  );
}
```

### 3. Use Preferences in Components

```typescript
import { usePreferences } from './lib/preferences';

function MyComponent() {
  const { preferences, setPreference } = usePreferences();

  return (
    <div className={preferences.compactMode ? 'compact' : ''}>
      <p>Current theme: {preferences.theme}</p>
      <p>Font size: {preferences.fontSize}</p>
      
      <button onClick={() => setPreference('theme', 'dark')}>
        Switch to Dark Mode
      </button>
    </div>
  );
}
```

### 4. Show Sync Status

```typescript
import { useSyncStatus } from './services/offlineSync';

function SyncStatusBadge() {
  const status = useSyncStatus();

  if (!status.isOnline) {
    return <span className="badge bg-red-500">Offline</span>;
  }

  if (status.queueLength > 0) {
    return <span className="badge bg-yellow-500">Syncing {status.queueLength}...</span>;
  }

  return <span className="badge bg-green-500">Online</span>;
}
```

---

## 🎨 Theme Integration

The preferences system automatically applies theme to `document.documentElement`. Make sure your CSS uses the `dark` class:

```css
/* index.css or tailwind config */
:root {
  --bg-primary: #ffffff;
  --text-primary: #000000;
}

.dark {
  --bg-primary: #1a1a1a;
  --text-primary: #ffffff;
}

/* Or use Tailwind's dark: variant */
.bg-primary {
  background-color: var(--bg-primary);
}
```

---

## 🔧 Backend Setup (HttpOnly Cookies)

Add these routes to your `server.ts`:

```typescript
import { handleLogin, handleLogout, handleRefresh } from './src/server/authCookies';

// Add these routes
app.post('/api/auth/cookie-login', handleLogin);
app.post('/api/auth/cookie-logout', handleLogout);
app.post('/api/auth/cookie-refresh', handleRefresh);
```

Then use in your frontend:

```typescript
import { loginWithCookie, logoutWithCookie } from './server/authCookies';

// Login
const { accessToken, user } = await loginWithCookie(email, password);
sessionStorage.setItem('access_token', accessToken);

// Logout
await logoutWithCookie();
sessionStorage.removeItem('access_token');
```

---

## 📱 PWA Setup

### 1. Create `public/manifest.json`:

```json
{
  "name": "School Connect",
  "short_name": "SchoolConnect",
  "description": "Your complete learning platform",
  "start_url": "/",
  "display": "standalone",
  "background_color": "#ffffff",
  "theme_color": "#3b82f6",
  "icons": [
    {
      "src": "/icon-192.png",
      "sizes": "192x192",
      "type": "image/png"
    },
    {
      "src": "/icon-512.png",
      "sizes": "512x512",
      "type": "image/png"
    }
  ]
}
```

### 2. Add to `index.html`:

```html
<link rel="manifest" href="/manifest.json">
<meta name="theme-color" content="#3b82f6">
<link rel="apple-touch-icon" href="/icon-192.png">
```

### 3. Create icons:
- `public/icon-192.png` (192x192)
- `public/icon-512.png` (512x512)

---

## 🧪 Testing Checklist

### Offline Mode
1. Open app
2. DevTools → Network → Offline
3. Navigate around
4. ✅ App should work, show "Offline" indicator

### Auto-Save
1. Start a test
2. Answer some questions
3. Close browser (don't submit)
4. Reopen app
5. ✅ Should prompt "Resume test?"

### Preferences
1. Change theme to dark
2. Refresh page
3. ✅ Dark theme persists
4. Login on another device
5. ✅ Same theme (synced from server)

### Caching
1. Load questions page (online)
2. Turn off internet
3. Navigate to questions again
4. ✅ Questions load from cache

### Sync Queue
1. Turn off internet
2. Submit a test
3. ✅ Shows "Queued for sync" message
4. Turn internet back on
5. ✅ Auto-sync, success message

---

## 🐛 Troubleshooting

### "Preferences not syncing"
- Check that `SUPABASE_URL` and `SUPABASE_ANON_KEY` are set
- Verify user is logged in
- Check browser console for errors

### "Offline indicator not showing"
- Make sure `<OfflineIndicator />` is in your App component
- Check that `offlineSync` service is imported

### "Cache not working"
- Check browser DevTools → Application → IndexedDB
- Verify `SchoolConnectDB` exists
- Check storage quota (DevTools → Application → Storage)

### "Draft not saving"
- Check browser console for errors
- Verify IndexedDB is available
- Check that `saveTestAttemptDraft` is being called

---

## 📊 Performance Monitoring

Add this to monitor cache performance:

```typescript
import { questionsCache } from './lib/cacheManager';

async function showCacheStats() {
  const stats = await questionsCache.getStats();
  console.log(`Cache: ${stats.count} items, ${(stats.totalSize / 1024 / 1024).toFixed(2)} MB`);
}

// Call periodically
setInterval(showCacheStats, 60000);
```

---

## 🚀 Production Deployment

### 1. Build
```bash
npm run build
```

### 2. Deploy
Deploy the `dist/` folder to Vercel/Netlify/your server

### 3. Verify
- ✅ Service worker registers
- ✅ Offline mode works
- ✅ Preferences sync
- ✅ Auto-save works
- ✅ PWA installable

---

## 📚 Additional Resources

- `IMPLEMENTATION_COMPLETE.md` - Full feature list
- `OFFLINE_AND_CACHING_GUIDE.md` - Detailed technical guide
- `FIXES_APPLIED.md` - Previous bug fixes

---

## 💡 Pro Tips

### Preload Important Data
```typescript
// In App.tsx after login
await questionsCache.preload([
  { key: 'important_test_1', fetcher: () => fetchTest('important_test_1') },
  { key: 'important_test_2', fetcher: () => fetchTest('important_test_2') },
]);
```

### Clear Cache on Logout
```typescript
async function handleLogout() {
  await questionsCache.clearAll();
  await testsCache.clearAll();
  await logoutWithCookie();
}
```

### Show Cache Status
```typescript
const [cacheStatus, setCacheStatus] = useState({ count: 0, size: 0 });

useEffect(() => {
  questionsCache.getStats().then(setCacheStatus);
}, []);

return <p>Cached: {cacheStatus.count} tests ({(cacheStatus.size / 1024).toFixed(0)} KB)</p>;
```

---

## 🎉 You're All Set!

Sab integrate ho gaya hai! Ab:

1. ✅ Offline mode works
2. ✅ Auto-save prevents data loss
3. ✅ Preferences sync across devices
4. ✅ Fast loading with caching
5. ✅ PWA features ready

**Test karo aur deploy karo!** 🚀
