import React, { useState } from 'react';
import { Moon, Sun, Bell, User, LogOut } from 'lucide-react';
import { AuthService } from '../services/api';

export default function SettingsPage({ user, isDarkMode, onToggleTheme, onLogout, showToast }) {
  const notifPerm = typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported';
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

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

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      showToast('New passwords do not match.', 'error');
      return;
    }
    setChangingPassword(true);
    const res = await AuthService.changePassword(currentPassword, newPassword);
    setChangingPassword(false);
    if (!res.ok) {
      showToast(res.error || 'Failed to change password.', 'error');
      return;
    }
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    showToast(res.message || 'Password changed successfully.', 'success');
  };

  return (
    <div className="space-y-7 max-w-2xl">
      {/* Header */}
      <div>
        <div className="text-4xl mb-2">⚙️</div>
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-sm text-notion-muted dark:text-notion-darkMuted mt-1">
          Configure notifications, theme, and account.
        </p>
      </div>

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

      {/* Change Password */}
      <form
        onSubmit={handleChangePassword}
        className="p-5 rounded-xl border border-notion-border dark:border-notion-darkBorder space-y-3 bg-notion-bg dark:bg-notion-darkBg"
      >
        <h2 className="text-sm font-semibold">Change Password</h2>
        <input
          type="password"
          required
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          placeholder="Current password"
          className="w-full rounded-md border border-notion-border dark:border-notion-darkBorder px-3 py-2 text-xs"
        />
        <input
          type="password"
          required
          minLength={4}
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          placeholder="New password"
          className="w-full rounded-md border border-notion-border dark:border-notion-darkBorder px-3 py-2 text-xs"
        />
        <input
          type="password"
          required
          minLength={4}
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder="Confirm new password"
          className="w-full rounded-md border border-notion-border dark:border-notion-darkBorder px-3 py-2 text-xs"
        />
        <button
          type="submit"
          disabled={changingPassword}
          className="px-3.5 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium"
        >
          {changingPassword ? 'Changing...' : 'Change Password'}
        </button>
      </form>
    </div>
  );
}
