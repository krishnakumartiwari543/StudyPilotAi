import React from 'react';
import { 
  Home as HomeIcon, 
  ListTodo, 
  BookOpen, 
  Mic, 
  Calendar as CalendarIcon, 
  BarChart3, 
  Settings as SettingsIcon,
  ChevronsLeft,
  X
} from 'lucide-react';

export default function Sidebar({
  currentRoute,
  onNavigate,
  modules,
  overallProgress,
  completedTasks,
  totalTasks,
  isOpen,
  onClose,
  isCollapsed,
  onToggleCollapse
}) {
  const navItems = [
    { id: 'home', title: 'Home', icon: HomeIcon },
    { id: 'plan', title: 'Study Plan', icon: ListTodo },
    { id: 'study', title: 'Study', icon: BookOpen },
    { id: 'tutor', title: 'Tutor', icon: Mic },
    { id: 'calendar', title: 'Calendar', icon: CalendarIcon },
    { id: 'progress', title: 'Progress', icon: BarChart3 },
    { id: 'settings', title: 'Settings', icon: SettingsIcon },
  ];

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div 
          onClick={onClose}
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[1px] lg:hidden"
        />
      )}

      {/* Sidebar shell */}
      <aside 
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-notion-sidebar dark:bg-notion-darkSidebar border-r border-notion-border dark:border-notion-darkBorder flex flex-col transition-transform duration-200 ease-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        } ${isCollapsed ? 'lg:-translate-x-full' : ''}`}
      >
        {/* Workspace Switcher Header */}
        <div className="h-12 px-3 flex items-center justify-between border-b border-notion-border/70 dark:border-notion-darkBorder/70">
          <button 
            onClick={() => onNavigate('home')} 
            className="flex items-center gap-2.5 px-1.5 py-1 rounded-md hover:bg-notion-hover dark:hover:bg-notion-darkHover transition-colors flex-1 min-w-0 text-left"
          >
            <div className="w-6 h-6 rounded-md bg-notion-text dark:bg-white text-white dark:text-notion-darkBg flex items-center justify-center font-bold text-xs shrink-0">
              S
            </div>
            <span className="font-semibold text-sm tracking-tight truncate">Study Pilot AI</span>
          </button>
          
          <button 
            onClick={onToggleCollapse} 
            title="Collapse Sidebar" 
            className="hidden lg:flex p-1.5 rounded-md text-notion-muted hover:bg-notion-hover dark:hover:bg-notion-darkHover"
          >
            <ChevronsLeft className="w-4 h-4" />
          </button>
          <button 
            onClick={onClose} 
            title="Close Menu" 
            className="lg:hidden p-1.5 rounded-md text-notion-muted hover:bg-notion-hover dark:hover:bg-notion-darkHover"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation links */}
        <div className="flex-1 overflow-y-auto px-2 py-3 space-y-5">
          <div>
            <div className="px-2.5 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-notion-muted dark:text-notion-darkMuted">
              Workspace
            </div>
            <nav className="space-y-0.5">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = currentRoute === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => { onNavigate(item.id); onClose(); }}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-sm font-medium transition-colors text-left ${
                      active
                        ? 'bg-notion-hover dark:bg-notion-darkHover text-notion-text dark:text-white font-semibold'
                        : 'text-notion-muted dark:text-notion-darkMuted hover:bg-notion-hover dark:hover:bg-notion-darkHover hover:text-notion-text dark:hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.title}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Subjects List */}
          <div>
            <div className="px-2.5 mb-1.5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-notion-muted dark:text-notion-darkMuted">
              <span>My Subjects</span>
              <button onClick={() => { onNavigate('plan'); onClose(); }} className="hover:text-notion-text dark:hover:text-white font-bold" title="Add Subject">+</button>
            </div>
            <div className="space-y-0.5">
              {modules.map((m) => (
                <button
                  key={m.id}
                  onClick={() => { onNavigate('plan'); onClose(); }}
                  className="w-full flex items-center gap-2 px-2.5 py-1 rounded-md text-xs text-notion-muted dark:text-notion-darkMuted hover:bg-notion-hover dark:hover:bg-notion-darkHover truncate text-left"
                >
                  <span>{m.icon}</span>
                  <span className="truncate">{m.title}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Overall Progress Bar */}
        <div className="p-3 border-t border-notion-border dark:border-notion-darkBorder space-y-2">
          <button
            onClick={() => { onNavigate('progress'); onClose(); }}
            className="w-full block p-2.5 rounded-lg bg-notion-bg dark:bg-notion-darkCallout border border-notion-border dark:border-notion-darkBorder hover:border-blue-400/60 transition-colors text-left"
          >
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-medium text-notion-muted dark:text-notion-darkMuted">Overall Progress</span>
              <span className="font-semibold">{overallProgress}%</span>
            </div>
            <div className="text-[10px] text-notion-muted dark:text-notion-darkMuted mb-1.5">
              {completedTasks} of {totalTasks} tasks
            </div>
            <div className="w-full h-1.5 bg-notion-hover dark:bg-notion-darkHover rounded-full overflow-hidden">
              <div 
                className="h-full bg-blue-600 dark:bg-blue-500 rounded-full transition-all duration-300"
                style={{ width: `${overallProgress}%` }}
              />
            </div>
          </button>
        </div>
      </aside>
    </>
  );
}
