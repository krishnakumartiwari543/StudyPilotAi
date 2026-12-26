import React, { useState } from 'react';
import { 
  Menu, 
  ChevronsRight, 
  Bell, 
  Sun, 
  Moon, 
  ChevronDown, 
  BellRing,
  Settings,
  LogOut
} from 'lucide-react';

export default function TopBar({
  currentRoute,
  onNavigate,
  onOpenMobileSidebar,
  isSidebarCollapsed,
  onToggleCollapse,
  user,
  onLogout,
  isDark,
  onToggleTheme,
  notifications,
  onTestNotification,
  onMarkAllNotificationsRead,
  onMarkNotificationRead
}) {
  const [showNotifDropdown, setShowNotifDropdown] = useState(false);
  const [showUserDropdown, setShowUserDropdown] = useState(false);

  const ROUTE_META = {
    home: { title: 'Home', icon: '🏠' },
    plan: { title: 'Study Plan', icon: '📋' },
    study: { title: 'Study', icon: '📖' },
    tutor: { title: 'Tutor', icon: '🎙️' },
    calendar: { title: 'Calendar', icon: '📅' },
    progress: { title: 'Progress', icon: '📊' },
    settings: { title: 'Settings', icon: '⚙️' }
  };

  const meta = ROUTE_META[currentRoute] || ROUTE_META.home;
  const unreadCount = notifications.filter(n => !n.read).length;
  const displayName = user?.name || user?.email || 'admin';

  return (
    <header className="sticky top-0 z-30 h-12 bg-notion-bg/90 dark:bg-notion-darkBg/90 backdrop-blur-md border-b border-notion-border dark:border-notion-darkBorder px-3 sm:px-5 flex items-center justify-between gap-2">
      {/* Left Menu & Breadcrumb */}
      <div className="flex items-center gap-2 min-w-0">
        <button 
          onClick={onOpenMobileSidebar} 
          className="lg:hidden p-1.5 rounded-md hover:bg-notion-hover dark:hover:bg-notion-darkHover text-notion-muted"
        >
          <Menu className="w-4 h-4" />
        </button>
        {isSidebarCollapsed && (
          <button 
            onClick={onToggleCollapse} 
            className="hidden lg:flex p-1.5 rounded-md hover:bg-notion-hover dark:hover:bg-notion-darkHover text-notion-muted"
            title="Expand Sidebar"
          >
            <ChevronsRight className="w-4 h-4" />
          </button>
        )}

        <div className="flex items-center gap-1.5 text-sm truncate">
          <button 
            onClick={() => onNavigate('home')} 
            className="text-notion-muted dark:text-notion-darkMuted hover:text-notion-text dark:hover:text-white transition-colors hidden sm:inline"
          >
            Study Pilot AI
          </button>
          <span className="text-notion-muted/50 hidden sm:inline">/</span>
          <span className="font-medium flex items-center gap-1.5 truncate">
            <span>{meta.icon}</span>
            <span className="truncate">{meta.title}</span>
          </span>
        </div>
      </div>

      {/* Right Action Icons (Notifications + Theme + User Menu) */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {/* Notifications */}
        <div className="relative">
          <button
            onClick={() => { setShowNotifDropdown(!showNotifDropdown); setShowUserDropdown(false); }}
            className="relative p-1.5 rounded-md hover:bg-notion-hover dark:hover:bg-notion-darkHover text-notion-text dark:text-notion-darkText transition-colors"
            title="Notifications"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </button>

          {showNotifDropdown && (
            <div className="fixed left-3 right-3 top-14 sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-96 rounded-xl bg-notion-bg dark:bg-notion-darkSidebar border border-notion-border dark:border-notion-darkBorder shadow-xl z-50 overflow-hidden">
              <div className="px-4 py-2.5 border-b border-notion-border dark:border-notion-darkBorder flex items-center justify-between">
                <span className="text-xs font-semibold">Study Reminders & Alerts</span>
                <button onClick={onMarkAllNotificationsRead} className="text-[11px] text-blue-600 dark:text-blue-400 hover:underline">
                  Mark all read
                </button>
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-notion-border/60 dark:divide-notion-darkBorder">
                {notifications.length === 0 ? (
                  <div className="p-4 text-center text-xs text-notion-muted">No notifications yet.</div>
                ) : (
                  notifications.map(n => (
                    <div
                      key={n.id}
                      onClick={() => { onMarkNotificationRead(n.id); onNavigate(n.route || 'calendar'); setShowNotifDropdown(false); }}
                      className={`block px-4 py-3 hover:bg-notion-hover dark:hover:bg-notion-darkHover cursor-pointer transition-colors ${
                        n.read ? 'opacity-65' : 'bg-blue-50/40 dark:bg-blue-950/20'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold">{n.title}</span>
                        <span className="text-[10px] text-notion-muted shrink-0">{n.time}</span>
                      </div>
                      <p className="text-[11px] text-notion-muted dark:text-notion-darkMuted mt-0.5 leading-snug">{n.body}</p>
                    </div>
                  ))
                )}
              </div>
              <div className="p-2.5 border-t border-notion-border dark:border-notion-darkBorder bg-notion-sidebar/60 dark:bg-notion-darkBg/50 flex justify-between items-center">
                <button onClick={onTestNotification} className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1">
                  <BellRing className="w-3.5 h-3.5" /> Test Notification Now
                </button>
                <button onClick={() => { onNavigate('calendar'); setShowNotifDropdown(false); }} className="text-xs text-notion-muted hover:underline">
                  Calendar →
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Theme Toggle */}
        <button
          onClick={onToggleTheme}
          title="Toggle Light/Dark Mode"
          className="p-1.5 rounded-md hover:bg-notion-hover dark:hover:bg-notion-darkHover text-notion-text dark:text-notion-darkText transition-colors"
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        {/* User Account / Logout */}
        <div className="relative pl-1 border-l border-notion-border dark:border-notion-darkBorder flex items-center gap-1.5">
          <button
            onClick={() => { setShowUserDropdown(!showUserDropdown); setShowNotifDropdown(false); }}
            className="flex items-center gap-1.5 px-2 py-1 rounded-md hover:bg-notion-hover dark:hover:bg-notion-darkHover transition-colors"
          >
            <span className="w-6 h-6 rounded-full bg-blue-600 text-white text-[11px] font-bold flex items-center justify-center uppercase">
              {displayName.charAt(0)}
            </span>
            <span className="text-xs font-medium hidden sm:inline">{displayName}</span>
            <ChevronDown className="w-3 h-3 text-notion-muted" />
          </button>

          {showUserDropdown && (
            <div className="absolute right-0 top-10 w-52 rounded-xl bg-notion-bg dark:bg-notion-darkSidebar border border-notion-border dark:border-notion-darkBorder shadow-xl z-50 overflow-hidden py-1">
              <div className="px-3.5 py-2 border-b border-notion-border dark:border-notion-darkBorder">
                <div className="text-[11px] text-notion-muted">Signed in as</div>
                <div className="text-xs font-semibold font-mono">{user?.email || 'admin'}</div>
              </div>
              <button
                onClick={() => { onNavigate('settings'); setShowUserDropdown(false); }}
                className="w-full text-left flex items-center gap-2 px-3.5 py-2 text-xs hover:bg-notion-hover dark:hover:bg-notion-darkHover"
              >
                <Settings className="w-3.5 h-3.5 text-notion-muted" /> Settings
              </button>
              <button
                onClick={onLogout}
                className="w-full text-left flex items-center gap-2 px-3.5 py-2 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
              >
                <LogOut className="w-3.5 h-3.5" /> Logout
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
