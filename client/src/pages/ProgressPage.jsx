import React from 'react';
import { Sparkles, BookOpen, AlertTriangle } from 'lucide-react';
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, BarElement, Title, Tooltip, Legend, Filler } from 'chart.js';
import { Line, Bar } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Title, Tooltip, Legend, Filler);

export default function ProgressPage({ report, onOpenCheckin, onNavigateStudy, isDarkMode }) {
  const overallPct = report?.completionPercentage ?? 0;
  const completedTasks = report?.completedTasks ?? 0;
  const totalTasks = report?.totalTasks ?? 0;
  const avgQuiz = report?.avgQuizScore ?? 0;
  const weakTopics = report?.weakTopics || [];
  const subjectProgress = report?.subjectProgress || [];
  const topicMastery = report?.topicMastery || [];
  const recommendations = report?.recommendations || '';
  const trendData = report?.trendData || [];

  const textColor = isDarkMode ? '#9B9A97' : '#787774';
  const gridColor = isDarkMode ? 'rgba(255,255,255,0.08)' : 'rgba(55,53,47,0.08)';

  // Trend Line Chart
  const lineChartData = {
    labels: trendData.map(h => (h.topic || '').slice(0, 14)),
    datasets: [{
      label: 'Quiz Score (%)',
      data: trendData.map(h => h.score),
      borderColor: '#2563EB',
      backgroundColor: 'rgba(37, 99, 235, 0.12)',
      fill: true,
      tension: 0.3,
      pointRadius: 4
    }]
  };

  const lineChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      x: { ticks: { color: textColor, font: { size: 10 } }, grid: { display: false } },
      y: { min: 0, max: 100, ticks: { color: textColor, font: { size: 10 } }, grid: { color: gridColor } }
    }
  };

  // Subject Mastery Bar Chart
  const barChartData = {
    labels: subjectProgress.map(s => s.subject.slice(0, 14)),
    datasets: [{
      label: 'Progress (%)',
      data: subjectProgress.map(s => s.completionPercentage),
      backgroundColor: subjectProgress.map(s => s.completionPercentage < 50 ? '#EF4444' : (s.completionPercentage < 75 ? '#F59E0B' : '#10B981')),
      borderRadius: 6
    }]
  };

  const barChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      x: { ticks: { color: textColor, font: { size: 10 } }, grid: { display: false } },
      y: { min: 0, max: 100, ticks: { color: textColor, font: { size: 10 } }, grid: { color: gridColor } }
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-4xl mb-2">📊</div>
          <h1 className="text-3xl font-bold tracking-tight">Progress</h1>
          <p className="text-sm text-notion-muted dark:text-notion-darkMuted mt-1">
            Track your overall completion progress bar, subject progress bars, quiz score trends, and weak topics.
          </p>
        </div>
        <button
          onClick={onOpenCheckin}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold shrink-0 shadow-sm transition-colors"
        >
          <Sparkles className="w-3.5 h-3.5" /> Run Progress Check-in
        </button>
      </div>

      {/* Overall Mastery Progress Bar */}
      <div className="p-5 rounded-xl border border-notion-border dark:border-notion-darkBorder bg-notion-callout/50 dark:bg-notion-darkCallout/50 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-sm font-semibold">Overall Completion Progress</div>
            <div className="text-xs text-notion-muted">
              Average Quiz Score: <strong>{avgQuiz}%</strong> · {weakTopics.length} weak topic(s) detected by ML
            </div>
            <div className="text-xs text-notion-muted">
              {completedTasks} of {totalTasks} tasks
            </div>
          </div>
          <span className="text-2xl font-bold text-blue-600 dark:text-blue-400">{overallPct}%</span>
        </div>
        <div className="w-full h-3.5 bg-notion-hover dark:bg-notion-darkHover rounded-full overflow-hidden">
          <div
            className="h-full bg-blue-600 dark:bg-blue-500 rounded-full transition-all duration-500"
            style={{ width: `${overallPct}%` }}
          />
        </div>
      </div>

      {/* AI Personalized Recommendations Banner */}
      {recommendations && (
        <div className="p-5 rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/40 dark:bg-blue-950/20 space-y-2">
          <h3 className="text-sm font-semibold flex items-center gap-2 text-blue-900 dark:text-blue-300">
            <span>💡</span> AI Personalized Recommendations
          </h3>
          <div className="text-xs leading-relaxed text-notion-text dark:text-notion-darkText whitespace-pre-line">
            {recommendations}
          </div>
        </div>
      )}

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="p-5 rounded-xl border border-notion-border dark:border-notion-darkBorder bg-notion-bg dark:bg-notion-darkBg">
          <h3 className="text-sm font-semibold mb-1">Quiz Score Trend</h3>
          <p className="text-[11px] text-notion-muted mb-4">Your recent quiz scores over time (retrieved from MongoDB).</p>
          {trendData.length > 0 ? (
            <div className="h-60 relative">
              <Line data={lineChartData} options={lineChartOptions} />
            </div>
          ) : (
            <div className="h-60 flex items-center justify-center text-center p-5 rounded-lg border border-dashed border-notion-border dark:border-notion-darkBorder">
              <div>
                <p className="text-sm font-semibold">No quiz scores yet</p>
                <p className="text-xs text-notion-muted mt-1">Take a quiz to start your score trend.</p>
              </div>
            </div>
          )}
        </div>
        <div className="p-5 rounded-xl border border-notion-border dark:border-notion-darkBorder bg-notion-bg dark:bg-notion-darkBg">
          <h3 className="text-sm font-semibold mb-1">Subject Progress Breakdown</h3>
          <p className="text-[11px] text-notion-muted mb-4">Calculated mastery across subjects.</p>
          {subjectProgress.length > 0 ? (
            <div className="h-60 relative">
              <Bar data={barChartData} options={barChartOptions} />
            </div>
          ) : (
            <div className="h-60 flex items-center justify-center text-center p-5 rounded-lg border border-dashed border-notion-border dark:border-notion-darkBorder">
              <div>
                <p className="text-sm font-semibold">No subject progress yet</p>
                <p className="text-xs text-notion-muted mt-1">Take a quiz to see mastery by subject.</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Individual Subject Progress Bars */}
      <div className="space-y-3">
        <h2 className="text-base font-semibold border-b border-notion-border dark:border-notion-darkBorder pb-2">
          Subject Progress Bars
        </h2>
        <div className="space-y-3">
          {subjectProgress.length === 0 ? (
            <div className="p-5 rounded-xl border border-dashed border-notion-border dark:border-notion-darkBorder text-center">
              <p className="text-sm font-semibold">No subject progress yet</p>
              <p className="text-xs text-notion-muted mt-1">Take a quiz to see mastery by subject.</p>
            </div>
          ) : subjectProgress.map((sp) => (
            <div
              key={sp.subject}
              className="p-4 rounded-xl border border-notion-border dark:border-notion-darkBorder bg-notion-bg dark:bg-notion-darkBg space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm font-semibold">{sp.subject}</div>
                  <div className="text-xs text-notion-muted">{sp.completedTopics} of {sp.totalTopics} tasks</div>
                </div>
                <span className="font-mono text-xs font-bold">{sp.completionPercentage}%</span>
              </div>
              <div className="w-full h-2 bg-notion-hover dark:bg-notion-darkHover rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-600 rounded-full transition-all duration-300"
                  style={{ width: `${sp.completionPercentage}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Topic Mastery */}
      <div className="space-y-3">
        <h2 className="text-base font-semibold border-b border-notion-border dark:border-notion-darkBorder pb-2">
          Topic Mastery
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {topicMastery.map((topic) => (
            <div
              key={`${topic.subject}-${topic.topic}`}
              className="p-4 rounded-xl border border-notion-border dark:border-notion-darkBorder bg-notion-bg dark:bg-notion-darkBg"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold">{topic.topic}</div>
                  <div className="text-xs text-notion-muted">{topic.subject}</div>
                </div>
                <span className="text-sm font-bold text-blue-600 dark:text-blue-400">
                  {topic.status === 'ok'
                    ? `${topic.masteryScore}%`
                    : topic.status === 'not_updated'
                      ? `${topic.masteryScore}% · Not updated`
                      : 'Take a quiz to see mastery'}
                </span>
              </div>
              {(topic.status === 'ok' || topic.status === 'not_updated') && topic.modelVersion && (
                <div className="text-[10px] text-notion-muted mt-2">
                  Model: {topic.modelVersion}
                </div>
              )}
            </div>
          ))}
          {topicMastery.length === 0 && (
            <div className="md:col-span-2 p-5 rounded-xl border border-dashed border-notion-border dark:border-notion-darkBorder text-center">
              <p className="text-sm font-semibold">No topic mastery yet</p>
              <p className="text-xs text-notion-muted mt-1">Take a quiz to see mastery for your topics.</p>
              <button
                onClick={() => onNavigateStudy('', true)}
                className="mt-3 px-4 py-2 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
              >
                Take a quiz
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Weak Areas Report */}
      {weakTopics.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-base font-semibold border-b border-notion-border dark:border-notion-darkBorder pb-2 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-500" /> Weak Areas Report
          </h2>
          <div className="space-y-2.5">
            {weakTopics.map((w) => (
              <div
                key={w._id || w.topic}
                className="p-3.5 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50/30 dark:bg-rose-950/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold">{w.topic}</span>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-rose-100 text-rose-800 dark:bg-rose-900/60 dark:text-rose-300">
                      {w.cluster || 'High Risk'}
                    </span>
                  </div>
                  <div className="text-xs text-notion-muted mt-0.5">
                    {w.subject} · Mastery: {w.masteryScore}% · Predicted Risk: {w.predictedRisk || 50}%
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => onNavigateStudy(w.topic)}
                    className="px-3 py-1.5 rounded-md border border-notion-border dark:border-notion-darkBorder text-xs font-medium hover:bg-notion-hover dark:hover:bg-notion-darkHover transition-colors flex items-center gap-1.5"
                  >
                    <BookOpen className="w-3.5 h-3.5" /> Study
                  </button>
                  <button
                    onClick={() => onNavigateStudy(w.topic, true)}
                    className="px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium transition-colors"
                  >
                    Take Quiz
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
