import React, { useState } from 'react';
import { AuthService } from '../services/api';
import { Sun, Moon } from 'lucide-react';

export default function LoginScreen({ onLoginSuccess, isDark, onToggleTheme }) {
  const [view, setView] = useState('login'); // 'login' | 'register' | 'forgot'
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('1234');
  
  // Register state
  const [regName, setRegName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');

  // Forgot password state
  const [forgotUsername, setForgotUsername] = useState('');
  const [forgotNewPassword, setForgotNewPassword] = useState('');

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const res = await AuthService.login(username, password);
    setLoading(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    onLoginSuccess(res);
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const res = await AuthService.register(regName, regUsername, regPassword);
    setLoading(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    onLoginSuccess(res);
  };

  const handleForgot = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);
    const res = await AuthService.forgotPassword(forgotUsername, forgotNewPassword);
    setLoading(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setSuccess(res.message || 'Password reset successfully!');
    setTimeout(() => {
      setUsername(forgotUsername);
      setPassword('');
      setView('login');
      setSuccess('');
    }, 1200);
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-notion-sidebar dark:bg-notion-darkBg">
      <div className="w-full max-w-sm bg-notion-bg dark:bg-notion-darkSidebar border border-notion-border dark:border-notion-darkBorder rounded-2xl shadow-sm p-7 sm:p-8 space-y-6 page-enter">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 mx-auto rounded-xl bg-notion-text dark:bg-white text-white dark:text-notion-darkBg flex items-center justify-center text-xl font-bold shadow-sm">
            S
          </div>
          <h1 className="text-2xl font-bold tracking-tight">
            {view === 'register' ? 'Create Account' : (view === 'forgot' ? 'Reset Password' : 'Study Pilot AI')}
          </h1>
          <p className="text-xs text-notion-muted dark:text-notion-darkMuted">
            {view === 'register' ? 'Sign up to create your personal Study Pilot workspace' :
             view === 'forgot' ? 'Enter your registered username and pick a new password' :
             'Sign in to access your personalized study workspace'}
          </p>
        </div>

        {error && (
          <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs text-center font-medium">
            {error}
          </div>
        )}

        {success && (
          <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300 text-xs text-center font-medium">
            {success}
          </div>
        )}

        {/* Login Form */}
        {view === 'login' && (
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-notion-muted dark:text-notion-darkMuted">Username</label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter username"
                className="w-full rounded-lg border border-notion-border dark:border-notion-darkBorder bg-notion-callout/50 dark:bg-notion-darkCallout px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-medium text-notion-muted dark:text-notion-darkMuted">Password</label>
                <button
                  type="button"
                  onClick={() => { setView('forgot'); setError(''); setSuccess(''); }}
                  className="text-[11px] text-blue-600 dark:text-blue-400 hover:underline"
                >
                  Forgot password?
                </button>
              </div>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full rounded-lg border border-notion-border dark:border-notion-darkBorder bg-notion-callout/50 dark:bg-notion-darkCallout px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-lg bg-notion-text dark:bg-white text-white dark:text-notion-darkBg text-sm font-semibold hover:opacity-90 transition-opacity"
            >
              {loading ? 'Signing in...' : 'Continue to Workspace →'}
            </button>
          </form>
        )}

        {/* Register Form */}
        {view === 'register' && (
          <form onSubmit={handleRegister} className="space-y-3.5">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-notion-muted dark:text-notion-darkMuted">Full Name</label>
              <input
                type="text"
                required
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                placeholder="e.g. Rahul Sharma"
                className="w-full rounded-lg border border-notion-border dark:border-notion-darkBorder bg-notion-callout/50 dark:bg-notion-darkCallout px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-notion-muted dark:text-notion-darkMuted">Username</label>
              <input
                type="text"
                required
                value={regUsername}
                onChange={(e) => setRegUsername(e.target.value)}
                placeholder="Pick a username"
                className="w-full rounded-lg border border-notion-border dark:border-notion-darkBorder bg-notion-callout/50 dark:bg-notion-darkCallout px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-notion-muted dark:text-notion-darkMuted">Password</label>
              <input
                type="password"
                required
                minLength={4}
                value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
                placeholder="At least 4 characters"
                className="w-full rounded-lg border border-notion-border dark:border-notion-darkBorder bg-notion-callout/50 dark:bg-notion-darkCallout px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors"
            >
              {loading ? 'Creating account...' : 'Create Account & Login →'}
            </button>
          </form>
        )}

        {/* Forgot Password Form */}
        {view === 'forgot' && (
          <form onSubmit={handleForgot} className="space-y-3.5">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-notion-muted dark:text-notion-darkMuted">Registered Username</label>
              <input
                type="text"
                required
                value={forgotUsername}
                onChange={(e) => setForgotUsername(e.target.value)}
                placeholder="Enter your username"
                className="w-full rounded-lg border border-notion-border dark:border-notion-darkBorder bg-notion-callout/50 dark:bg-notion-darkCallout px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-notion-muted dark:text-notion-darkMuted">New Password</label>
              <input
                type="password"
                required
                minLength={4}
                value={forgotNewPassword}
                onChange={(e) => setForgotNewPassword(e.target.value)}
                placeholder="New password (min 4 chars)"
                className="w-full rounded-lg border border-notion-border dark:border-notion-darkBorder bg-notion-callout/50 dark:bg-notion-darkCallout px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold transition-colors"
            >
              {loading ? 'Resetting password...' : 'Reset Password'}
            </button>
          </form>
        )}

        <div className="pt-2 border-t border-notion-border dark:border-notion-darkBorder text-center space-y-2">
          {view === 'login' ? (
            <div className="text-xs text-notion-muted dark:text-notion-darkMuted">
              Don't have an account?{' '}
              <button
                type="button"
                onClick={() => { setView('register'); setError(''); setSuccess(''); }}
                className="text-blue-600 dark:text-blue-400 font-semibold hover:underline"
              >
                Create Account
              </button>
            </div>
          ) : (
            <div className="text-xs text-notion-muted dark:text-notion-darkMuted">
              {view === 'register' ? 'Already have an account? ' : 'Remember your password? '}
              <button
                type="button"
                onClick={() => { setView('login'); setError(''); setSuccess(''); }}
                className="text-blue-600 dark:text-blue-400 font-semibold hover:underline"
              >
                Sign In
              </button>
            </div>
          )}

          {view === 'login' && (
            <p className="text-[11px] text-notion-muted dark:text-notion-darkMuted font-mono">
              Default Demo Login: <strong className="text-notion-text dark:text-white">admin</strong> / <strong className="text-notion-text dark:text-white">1234</strong>
            </p>
          )}

          <button
            type="button"
            onClick={onToggleTheme}
            className="text-[11px] text-notion-muted hover:text-notion-text dark:hover:text-white inline-flex items-center gap-1"
          >
            {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            <span>Toggle Light / Dark Theme</span>
          </button>
        </div>
      </div>
    </div>
  );
}
