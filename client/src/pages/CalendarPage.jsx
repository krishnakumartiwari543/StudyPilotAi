import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, BellRing, Check } from 'lucide-react';
import { Api } from '../services/api';

const SUBJECT_COLORS = [
  '#2563EB', '#7C3AED', '#DB2777', '#059669', '#D97706', '#DC2626', '#0891B2'
];

function getSubjectColor(subject = '') {
  let hash = 0;
  for (let i = 0; i < subject.length; i++) {
    hash = subject.charCodeAt(i) + ((hash << 5) - hash);
  }
  const idx = Math.abs(hash) % SUBJECT_COLORS.length;
  return SUBJECT_COLORS[idx];
}

function formatTime12h(timeStr) {
  if (!timeStr) return '09:00 AM';
  const parts = timeStr.split(':');
  let h = parseInt(parts[0], 10);
  const m = parts[1] || '00';
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${m} ${ampm}`;
}

function toISODate(d) {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export default function CalendarPage({ tasks, onRefreshTasks, showToast, pushNotification }) {
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [todayISO] = useState(() => toISODate(new Date()));
  const [selectedDate, setSelectedDate] = useState(() => toISODate(new Date()));
  const [formSubject, setFormSubject] = useState('');
  const [formTopic, setFormTopic] = useState('');
  const [formTime, setFormTime] = useState('18:00');
  const [formDuration, setFormDuration] = useState(45);
  const [submitting, setSubmitting] = useState(false);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const monthName = currentDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const changeMonth = (delta) => {
    setCurrentDate(new Date(year, month + delta, 1));
  };

  const jumpToday = () => {
    const today = new Date();
    setCurrentDate(today);
    setSelectedDate(toISODate(today));
  };

  const handleAddTask = async (e) => {
    e.preventDefault();
    if (!formSubject.trim() || !formTopic.trim()) return;
    setSubmitting(true);
    try {
      const res = await Api.request('/api/plan/tasks', {
        method: 'POST',
        body: JSON.stringify({
          subject: formSubject.trim(),
          topic: formTopic.trim(),
          scheduledDate: selectedDate,
          scheduledTime: formTime,
          durationMins: Number(formDuration) || 45,
          difficulty: 3
        })
      });
      if (res.ok) {
        showToast(`Marked "${formTopic}" on ${selectedDate} at ${formatTime12h(formTime)}!`, 'success');
        setFormTopic('');
        await onRefreshTasks();
      }
    } catch (err) {
      showToast(err.message || 'Failed to add event', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleMarkDone = async (taskId) => {
    try {
      const res = await Api.request(`/api/plan/tasks/${taskId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'completed' })
      });
      if (res.ok) {
        showToast('Study session marked as completed!', 'success');
        await onRefreshTasks();
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleMarkMissed = async (taskId) => {
    try {
      const res = await Api.request(`/api/plan/tasks/${taskId}/missed`, {
        method: 'POST'
      });
      if (res.ok && res.task) {
        pushNotification(
          'Study Session Rescheduled',
          `"${res.task.topic}" automatically shifted to ${res.task.scheduledDate} at ${formatTime12h(res.task.scheduledTime)}.`,
          'calendar'
        );
        showToast(res.message || 'Task automatically rescheduled to optimal slot!', 'warning');
        await onRefreshTasks();
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const requestNotificationPermission = async () => {
    if (!('Notification' in window)) {
      showToast('Notifications are not supported in this browser.', 'error');
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      showToast('Study reminders enabled successfully!', 'success');
    } else {
      showToast('Notification permission was not granted.', 'warning');
    }
  };

  const triggerTestNotification = () => {
    pushNotification(
      '🔔 Study Pilot AI Reminder',
      'This is a test alert! Your scheduled tasks will notify you at your study times.',
      'calendar'
    );
    showToast('Test notification triggered!', 'info');
  };

  const selectedTasks = tasks
    .filter(t => t.scheduledDate === selectedDate)
    .sort((a, b) => (a.scheduledTime || '').localeCompare(b.scheduledTime || ''));

  // Calendar cells
  const emptyDays = Array.from({ length: firstDay });
  const monthDays = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-4xl mb-2">📅</div>
          <h1 className="text-3xl font-bold tracking-tight">Calendar</h1>
          <p className="text-sm text-notion-muted dark:text-notion-darkMuted mt-1">
            Marked study dates, exact time slots, auto-rescheduling, and smart study reminders.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={requestNotificationPermission}
            className="px-3 py-2 rounded-md border border-notion-border dark:border-notion-darkBorder text-xs font-medium hover:bg-notion-hover dark:hover:bg-notion-darkHover transition-colors"
          >
            Enable Alerts
          </button>
          <button
            onClick={triggerTestNotification}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm transition-colors"
          >
            <BellRing className="w-3.5 h-3.5" /> Test Notification Now
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Monthly Grid */}
        <div className="lg:col-span-2 rounded-xl border border-notion-border dark:border-notion-darkBorder overflow-hidden bg-notion-bg dark:bg-notion-darkBg">
          <div className="px-4 py-3 border-b border-notion-border dark:border-notion-darkBorder flex items-center justify-between bg-notion-callout/50 dark:bg-notion-darkCallout/50">
            <h2 className="text-sm font-semibold">{monthName}</h2>
            <div className="flex items-center gap-1">
              <button
                onClick={() => changeMonth(-1)}
                className="p-1.5 rounded-md hover:bg-notion-hover dark:hover:bg-notion-darkHover"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={jumpToday}
                className="px-2.5 py-1 rounded-md text-xs font-medium hover:bg-notion-hover dark:hover:bg-notion-darkHover"
              >
                Today
              </button>
              <button
                onClick={() => changeMonth(1)}
                className="p-1.5 rounded-md hover:bg-notion-hover dark:hover:bg-notion-darkHover"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Days of week */}
          <div className="grid grid-cols-7 text-center text-[11px] font-semibold text-notion-muted border-b border-notion-border dark:border-notion-darkBorder bg-notion-callout/30 dark:bg-notion-darkCallout/30 py-1.5">
            <div>Sun</div><div>Mon</div><div>Tue</div><div>Wed</div><div>Thu</div><div>Fri</div><div>Sat</div>
          </div>

          {/* Month cells */}
          <div className="grid grid-cols-7">
            {emptyDays.map((_, i) => (
              <div
                key={`empty-${i}`}
                className="min-h-[64px] sm:min-h-[86px] p-1.5 bg-notion-callout/30 dark:bg-notion-darkCallout/20 border-r border-b border-notion-border dark:border-notion-darkBorder"
              />
            ))}
            {monthDays.map((d) => {
              const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
              const dayTasks = tasks.filter(t => t.scheduledDate === iso);
              const isSelected = iso === selectedDate;
              const isToday = iso === todayISO;

              return (
                <button
                  key={iso}
                  onClick={() => setSelectedDate(iso)}
                  className={`min-h-[64px] sm:min-h-[86px] p-1.5 text-left border-r border-b border-notion-border dark:border-notion-darkBorder flex flex-col justify-start gap-1 transition-colors ${
                    isSelected
                      ? 'bg-blue-50/70 dark:bg-blue-950/30 ring-1 ring-inset ring-blue-500'
                      : 'hover:bg-notion-callout/60 dark:hover:bg-notion-darkCallout/60'
                  }`}
                >
                  <span
                    className={`text-xs font-medium w-6 h-6 rounded-full flex items-center justify-center ${
                      isToday ? 'bg-rose-500 text-white font-bold' : ''
                    }`}
                  >
                    {d}
                  </span>
                  <div className="w-full space-y-0.5 overflow-hidden">
                    {dayTasks.slice(0, 2).map((t) => {
                      const color = getSubjectColor(t.subject);
                      const isDone = t.status === 'completed';
                      return (
                        <div
                          key={t._id}
                          className={`hidden sm:flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium truncate text-white ${
                            isDone ? 'opacity-50 line-through' : ''
                          }`}
                          style={{ backgroundColor: color }}
                        >
                          <span className="truncate">{t.topic}</span>
                        </div>
                      );
                    })}
                    {dayTasks.length > 0 && (
                      <div className="flex sm:hidden items-center gap-1 flex-wrap mt-0.5">
                        {dayTasks.slice(0, 3).map((t) => (
                          <span
                            key={t._id}
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: getSubjectColor(t.subject) }}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Day Timeline + Add Task Form */}
        <div className="rounded-xl border border-notion-border dark:border-notion-darkBorder bg-notion-callout/40 dark:bg-notion-darkCallout/40 p-4 flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-notion-border dark:border-notion-darkBorder pb-2.5">
              <div>
                <div className="text-xs text-notion-muted">Selected Date</div>
                <div className="text-sm font-semibold font-mono">{selectedDate}</div>
              </div>
              <span className="text-xs px-2 py-0.5 rounded bg-notion-hover dark:bg-notion-darkHover font-medium">
                {selectedTasks.length} task{selectedTasks.length === 1 ? '' : 's'}
              </span>
            </div>

            {selectedTasks.length === 0 ? (
              <p className="text-xs text-notion-muted py-6 text-center">No study tasks marked on this date.</p>
            ) : (
              <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
                {selectedTasks.map((t) => {
                  const color = getSubjectColor(t.subject);
                  const isDone = t.status === 'completed';
                  return (
                    <div
                      key={t._id}
                      className="p-3 rounded-lg bg-notion-bg dark:bg-notion-darkBg border border-notion-border dark:border-notion-darkBorder space-y-2"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
                        <span className="font-mono text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                          {formatTime12h(t.scheduledTime)}
                        </span>
                        <span className="text-[11px] text-notion-muted">· {t.durationMins || 45}m</span>
                        <span className="text-[10px] text-notion-muted font-mono ml-auto">P:{t.priorityWeight || 50}</span>
                      </div>
                      <div className={`text-xs font-semibold ${isDone ? 'line-through opacity-60' : ''}`}>
                        {t.topic}
                      </div>
                      <div className="text-[11px] text-notion-muted">{t.subject}</div>
                      <div className="flex items-center gap-1.5 pt-1">
                        {isDone ? (
                          <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                            <Check className="w-3.5 h-3.5" /> Completed
                          </span>
                        ) : (
                          <>
                            <button
                              onClick={() => handleMarkDone(t._id)}
                              className="flex-1 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-medium transition-colors"
                            >
                              Complete
                            </button>
                            <button
                              onClick={() => handleMarkMissed(t._id)}
                              className="flex-1 py-1 rounded border border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 text-[11px] font-medium transition-colors"
                            >
                              Missed → Shift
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

          {/* Quick Add Study Event Form */}
          <form onSubmit={handleAddTask} className="pt-3 border-t border-notion-border dark:border-notion-darkBorder space-y-2.5">
            <div className="text-xs font-semibold">Add Study Event</div>
            <input
              type="text"
              placeholder="Subject (e.g. Operating Systems)"
              required
              value={formSubject}
              onChange={(e) => setFormSubject(e.target.value)}
              className="w-full rounded-md border border-notion-border dark:border-notion-darkBorder bg-notion-bg dark:bg-notion-darkBg px-2.5 py-1.5 text-xs focus:ring-1 focus:ring-blue-500"
            />
            <input
              type="text"
              required
              placeholder="Topic (e.g., OS Deadlocks)"
              value={formTopic}
              onChange={(e) => setFormTopic(e.target.value)}
              className="w-full rounded-md border border-notion-border dark:border-notion-darkBorder bg-notion-bg dark:bg-notion-darkBg px-2.5 py-1.5 text-xs focus:ring-1 focus:ring-blue-500"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                required
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="rounded-md border border-notion-border dark:border-notion-darkBorder bg-notion-bg dark:bg-notion-darkBg px-2 py-1.5 text-xs"
              />
              <input
                type="time"
                required
                value={formTime}
                onChange={(e) => setFormTime(e.target.value)}
                className="rounded-md border border-notion-border dark:border-notion-darkBorder bg-notion-bg dark:bg-notion-darkBg px-2 py-1.5 text-xs"
              />
            </div>
            <div className="flex gap-2">
              <input
                type="number"
                min="15"
                max="180"
                value={formDuration}
                onChange={(e) => setFormDuration(e.target.value)}
                className="w-20 rounded-md border border-notion-border dark:border-notion-darkBorder bg-notion-bg dark:bg-notion-darkBg px-2.5 py-1.5 text-xs"
                title="Duration in minutes"
              />
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 py-1.5 rounded-md bg-notion-text dark:bg-white text-white dark:text-notion-darkBg text-xs font-semibold hover:opacity-90 transition-opacity"
              >
                {submitting ? 'Marking...' : '+ Mark on Calendar'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
