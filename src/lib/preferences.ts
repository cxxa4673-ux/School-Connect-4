/**
 * User Preferences System
 * 
 * Manages user preferences that persist across devices:
 * - Theme (light/dark/auto)
 * - Font size (small/medium/large)
 * - Language (en/hi/etc)
 * - Notification settings
 * - UI preferences (sidebar, layout, etc)
 * 
 * Storage:
 * - Local: IndexedDB (instant access)
 * - Remote: Supabase profiles table (sync across devices)
 * 
 * Sync Strategy:
 * - Load from local cache first (fast)
 * - Sync from server in background
 * - Auto-sync changes to server (debounced)
 */

import { useState, useEffect } from 'react';
import { storage, STORES } from './storage';
import { getSupabase } from './supabase';
import { isMissingColumnError } from '../services/dataService';

// Preference keys
export const PREF_KEYS = {
  THEME: 'theme',
  FONT_SIZE: 'fontSize',
  LANGUAGE: 'language',
  NOTIFICATIONS: 'notifications',
  SIDEBAR_COLLAPSED: 'sidebarCollapsed',
  COMPACT_MODE: 'compactMode',
  AUTO_PLAY_AUDIO: 'autoPlayAudio',
  SHOW_HINTS: 'showHints',
  TEST_TIMER_STYLE: 'testTimerStyle',
} as const;

export type Theme = 'light' | 'dark' | 'auto';
export type FontSize = 'small' | 'medium' | 'large';
export type Language = 'en' | 'hi' | 'auto';
export type TestTimerStyle = 'countdown' | 'elapsed' | 'both';

export interface UserPreferences {
  // Appearance
  theme: Theme;
  fontSize: FontSize;
  compactMode: boolean;
  sidebarCollapsed: boolean;

  // Language
  language: Language;

  // Notifications
  notifications: {
    email: boolean;
    push: boolean;
    testReminders: boolean;
    doubtReplies: boolean;
    announcements: boolean;
  };

  // Study preferences
  autoPlayAudio: boolean;
  showHints: boolean;
  testTimerStyle: TestTimerStyle;

  // Metadata
  lastSyncedAt?: number;
  lastUpdatedAt?: number;
}

// Default preferences
const DEFAULT_PREFERENCES: UserPreferences = {
  theme: 'auto',
  fontSize: 'medium',
  compactMode: false,
  sidebarCollapsed: false,
  language: 'auto',
  notifications: {
    email: true,
    push: true,
    testReminders: true,
    doubtReplies: true,
    announcements: true,
  },
  autoPlayAudio: false,
  showHints: true,
  testTimerStyle: 'countdown',
};

// Local storage key
const LOCAL_PREFS_KEY = 'user_preferences';

// Sync debounce interval (2 seconds)
const SYNC_DEBOUNCE = 2000;

class PreferencesManager {
  private preferences: UserPreferences = { ...DEFAULT_PREFERENCES };
  private syncTimer: number | null = null;
  private listeners: Set<(prefs: UserPreferences) => void> = new Set();
  private initialized = false;

  constructor() {
    // Load preferences on init
    this.load();
  }

  /**
   * Initialize preferences (load from cache, sync from server)
   */
  async init(userId: string): Promise<void> {
    if (this.initialized) return;

    // Load from local cache first
    await this.loadFromLocal();

    // Sync from server in background
    this.syncFromServer(userId);

    this.initialized = true;
  }

  /**
   * Get current preferences
   */
  get(): UserPreferences {
    return { ...this.preferences };
  }

  /**
   * Get a specific preference
   */
  getValue<K extends keyof UserPreferences>(key: K): UserPreferences[K] {
    return this.preferences[key];
  }

  /**
   * Set a preference (auto-syncs to server)
   */
  async set<K extends keyof UserPreferences>(
    key: K,
    value: UserPreferences[K]
  ): Promise<void> {
    this.preferences[key] = value;
    this.preferences.lastUpdatedAt = Date.now();

    // Save to local storage
    await this.saveToLocal();

    // Notify listeners
    this.notifyListeners();

    // Debounced sync to server
    this.scheduleServerSync();
  }

  /**
   * Update multiple preferences
   */
  async update(updates: Partial<UserPreferences>): Promise<void> {
    Object.assign(this.preferences, updates);
    this.preferences.lastUpdatedAt = Date.now();

    await this.saveToLocal();
    this.notifyListeners();
    this.scheduleServerSync();
  }

  /**
   * Reset to defaults
   */
  async reset(): Promise<void> {
    this.preferences = { ...DEFAULT_PREFERENCES, lastUpdatedAt: Date.now() };
    await this.saveToLocal();
    this.notifyListeners();
    this.scheduleServerSync();
  }

  /**
   * Subscribe to preference changes
   */
  subscribe(listener: (prefs: UserPreferences) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * Apply theme to document
   */
  applyTheme(): void {
    if (typeof document === 'undefined') return;

    const theme = this.preferences.theme;
    const root = document.documentElement;

    // matchMedia is missing in some test envs (jsdom) and very old browsers —
    // fall back to light theme instead of crashing the whole app.
    const mediaQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : null;

    if (theme === 'auto') {
      // Use system preference
      root.classList.toggle('dark', mediaQuery?.matches ?? false);
    } else {
      root.classList.toggle('dark', theme === 'dark');
    }

    // Listen for system theme changes
    if (theme === 'auto' && mediaQuery) {
      const onChange = (e: MediaQueryListEvent) => {
        root.classList.toggle('dark', e.matches);
      };
      if (typeof mediaQuery.addEventListener === 'function') {
        mediaQuery.addEventListener('change', onChange);
      } else if (typeof (mediaQuery as MediaQueryList & { addListener?: unknown }).addListener === 'function') {
        // Safari < 14 fallback
        (mediaQuery as unknown as { addListener: (t: string, l: (e: MediaQueryListEvent) => void) => void }).addListener('change', onChange);
      }
    }
  }

  /**
   * Apply font size to document
   */
  applyFontSize(): void {
    if (typeof document === 'undefined') return;

    const root = document.documentElement;
    root.classList.remove('font-small', 'font-medium', 'font-large');
    root.classList.add(`font-${this.preferences.fontSize}`);
  }

  /**
   * Apply all preferences to document
   */
  applyAll(): void {
    this.applyTheme();
    this.applyFontSize();
  }

  // ========================================================================
  // Private methods
  // ========================================================================

  private async load(): Promise<void> {
    await this.loadFromLocal();
  }

  private async loadFromLocal(): Promise<void> {
    try {
      const cached = await storage.get<UserPreferences>(STORES.PREFERENCES, LOCAL_PREFS_KEY);
      if (cached) {
        this.preferences = { ...DEFAULT_PREFERENCES, ...cached };
        console.info('[prefs] Loaded from local cache');
      }
    } catch (error) {
      console.warn('[prefs] Failed to load from local cache:', error);
    }
  }

  private async saveToLocal(): Promise<void> {
    try {
      await storage.put(STORES.PREFERENCES, {
        key: LOCAL_PREFS_KEY,
        ...this.preferences,
      });
    } catch (error) {
      console.warn('[prefs] Failed to save to local cache:', error);
    }
  }

  private async syncFromServer(userId: string): Promise<void> {
    const supabase = getSupabase();
    if (!supabase) return;

    try {
      // No authenticated session → the profiles row is unreachable and the read
      // would only surface an RLS/anon error. Skip quietly.
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData.session) return;

      const { data, error } = await supabase
        .from('profiles')
        .select('preferences')
        .eq('id', userId)
        .single();

      if (error) {
        // The `preferences` column is added by migration 020; on a project that
        // has not applied it yet the column is absent, so the sync can never
        // work — treat it as "no server prefs yet" instead of a hard error.
        if (isMissingColumnError(error.message, 'preferences')) return;
        console.warn('[prefs] Failed to sync from server:', error);
        return;
      }

      if (data?.preferences) {
        const serverPrefs = data.preferences as Partial<UserPreferences>;
        
        // Merge: server wins if it's newer
        const serverTime = serverPrefs.lastUpdatedAt || 0;
        const localTime = this.preferences.lastUpdatedAt || 0;

        if (serverTime > localTime) {
          this.preferences = { ...DEFAULT_PREFERENCES, ...serverPrefs };
          await this.saveToLocal();
          this.notifyListeners();
          console.info('[prefs] Synced from server (newer)');
        }
      }
    } catch (error) {
      console.warn('[prefs] Server sync failed:', error);
    }
  }

  private scheduleServerSync(): void {
    if (this.syncTimer) {
      clearTimeout(this.syncTimer);
    }

    this.syncTimer = window.setTimeout(() => {
      this.syncToServer();
    }, SYNC_DEBOUNCE);
  }

  private async syncToServer(): Promise<void> {
    const supabase = getSupabase();
    if (!supabase) return;

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase
        .from('profiles')
        .update({ preferences: this.preferences })
        .eq('id', user.id);

      if (error) {
        // Column not migrated yet (migration 020) — cross-device prefs simply
        // stay local until then; no need to alarm the user.
        if (isMissingColumnError(error.message, 'preferences')) return;
        console.warn('[prefs] Failed to sync to server:', error);
        return;
      }

      this.preferences.lastSyncedAt = Date.now();
      await this.saveToLocal();
      console.info('[prefs] Synced to server');
    } catch (error) {
      console.warn('[prefs] Server sync failed:', error);
    }
  }

  private notifyListeners(): void {
    const prefs = this.get();
    this.listeners.forEach((listener) => {
      try {
        listener(prefs);
      } catch (error) {
        console.error('[prefs] Listener error:', error);
      }
    });
  }
}

// Singleton instance
export const preferencesManager = new PreferencesManager();

// ============================================================================
// React Hook
// ============================================================================

/**
 * React hook for using preferences in components
 */
export function usePreferences() {
  const [preferences, setPreferences] = useState<UserPreferences>(
    preferencesManager.get()
  );

  useEffect(() => {
    const unsubscribe = preferencesManager.subscribe((prefs) => {
      setPreferences(prefs);
    });
    return unsubscribe;
  }, []);

  const setPreference = async <K extends keyof UserPreferences>(
    key: K,
    value: UserPreferences[K]
  ) => {
    await preferencesManager.set(key, value);
  };

  const updatePreferences = async (updates: Partial<UserPreferences>) => {
    await preferencesManager.update(updates);
  };

  const resetPreferences = async () => {
    await preferencesManager.reset();
  };

  return {
    preferences,
    setPreference,
    updatePreferences,
    resetPreferences,
  };
}

// ============================================================================
// Convenience functions
// ============================================================================

export const getTheme = () => preferencesManager.getValue('theme');
export const setTheme = (theme: Theme) => preferencesManager.set('theme', theme);

export const getFontSize = () => preferencesManager.getValue('fontSize');
export const setFontSize = (size: FontSize) => preferencesManager.set('fontSize', size);

export const getLanguage = () => preferencesManager.getValue('language');
export const setLanguage = (lang: Language) => preferencesManager.set('language', lang);

export const getNotifications = () => preferencesManager.getValue('notifications');
export const setNotifications = (notif: UserPreferences['notifications']) =>
  preferencesManager.set('notifications', notif);
