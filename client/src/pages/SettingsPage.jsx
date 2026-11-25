import React, { useState } from 'react';
import { Key, Moon, Sun, Bell, User, LogOut, CheckCircle } from 'lucide-react';

export default function SettingsPage({ user, isDarkMode, onToggleTheme, onLogout, showToast }) {
  const [apiKey, setApiKey] = useState(() => localStorage.getItem('study_pilot_gemini_key') || '');
  const [savedSuccess, setSavedSuccess] = useState(false);
  const notifPerm = typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported';

  const handleSaveApiKey = (e) => {
    e.preventDefault();
    if (apiKey.trim()) {
      localStorage.setItem('study_pilot_gemini_key', apiKey.trim());
      showToast('Gemini API key override saved!', 'success');
    } else {
      localStorage.removeItem('study_pilot_gemini_key');
      showToast('Reverted to default system Gemini API key (.env)', 'info');
    }
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2500);
  };

  const handleRequestNotifications = async () => {
    if (!('Notification' in window)) {
      showToast('Notifications are not supported in this browser.', 'error');
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      showToast('Notifications enabled successfully!', 'success');
    } else {
      showToast(`Permission status: ${perm}`, 'info');
    }
  };

  return (
    <div className="space-y-7 max-w-2xl">
      {/* Header */}
      <div>
        <div className="text-4xl mb-2">⚙️</div>
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-sm text-notion-muted dark:text-notion-darkMuted mt-1">
          Configure your Gemini API key, notifications, theme, and account.
        </p>
      </div>

      {/* Gemini API Key Override */}
      <form onSubmit={handleSaveApiKey} className="p-5 rounded-xl border border-notion-border dark:border-notion-darkBorder space-y-4 bg-notion-bg dark:bg-notion-darkBg">
        <div className="flex items-center gap-2">
          <Key className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          <h2 className="text-sm font-semibold">Gemini API Configuration</h2>
        </div>
        <div className="space-y-1.5">
          <label className="text-xs text-notion-muted">
            Google AI Studio API Key (Optional runtime override, defaults to .env)
          </label>
          <input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder="AIzaSy... (Leave blank to use default .env key)"
            className="w-full rounded-md border border-notion-border dark:border-notion-darkBorder bg-notion-callout/50 dark:bg-notion-darkCallout px-3 py-2 text-xs font-mono focus:ring-1 focus:ring-blue-500"
          />
        </div>
        <div className="flex items-center gap-3">
          <button
            type="submit"
            className="px-4 py-2 rounded-md bg-notion-text dark:bg-white text-white dark:text-notion-darkBg text-xs font-semibold hover:opacity-90 transition-opacity"
          >
            Save Key Settings
          </button>
          {savedSuccess && (
            <span className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
              <CheckCircle className="w-3.5 h-3.5" /> Saved
            </span>
          )}
        </div>
      </form>

      {/* Appearance */}
      <div className="p-5 rounded-xl border border-notion-border dark:border-notion-darkBorder space-y-3 bg-notion-bg dark:bg-notion-darkBg">
        <h2 className="text-sm font-semibold flex items-center gap-2">
          {isDarkMode ? <Moon className="w-4 h-4 text-amber-400" /> : <Sun className="w-4 h-4 text-amber-500" />}
          Appearance
        </h2>
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-medium">Dark Mode</div>
            <div className="text-[11px] text-notion-muted">Switch between Notion Clean Light and Dark theme</div>
          </div>
          <button
            type="button"
            onClick={onToggleTheme}
            className={`w-11 h-6 rounded-full p-1 transition-colors ${isDarkMode ? 'bg-blue-600' : 'bg-gray-300'}`}
          >
            <div
              className={`w-4 h-4 rounded-full bg-white transition-transform ${isDarkMode ? 'translate-x-5' : 'translate-x-0'}`}
            />
          </button>
        </div>
      </div>

      {/* Notifications */}
      <div className="p-5 rounded-xl border border-notion-border dark:border-notion-darkBorder space-y-3 bg-notion-bg dark:bg-notion-darkBg">
        <h2 className="text-sm font-semibold flex items-center gap-2">
          <Bell className="w-4 h-4 text-blue-500" /> Notifications & Study Reminders
        </h2>
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-medium">Desktop & In-App Alerts</div>
            <div className="text-[11px] text-notion-muted">
              Current browser status: <span className="font-mono font-semibold">{notifPerm}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={handleRequestNotifications}
            className="px-3 py-1.5 rounded-md border border-notion-border dark:border-notion-darkBorder text-xs font-medium hover:bg-notion-hover dark:hover:bg-notion-darkHover transition-colors"
          >
            Request Permission
          </button>
        </div>
      </div>

      {/* User Session & Logout */}
      <div className="p-5 rounded-xl border border-notion-border dark:border-notion-darkBorder space-y-4 bg-notion-bg dark:bg-notion-darkBg">
        <h2 className="text-sm font-semibold flex items-center gap-2">
          <User className="w-4 h-4 text-emerald-600" /> Account & Session
        </h2>
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-medium">{user?.name || 'Administrator'}</div>
            <div className="text-[11px] text-notion-muted">Username: <span className="font-mono font-semibold">@{user?.username || 'admin'}</span></div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md border border-rose-300 dark:border-rose-900/60 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-medium transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" /> Logout
          </button>
        </div>
      </div>
    </div>
  );
}
