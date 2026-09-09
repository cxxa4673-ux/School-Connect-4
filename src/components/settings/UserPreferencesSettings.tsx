import React from 'react';
import { usePreferences } from '../../lib/preferences';
import type { Theme, FontSize, Language } from '../../lib/preferences';

/**
 * UserPreferencesSettings - UI for managing user preferences
 * 
 * Features:
 * - Theme selection (light/dark/auto)
 * - Font size (small/medium/large)
 * - Language preference
 * - Auto-saves and syncs across devices
 */
export function UserPreferencesSettings() {
  const { preferences, setPreference } = usePreferences();

  return (
    <div className="space-y-6">
      {/* Theme Selection */}
      <div className="space-y-2">
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
          Theme
        </label>
        <select
          value={preferences.theme}
          onChange={(e) => setPreference('theme', e.target.value as Theme)}
          className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        >
          <option value="light">☀️ Light</option>
          <option value="dark">🌙 Dark</option>
          <option value="auto">🔄 Auto (System)</option>
        </select>
        <p className="text-xs text-gray-500 dark:text-gray-400">
          {preferences.theme === 'auto' ? 'Follows your device theme' : `Using ${preferences.theme} theme`}
        </p>
      </div>

      {/* Font Size */}
      <div className="space-y-2">
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
          Font Size
        </label>
        <select
          value={preferences.fontSize}
          onChange={(e) => setPreference('fontSize', e.target.value as FontSize)}
          className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        >
          <option value="small">Small (14px)</option>
          <option value="medium">Medium (16px)</option>
          <option value="large">Large (18px)</option>
        </select>
        <p className="text-xs text-gray-500 dark:text-gray-400">
          Current: {preferences.fontSize} - affects all text in the app
        </p>
      </div>

      {/* Language */}
      <div className="space-y-2">
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
          Language
        </label>
        <select
          value={preferences.language}
          onChange={(e) => setPreference('language', e.target.value as Language)}
          className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        >
          <option value="auto">🌐 Auto (Browser)</option>
          <option value="en">🇬🇧 English</option>
          <option value="hi">🇮🇳 हिंदी (Hindi)</option>
        </select>
        <p className="text-xs text-gray-500 dark:text-gray-400">
          {preferences.language === 'auto' ? 'Uses your browser language' : `App language: ${preferences.language}`}
        </p>
      </div>

      {/* UI Preferences */}
      <div className="space-y-3">
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
          UI Preferences
        </label>
        
        <div className="space-y-2">
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={preferences.compactMode}
              onChange={(e) => setPreference('compactMode', e.target.checked)}
              className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
            />
            <span className="text-sm text-gray-700 dark:text-gray-300">
              Compact Mode (less spacing)
            </span>
          </label>

          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={preferences.sidebarCollapsed}
              onChange={(e) => setPreference('sidebarCollapsed', e.target.checked)}
              className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
            />
            <span className="text-sm text-gray-700 dark:text-gray-300">
              Collapse Sidebar by Default
            </span>
          </label>

          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={preferences.showHints}
              onChange={(e) => setPreference('showHints', e.target.checked)}
              className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
            />
            <span className="text-sm text-gray-700 dark:text-gray-300">
              Show Help Hints
            </span>
          </label>

          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={preferences.autoPlayAudio}
              onChange={(e) => setPreference('autoPlayAudio', e.target.checked)}
              className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
            />
            <span className="text-sm text-gray-700 dark:text-gray-300">
              Auto-play Audio in Questions
            </span>
          </label>
        </div>
      </div>

      {/* Test Timer Style */}
      <div className="space-y-2">
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
          Test Timer Style
        </label>
        <select
          value={preferences.testTimerStyle}
          onChange={(e) => setPreference('testTimerStyle', e.target.value as 'countdown' | 'elapsed' | 'both')}
          className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        >
          <option value="countdown">⏱️ Countdown (time remaining)</option>
          <option value="elapsed">⏰ Elapsed (time spent)</option>
          <option value="both">🔄 Both</option>
        </select>
        <p className="text-xs text-gray-500 dark:text-gray-400">
          How the timer displays during tests
        </p>
      </div>

      {/* Sync Status */}
      <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
        <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
          <span>
            {preferences.lastSyncedAt ? (
              <>Last synced: {new Date(preferences.lastSyncedAt).toLocaleString()}</>
            ) : (
              <>Not synced yet</>
            )}
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
            Auto-sync enabled
          </span>
        </div>
      </div>
    </div>
  );
}
