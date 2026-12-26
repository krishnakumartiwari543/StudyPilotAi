import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Api, AuthService, formatTime12h, getSubjectStyle, toISODate } from './services/api';
import LoginScreen from './components/LoginScreen';
import Sidebar from './components/Sidebar';
import TopBar from './components/TopBar';
import HomePage from './pages/HomePage';
import PlanPage from './pages/PlanPage';
import StudyPage from './pages/StudyPage';
import TutorPage from './pages/TutorPage';
import CalendarPage from './pages/CalendarPage';
import ProgressPage from './pages/ProgressPage';
import SettingsPage from './pages/SettingsPage';
import { 
  X, 
  CheckCircle, 
  AlertTriangle, 
  Info, 
  AlertCircle, 
  Sparkles,
  Loader2,
  Home as HomeIcon,
  ListTodo,
  BookOpen,
  Mic,
  Calendar as CalendarIcon,
  BarChart3
} from 'lucide-react';

export default function App() {
  // Authentication State
  const [token, setToken] = useState(() => AuthService.getToken());
  const [user, setUser] = useState(() => AuthService.getUser());

  // Routing State
  const getInitialRoute = () => {
    const hash = window.location.hash.replace('#/', '').split('?')[0];
    const valid = ['home', 'plan', 'study', 'tutor', 'calendar', 'progress', 'settings'];
    return valid.includes(hash) ? hash : 'home';
  };
  const [currentRoute, setCurrentRoute] = useState(getInitialRoute);

  // Layout State
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  // Theme State
  const [isDark, setIsDark] = useState(() => {
    return document.documentElement.classList.contains('dark') ||
      localStorage.getItem('study_pilot_theme') === 'dark';
  });

  // App Data
  const [tasks, setTasks] = useState([]);
  const [progressReport, setProgressReport] = useState(null);
  const [studyContext, setStudyContext] = useState({ topic: '', taskId: null, subTab: 'learn' });
  const [initialLoading, setInitialLoading] = useState(Boolean(token));
  const [initialError, setInitialError] = useState('');

  // Notifications & Toasts
  const [notifications, setNotifications] = useState([]);
  const [toasts, setToasts] = useState([]);

  // Checkin Modal State
  const [checkinOpen, setCheckinOpen] = useState(false);

  // Sync Theme
  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('study_pilot_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('study_pilot_theme', 'light');
    }
  }, [isDark]);

  // Sync hash routing
  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.replace('#/', '').split('?')[0];
      const valid = ['home', 'plan', 'study', 'tutor', 'calendar', 'progress', 'settings'];
      if (valid.includes(hash)) {
        setCurrentRoute(hash);
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const navigateTo = (route, params = {}) => {
    if (params.topic || params.startQuiz) {
      setStudyContext({
        topic: params.topic || '',
        taskId: params.taskId || null,
        subTab: params.startQuiz ? 'quiz' : 'learn'
      });
    }
    window.location.hash = `#/${route}`;
    setCurrentRoute(route);
    setMobileSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Toast Handler
  const showToast = useCallback((message, type = 'info') => {
    const id = Date.now() + Math.random().toString(36).substring(2, 5);
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  }, []);

  // In-App & Browser Push Notification
  const pushNotification = useCallback((title, body, route = 'calendar') => {
    setNotifications(prev => [
      {
        id: 'n-' + Date.now(),
        title,
        body,
        time: 'Just now',
        read: false,
        route
      },
      ...prev.slice(0, 19)
    ]);

    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(title, {
          body,
          icon: '/favicon.ico'
        });
      } catch (e) {
        console.warn('Browser notification error:', e);
      }
    }
  }, []);

  // Fetch Tasks
  const fetchTasks = useCallback(async () => {
    if (!token) return;
    try {
      const res = await Api.request('/api/plan/tasks');
      if (res.ok && Array.isArray(res.tasks)) {
        setTasks(res.tasks);
      }
    } catch (err) {
      console.warn('Failed to load tasks:', err);
    }
  }, [token]);

  // Fetch Progress Report
  const fetchProgressReport = useCallback(async () => {
    if (!token) return;
    try {
      const res = await Api.request('/api/progress/report');
      if (res.ok) {
        setProgressReport(res);
      }
    } catch (err) {
      console.warn('Failed to load progress report:', err);
    }
  }, [token]);

  const loadInitialData = useCallback(async () => {
    if (!token) {
      setInitialLoading(false);
      setInitialError('');
      return;
    }

    setInitialLoading(true);
    setInitialError('');
    try {
      const [taskRes, repRes] = await Promise.all([
        Api.request('/api/plan/tasks'),
        Api.request('/api/progress/report')
      ]);
      if (taskRes?.ok && Array.isArray(taskRes.tasks)) setTasks(taskRes.tasks);
      if (repRes?.ok) setProgressReport(repRes);
      if (!taskRes?.ok || !repRes?.ok) {
        throw new Error('Some workspace data could not be loaded.');
      }
    } catch (err) {
      setInitialError(err.message || 'Workspace data could not be loaded.');
    } finally {
      setInitialLoading(false);
    }
  }, [token]);

  useEffect(() => {
    const timer = setTimeout(loadInitialData, 0);
    return () => clearTimeout(timer);
  }, [loadInitialData]);

  // Background Task Reminder Watcher
  const remindedTaskIdsRef = useRef(new Set());
  useEffect(() => {
    if (!token || !tasks.length) return;

    const interval = setInterval(() => {
      const now = new Date();
      const todayISO = toISODate(now);
      const curH = String(now.getHours()).padStart(2, '0');
      const curM = String(now.getMinutes()).padStart(2, '0');
      const curHM = `${curH}:${curM}`;

      tasks.forEach(t => {
        if (
          t.status === 'pending' &&
          t.scheduledDate === todayISO &&
          t.scheduledTime === curHM &&
          !remindedTaskIdsRef.current.has(t._id)
        ) {
          remindedTaskIdsRef.current.add(t._id);
          pushNotification(
            `Study Time: ${t.topic}`,
            `It's ${formatTime12h(t.scheduledTime)}! Time to study ${t.topic} (${t.subject}).`,
            'calendar'
          );
          showToast(`🔔 Reminder: ${t.topic} at ${formatTime12h(t.scheduledTime)}`, 'info');
        }
      });
    }, 25000);

    return () => clearInterval(interval);
  }, [token, tasks, pushNotification, showToast]);

  // Auth Handlers
  const handleLoginSuccess = (authData) => {
    const userObj = authData?.user || authData;
    const tokenStr = authData?.token || AuthService.getToken();
    setInitialLoading(true);
    setToken(tokenStr);
    setUser(userObj);
    showToast(`Welcome back, ${userObj?.name || userObj?.email}!`, 'success');
  };

  const handleLogout = () => {
    AuthService.clearSession();
    setToken(null);
    setUser(null);
    showToast('Logged out successfully.', 'info');
  };

  useEffect(() => {
    const handleAuthLogout = () => {
      AuthService.clearSession();
      setToken(null);
      setUser(null);
    };

    window.addEventListener('auth-logout', handleAuthLogout);
    return () => window.removeEventListener('auth-logout', handleAuthLogout);
  }, []);

  // Task Actions
  const handleMarkTaskDone = async (taskId) => {
    try {
      const res = await Api.request(`/api/plan/tasks/${taskId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'completed' })
      });
      if (res.ok) {
        showToast('Study session completed! Great job.', 'success');
        await fetchTasks();
        await fetchProgressReport();
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleMarkTaskMissed = async (taskId) => {
    try {
      const res = await Api.request(`/api/plan/tasks/${taskId}/missed`, {
        method: 'POST'
      });
      if (res.ok && res.task) {
        pushNotification(
          'Task Rescheduled',
          `"${res.task.topic}" automatically shifted to ${res.task.scheduledDate} at ${formatTime12h(res.task.scheduledTime)}.`,
          'calendar'
        );
        showToast(res.message || 'Task rescheduled to optimal slot', 'warning');
        await fetchTasks();
        await fetchProgressReport();
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  // Group tasks into modules for Sidebar & PlanPage
  const modulesMap = {};
  tasks.forEach(t => {
    const s = t.subject || 'General Studies';
    if (!modulesMap[s]) modulesMap[s] = [];
    modulesMap[s].push(t);
  });
  const modules = Object.keys(modulesMap).map(s => {
    const style = getSubjectStyle(s);
    return {
      id: s,
      title: s,
      icon: style.icon,
      color: style.color,
      topics: modulesMap[s]
    };
  });

  const completedTaskCount = progressReport?.completedTasks ?? tasks.filter(
    t => t.status === 'completed' || t.masteryScore >= 75
  ).length;
  const totalTaskCount = progressReport?.totalTasks ?? tasks.length;
  const overallProgress = progressReport?.completionPercentage ?? (
    totalTaskCount > 0 ? Math.round((completedTaskCount / totalTaskCount) * 100) : 0
  );

  const weakestTopic = progressReport?.weakTopics?.[0] || null;

  // Render Login Screen if not authenticated
  if (!token) {
    return (
      <LoginScreen
        onLoginSuccess={handleLoginSuccess}
        isDark={isDark}
        onToggleTheme={() => setIsDark(!isDark)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-notion-bg dark:bg-notion-darkBg text-notion-text dark:text-notion-darkText font-sans transition-colors duration-200">
      {/* Sidebar */}
      <Sidebar
        currentRoute={currentRoute}
        onNavigate={navigateTo}
        modules={modules}
        overallProgress={overallProgress}
        completedTasks={completedTaskCount}
        totalTasks={totalTaskCount}
        isOpen={mobileSidebarOpen}
        onClose={() => setMobileSidebarOpen(false)}
        isCollapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
      />

      {/* Main Content Area */}
      <div
        className={`flex flex-col min-h-screen transition-all duration-200 ease-out ${
          sidebarCollapsed ? 'lg:pl-0' : 'lg:pl-64'
        }`}
      >
        {/* TopBar */}
        <TopBar
          currentRoute={currentRoute}
          onNavigate={navigateTo}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
          isSidebarCollapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
          user={user}
          onLogout={handleLogout}
          isDark={isDark}
          onToggleTheme={() => setIsDark(!isDark)}
          notifications={notifications}
          onTestNotification={() => {
            pushNotification('🔔 Test Notification', 'Study Pilot notifications are working properly!', 'calendar');
            showToast('Test alert sent to dropdown!', 'info');
          }}
          onMarkAllNotificationsRead={() => {
            setNotifications(prev => prev.map(n => ({ ...n, read: true })));
          }}
          onMarkNotificationRead={(id) => {
            setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
          }}
        />

        {/* Content View Container */}
        <main className="flex-1 max-w-5xl w-full mx-auto p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">
          {initialLoading ? (
            <div className="min-h-[55vh] flex items-center justify-center" aria-live="polite">
              <div className="text-center space-y-3">
                <Loader2 className="w-8 h-8 animate-spin mx-auto text-blue-600" />
                <div>
                  <h1 className="text-sm font-semibold">Loading your workspace...</h1>
                  <p className="text-xs text-notion-muted mt-1">Preparing your tasks and progress data.</p>
                </div>
              </div>
            </div>
          ) : initialError ? (
            <div className="min-h-[55vh] flex items-center justify-center" role="alert">
              <div className="max-w-md w-full p-6 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/60 dark:bg-rose-950/30 text-center space-y-3">
                <AlertCircle className="w-7 h-7 mx-auto text-rose-600 dark:text-rose-400" />
                <div>
                  <h1 className="text-sm font-semibold">Could not load your workspace</h1>
                  <p className="text-xs text-notion-muted mt-1">{initialError}</p>
                </div>
                <button
                  onClick={loadInitialData}
                  className="px-4 py-2 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
                >
                  Retry
                </button>
              </div>
            </div>
          ) : currentRoute === 'home' ? (
            <HomePage
              user={user}
              tasks={tasks}
              overallProgress={overallProgress}
              completedTasks={completedTaskCount}
              totalTasks={totalTaskCount}
              weakestTopic={weakestTopic}
              onNavigate={navigateTo}
              onStudyTopic={(topic, taskId) => navigateTo('study', { topic, taskId })}
              onMarkTaskDone={handleMarkTaskDone}
              onMarkTaskMissed={handleMarkTaskMissed}
              onOpenCheckinModal={() => setCheckinOpen(true)}
              onLogout={handleLogout}
            />
          ) : currentRoute === 'plan' ? (
            <PlanPage
              modules={modules}
              onRefreshTasks={async () => {
                await fetchTasks();
                await fetchProgressReport();
              }}
              onStudyTopic={(topic) => navigateTo('study', { topic })}
              onStartQuiz={(taskId, topic) => navigateTo('study', { taskId, topic, startQuiz: true })}
              onNavigate={navigateTo}
              onToast={showToast}
            />
          ) : currentRoute === 'study' ? (
            <StudyPage
              tasks={tasks}
              initialTopic={studyContext.topic}
              initialTaskId={studyContext.taskId}
              initialSubTab={studyContext.subTab}
              onRefreshTasks={async () => {
                await fetchTasks();
                await fetchProgressReport();
              }}
              onNavigate={navigateTo}
              onToast={showToast}
            />
          ) : currentRoute === 'tutor' ? (
            <TutorPage onToast={showToast} />
          ) : currentRoute === 'calendar' ? (
            <CalendarPage
              tasks={tasks}
              onRefreshTasks={async () => {
                await fetchTasks();
                await fetchProgressReport();
              }}
              showToast={showToast}
              pushNotification={pushNotification}
            />
          ) : currentRoute === 'progress' ? (
            <ProgressPage
              report={progressReport}
              onOpenCheckin={() => setCheckinOpen(true)}
              onNavigateStudy={(topic, startQuiz = false) => navigateTo('study', { topic, startQuiz })}
              isDarkMode={isDark}
            />
          ) : (
            <SettingsPage
              user={user}
              isDarkMode={isDark}
              onToggleTheme={() => setIsDark(!isDark)}
              onLogout={handleLogout}
              showToast={showToast}
            />
          )}
        </main>

        {/* ==================== MOBILE BOTTOM NAVIGATION BAR ==================== */}
        <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-notion-bg/95 dark:bg-notion-darkBg/95 backdrop-blur-md border-t border-notion-border dark:border-notion-darkBorder px-1 py-1 pb-[calc(0.25rem+env(safe-area-inset-bottom))] shadow-lg">
          <div className="grid grid-cols-6 gap-0.5 text-center">
            {[
              { id: 'home', label: 'Home', icon: HomeIcon },
              { id: 'plan', label: 'Plan', icon: ListTodo },
              { id: 'study', label: 'Study', icon: BookOpen },
              { id: 'tutor', label: 'Tutor', icon: Mic },
              { id: 'calendar', label: 'Calendar', icon: CalendarIcon },
              { id: 'progress', label: 'Progress', icon: BarChart3 }
            ].map((item) => {
              const Icon = item.icon;
              const isActive = currentRoute === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => navigateTo(item.id)}
                  className={`flex flex-col items-center justify-center py-1.5 px-0.5 rounded-md text-[10px] font-medium transition-colors ${
                    isActive
                      ? 'text-blue-600 dark:text-blue-400 font-semibold'
                      : 'text-notion-muted dark:text-notion-darkMuted hover:text-notion-text dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 mb-0.5" />
                  <span className="truncate w-full">{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      {/* ==================== PROGRESS CHECK-IN MODAL ==================== */}
      {checkinOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-notion-bg dark:bg-notion-darkSidebar border border-notion-border dark:border-notion-darkBorder rounded-xl shadow-2xl w-full max-w-lg overflow-hidden animate-fadeIn">
            <div className="px-5 py-3.5 border-b border-notion-border dark:border-notion-darkBorder flex items-center justify-between bg-amber-50/70 dark:bg-amber-950/30">
              <div className="flex items-center gap-2">
                <span className="text-lg">📊</span>
                <div>
                  <h3 className="text-sm font-semibold">Progress Check-in</h3>
                  <p className="text-[11px] text-notion-muted dark:text-notion-darkMuted">
                    Smart Weak-Topic Revision Assistant
                  </p>
                </div>
              </div>
              <button
                onClick={() => setCheckinOpen(false)}
                className="p-1 rounded-md hover:bg-notion-hover dark:hover:bg-notion-darkHover text-notion-muted"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              {weakestTopic ? (
                <>
                  <div className="p-3.5 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50/40 dark:bg-amber-950/20 space-y-1.5">
                    <div className="text-xs text-amber-900 dark:text-amber-300 font-semibold flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" /> High-Priority Revision Recommended
                    </div>
                    <div className="text-sm font-bold">{weakestTopic.topic}</div>
                    <div className="text-xs text-notion-muted">
                      Subject: <strong>{weakestTopic.subject}</strong> · Current Mastery:{' '}
                      <strong className="text-amber-600 dark:text-amber-400">{weakestTopic.masteryScore}%</strong> ·
                      Cluster: <span className="font-semibold">{weakestTopic.cluster || 'Needs Practice'}</span>
                    </div>
                  </div>
                  <p className="text-xs text-notion-muted leading-relaxed">
                    Our adaptive engine noticed this topic might need a refresher before upcoming tests. How would you
                    like to proceed?
                  </p>
                  <div className="grid grid-cols-2 gap-2.5 pt-2">
                    <button
                      onClick={() => {
                        setCheckinOpen(false);
                        navigateTo('study', { topic: weakestTopic.topic });
                      }}
                      className="py-2 px-3 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold text-center transition-colors"
                    >
                      Study Notes Now
                    </button>
                    <button
                      onClick={() => {
                        setCheckinOpen(false);
                        navigateTo('study', { topic: weakestTopic.topic, startQuiz: true });
                      }}
                      className="py-2 px-3 rounded-md border border-notion-border dark:border-notion-darkBorder text-xs font-semibold hover:bg-notion-hover dark:hover:bg-notion-darkHover text-center transition-colors"
                    >
                      Take 5-Q Quiz
                    </button>
                  </div>
                </>
              ) : (
                <div className="py-6 text-center space-y-2">
                  <div className="text-3xl">🎉</div>
                  <div className="text-sm font-semibold">All caught up!</div>
                  <p className="text-xs text-notion-muted">
                    No critical weak topics detected. Keep up the consistent study routine!
                  </p>
                  <button
                    onClick={() => setCheckinOpen(false)}
                    className="mt-3 px-4 py-1.5 rounded-md bg-notion-text dark:bg-white text-white dark:text-notion-darkBg text-xs font-semibold"
                  >
                    Close
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== TOAST STACK ==================== */}
      <div className="fixed bottom-16 lg:bottom-5 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100%-2rem)] pointer-events-none">
        {toasts.map((toast) => {
          let bgClass = 'bg-notion-bg dark:bg-notion-darkSidebar text-notion-text dark:text-notion-darkText border-notion-border dark:border-notion-darkBorder';
          let Icon = Info;
          if (toast.type === 'success') {
            Icon = CheckCircle;
            bgClass = 'bg-emerald-50 dark:bg-emerald-950/80 text-emerald-900 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800';
          } else if (toast.type === 'error') {
            Icon = AlertCircle;
            bgClass = 'bg-rose-50 dark:bg-rose-950/80 text-rose-900 dark:text-rose-200 border-rose-200 dark:border-rose-800';
          } else if (toast.type === 'warning') {
            Icon = AlertTriangle;
            bgClass = 'bg-amber-50 dark:bg-amber-950/80 text-amber-900 dark:text-amber-200 border-amber-200 dark:border-amber-800';
          }
          return (
            <div
              key={toast.id}
              className={`p-3 rounded-lg border shadow-lg text-xs flex items-center gap-2 pointer-events-auto transition-all animate-slideUp ${bgClass}`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="flex-1 leading-snug">{toast.message}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
