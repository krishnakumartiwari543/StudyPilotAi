import React, { useState } from 'react';
import { 
  toISODate, 
  formatTime12h, 
  getSubjectStyle 
} from '../services/api';

export default function HomePage({
  user,
  tasks,
  overallProgress,
  completedTasks,
  totalTasks,
  weakestTopic,
  onNavigate,
  onStudyTopic,
  onMarkTaskDone,
  onMarkTaskMissed,
  onOpenCheckinModal,
  onLogout
}) {
  const [today] = useState(() => toISODate(new Date()));
  const todayTasks = tasks
    .filter(t => t.scheduledDate === today)
    .sort((a, b) => (a.scheduledTime || '').localeCompare(b.scheduledTime || ''));

  const displayName = user?.name || user?.username || 'admin';

  return (
    <div className="page-enter space-y-8">
      {/* Top Header + Corner User Account Card */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
        <div>
          <div className="text-4xl mb-2">🚀</div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">Study Pilot AI</h1>
          <p className="text-sm text-notion-muted dark:text-notion-darkMuted mt-1">
            Your personalized Notion-style React workspace for planning, studying, voice tutoring, and tracking progress.
          </p>
        </div>

        {/* User Card */}
        <div className="p-3.5 rounded-xl border border-notion-border dark:border-notion-darkBorder bg-notion-callout/70 dark:bg-notion-darkCallout flex items-center gap-3 shrink-0 self-start">
          <div className="w-10 h-10 rounded-lg bg-blue-600 text-white font-bold flex items-center justify-center text-sm uppercase">
            {displayName.charAt(0)}
          </div>
          <div className="pr-2">
            <div className="text-xs font-semibold flex items-center gap-1.5">
              <span>ID: <span className="font-mono">{user?.username || 'admin'}</span></span>
            </div>
            <div className="flex items-center gap-2 mt-1.5">
              <button
                onClick={() => onNavigate('settings')}
                className="px-2 py-0.5 rounded border border-notion-border dark:border-notion-darkBorder bg-notion-bg dark:bg-notion-darkBg text-[11px] font-medium hover:bg-notion-hover dark:hover:bg-notion-darkHover"
              >
                Settings
              </button>
              <button
                onClick={onLogout}
                className="px-2 py-0.5 rounded bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 text-[11px] font-medium hover:bg-rose-100 dark:hover:bg-rose-900/60"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Overall Progress Bar */}
      <div className="p-5 rounded-xl border border-notion-border dark:border-notion-darkBorder bg-notion-callout/50 dark:bg-notion-darkCallout/50 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold">Overall Study Progress</h2>
            <p className="text-xs text-notion-muted dark:text-notion-darkMuted">
              Live calculation from MongoDB across all active subjects & quizzes
            </p>
          </div>
          <span className="text-2xl font-bold text-blue-600 dark:text-blue-400">{overallProgress}%</span>
        </div>
        <p className="text-xs text-notion-muted dark:text-notion-darkMuted">
          {completedTasks} of {totalTasks} tasks
        </p>
        <div className="w-full h-3 bg-notion-hover dark:bg-notion-darkHover rounded-full overflow-hidden">
          <div
            className="h-full bg-blue-600 dark:bg-blue-500 rounded-full transition-all duration-500"
            style={{ width: `${overallProgress}%` }}
          />
        </div>
      </div>

      {/* Weak-Topic Alert Banner */}
      {weakestTopic && (weakestTopic.masteryScore < 65 || weakestTopic.cluster === 'High Risk') && (
        <div className="p-4 rounded-xl bg-amber-50/80 dark:bg-amber-950/25 border border-amber-200/80 dark:border-amber-900/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="text-xl leading-none mt-0.5">⚠️</span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-semibold text-amber-950 dark:text-amber-200">
                  Weak Topic Alert: {weakestTopic.topic}
                </h3>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-300">
                  {weakestTopic.masteryScore}% Mastery · ML Risk {weakestTopic.predictedRisk || 50}%
                </span>
              </div>
              <p className="text-xs text-amber-900/80 dark:text-amber-300/80 mt-1">
                Adaptive scheduling indicates this topic needs revision. Study notes with Gemini or test yourself now.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => onStudyTopic(weakestTopic.topic, weakestTopic._id)}
              className="px-3 py-1.5 rounded-md bg-notion-text dark:bg-white text-white dark:text-notion-darkBg text-xs font-semibold hover:opacity-90"
            >
              Study Now →
            </button>
            <button
              onClick={onOpenCheckinModal}
              className="px-3 py-1.5 rounded-md border border-amber-300 dark:border-amber-800 text-xs font-medium text-amber-900 dark:text-amber-200 hover:bg-amber-100/60 dark:hover:bg-amber-900/40"
            >
              Check-in
            </button>
          </div>
        </div>
      )}

      {/* Today's Scheduled Study Tasks */}
      <div className="space-y-3">
        <div className="flex items-center justify-between border-b border-notion-border dark:border-notion-darkBorder pb-2">
          <h2 className="text-base font-semibold flex items-center gap-2">
            <span>🗓️</span> Today's Scheduled Study Tasks
          </h2>
          <button onClick={() => onNavigate('calendar')} className="text-xs text-notion-muted hover:text-notion-text dark:hover:text-white">
            Open Calendar →
          </button>
        </div>

        {todayTasks.length === 0 ? (
          <div className="p-6 rounded-xl border border-dashed border-notion-border dark:border-notion-darkBorder text-center text-xs text-notion-muted">
            No study sessions scheduled for today.{' '}
            <button onClick={() => onNavigate('plan')} className="text-blue-600 dark:text-blue-400 underline">
              Create a Study Plan
            </button>{' '}
            or{' '}
            <button onClick={() => onNavigate('calendar')} className="text-blue-600 dark:text-blue-400 underline">
              mark on Calendar
            </button>.
          </div>
        ) : (
          <div className="space-y-2">
            {todayTasks.map((t) => {
              const st = getSubjectStyle(t.subject);
              const isDone = t.status === 'completed';
              return (
                <div
                  key={t._id}
                  className="p-3.5 rounded-lg border border-notion-border dark:border-notion-darkBorder hover:bg-notion-callout/60 dark:hover:bg-notion-darkCallout/60 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: st.color }} />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400">
                          {formatTime12h(t.scheduledTime)}
                        </span>
                        <span className={`text-sm font-medium truncate ${isDone ? 'line-through opacity-60' : ''}`}>
                          {t.topic}
                        </span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-notion-hover dark:bg-notion-darkHover font-mono">
                          P:{t.priorityWeight || 50}
                        </span>
                      </div>
                      <div className="text-xs text-notion-muted dark:text-notion-darkMuted">
                        {t.subject} · {t.durationMins || 45} mins · Priority Weight: {t.priorityWeight || 50}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {isDone ? (
                      <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400 px-2.5 py-1 rounded bg-emerald-50 dark:bg-emerald-950/50">
                        ✓ Completed
                      </span>
                    ) : (
                      <>
                        <button
                          onClick={() => onStudyTopic(t.topic, t._id)}
                          className="px-2.5 py-1 rounded-md border border-notion-border dark:border-notion-darkBorder text-xs font-medium hover:bg-notion-hover dark:hover:bg-notion-darkHover"
                        >
                          Study
                        </button>
                        <button
                          onClick={() => onMarkTaskDone(t._id)}
                          className="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium"
                        >
                          Done
                        </button>
                        <button
                          onClick={() => onMarkTaskMissed(t._id)}
                          className="px-2.5 py-1 rounded-md border border-amber-300 dark:border-amber-800 text-xs text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                        >
                          Missed
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Quick Action Cards */}
      <div className="space-y-3">
        <h2 className="text-base font-semibold border-b border-notion-border dark:border-notion-darkBorder pb-2">
          ⚡ Quick Actions
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            onClick={() => onNavigate('study')}
            className="group p-4 rounded-xl border border-notion-border dark:border-notion-darkBorder hover:bg-notion-callout dark:hover:bg-notion-darkCallout transition-colors text-left"
          >
            <div className="text-2xl mb-2">📖</div>
            <div className="text-sm font-semibold group-hover:text-blue-600 dark:group-hover:text-blue-400">
              Start Studying
            </div>
            <div className="text-xs text-notion-muted mt-1">Learn topics, upload photos/docs & take quizzes.</div>
          </button>
          <button
            onClick={() => onNavigate('tutor')}
            className="group p-4 rounded-xl border border-notion-border dark:border-notion-darkBorder hover:bg-notion-callout dark:hover:bg-notion-darkCallout transition-colors text-left"
          >
            <div className="text-2xl mb-2">🎙️</div>
            <div className="text-sm font-semibold group-hover:text-blue-600 dark:group-hover:text-blue-400">
              Open Voice Tutor
            </div>
            <div className="text-xs text-notion-muted mt-1">Talk hands-free or listen to spoken tutor answers.</div>
          </button>
          <button
            onClick={() => onNavigate('plan')}
            className="group p-4 rounded-xl border border-notion-border dark:border-notion-darkBorder hover:bg-notion-callout dark:hover:bg-notion-darkCallout transition-colors text-left"
          >
            <div className="text-2xl mb-2">📋</div>
            <div className="text-sm font-semibold group-hover:text-blue-600 dark:group-hover:text-blue-400">
              Create Study Plan
            </div>
            <div className="text-xs text-notion-muted mt-1">Upload syllabus & auto-sync dates to Calendar.</div>
          </button>
          <button
            onClick={() => onNavigate('progress')}
            className="group p-4 rounded-xl border border-notion-border dark:border-notion-darkBorder hover:bg-notion-callout dark:hover:bg-notion-darkCallout transition-colors text-left"
          >
            <div className="text-2xl mb-2">📊</div>
            <div className="text-sm font-semibold group-hover:text-blue-600 dark:group-hover:text-blue-400">
              View Progress
            </div>
            <div className="text-xs text-notion-muted mt-1">Track progress bars, quiz trends & weak areas.</div>
          </button>
        </div>
      </div>
    </div>
  );
}
