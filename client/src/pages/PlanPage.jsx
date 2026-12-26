import React, { useState } from 'react';
import { 
  UploadCloud, 
  PlusCircle, 
  CalendarPlus, 
  FileText, 
  ChevronRight, 
  Loader2 
} from 'lucide-react';
import { Api, offsetISODate, formatTime12h } from '../services/api';

export default function PlanPage({
  modules,
  onRefreshTasks,
  onStudyTopic,
  onStartQuiz,
  onNavigate,
  onToast
}) {
  const [syllabusText, setSyllabusText] = useState('');
  const [preferredTime, setPreferredTime] = useState('18:00');
  const [selectedFile, setSelectedFile] = useState(null);
  const [generating, setGenerating] = useState(false);

  // Quick add form state
  const [qaSubject, setQaSubject] = useState('');
  const [qaTopic, setQaTopic] = useState('');
  const [qaDate, setQaDate] = useState(offsetISODate(1));
  const [qaTime, setQaTime] = useState('18:00');
  const [qaDifficulty, setQaDifficulty] = useState(3);
  const [adding, setAdding] = useState(false);

  // Toggle open module state
  const [openMods, setOpenMods] = useState({});

  const toggleMod = (modId) => {
    setOpenMods(prev => ({ ...prev, [modId]: !prev[modId] }));
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      onToast(`Attached "${file.name}" for syllabus extraction!`, 'success');
    }
  };

  const loadSampleSyllabus = () => {
    setSyllabusText(`Unit 1: Machine Learning Fundamentals
- Linear Regression & Gradient Descent
- Logistic Regression & Classification
- Overfitting, Underfitting & Cross Validation

Unit 2: Computer Networks
- OSI Model vs TCP/IP Layers
- IP Addressing & Subnetting`);
    onToast('Sample CS syllabus loaded!', 'info');
  };

  const handleGeneratePlan = async () => {
    if (!syllabusText.trim() && !selectedFile) {
      onToast('Please paste syllabus text or attach a syllabus file.', 'warning');
      return;
    }

    setGenerating(true);
    try {
      const formData = new FormData();
      if (syllabusText.trim()) formData.append('syllabusText', syllabusText);
      if (preferredTime) formData.append('preferredTime', preferredTime);
      if (selectedFile) formData.append('file', selectedFile);

      const data = await Api.request('/api/plan/generate', {
        method: 'POST',
        body: formData
      });

      if (data.ok) {
        await onRefreshTasks();
        onToast(data.message || 'Study plan generated & synced to Calendar!', 'success');
      }
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setGenerating(false);
    }
  };

  const handleQuickAdd = async (e) => {
    e.preventDefault();
    if (!qaSubject || !qaTopic || !qaDate) return;

    setAdding(true);
    try {
      const data = await Api.request('/api/plan/tasks', {
        method: 'POST',
        body: JSON.stringify({
          subject: qaSubject,
          topic: qaTopic,
          scheduledDate: qaDate,
          scheduledTime: qaTime,
          difficulty: qaDifficulty
        })
      });

      if (data.ok) {
        await onRefreshTasks();
        setQaTopic('');
        onToast(`Added "${qaTopic}" and marked on Calendar!`, 'success');
      }
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setAdding(false);
    }
  };

  const toggleTaskCompletion = async (taskId, currentStatus, currentMastery) => {
    const newStatus = currentStatus === 'completed' ? 'pending' : 'completed';
    const newMastery = newStatus === 'completed' ? Math.max(80, currentMastery + 20) : Math.max(30, currentMastery - 20);

    try {
      await Api.request(`/api/plan/tasks/${taskId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: newStatus, masteryScore: newMastery })
      });
      await onRefreshTasks();
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  return (
    <div className="page-enter space-y-8">
      <div>
        <div className="text-4xl mb-2">📋</div>
        <h1 className="text-3xl font-bold tracking-tight">Study Plan</h1>
        <p className="text-sm text-notion-muted dark:text-notion-darkMuted mt-1">
          Upload your syllabus or add topics manually. Every generated topic automatically syncs to your Calendar with timed reminders.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        {/* Syllabus Upload & AI Plan Generator */}
        <div className="lg:col-span-3 p-5 rounded-xl bg-notion-callout dark:bg-notion-darkCallout border border-notion-border dark:border-notion-darkBorder space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <UploadCloud className="w-4 h-4 text-blue-600" /> Upload or Paste Syllabus
            </h2>
            <button
              onClick={loadSampleSyllabus}
              className="text-xs font-medium px-2.5 py-1 rounded-md border border-notion-border dark:border-notion-darkBorder bg-notion-bg dark:bg-notion-darkBg hover:bg-notion-hover dark:hover:bg-notion-darkHover"
            >
              ✨ Load Sample CS Syllabus
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md border border-dashed border-notion-border dark:border-notion-darkBorder bg-notion-bg dark:bg-notion-darkBg hover:border-blue-500 cursor-pointer text-xs font-medium">
              <FileText className="w-3.5 h-3.5 text-notion-muted" />
              <span>{selectedFile ? selectedFile.name : 'Upload .pdf / .txt / Image'}</span>
              <input
                type="file"
                accept=".txt,.md,.pdf,.png,.jpg,.jpeg"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
            <div className="flex items-center gap-2 text-xs">
              <label className="text-notion-muted">Preferred Time:</label>
              <input
                type="time"
                value={preferredTime}
                onChange={(e) => setPreferredTime(e.target.value)}
                className="rounded-md border border-notion-border dark:border-notion-darkBorder bg-notion-bg dark:bg-notion-darkBg px-2 py-1 text-xs"
              />
            </div>
          </div>

          <textarea
            rows="5"
            value={syllabusText}
            onChange={(e) => setSyllabusText(e.target.value)}
            placeholder="Paste your syllabus units and topics here...&#10;Example:&#10;Unit 1: Operating Systems&#10;- Process Synchronization&#10;- Virtual Memory & Paging"
            className="w-full rounded-lg border border-notion-border dark:border-notion-darkBorder bg-notion-bg dark:bg-notion-darkBg p-3 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          />

          <button
            onClick={handleGeneratePlan}
            disabled={generating}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-notion-text dark:bg-white text-white dark:text-notion-darkBg text-xs font-semibold hover:opacity-90"
          >
            {generating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Analyzing with Gemini & Syncing to Calendar...</span>
              </>
            ) : (
              <>
                <CalendarPlus className="w-4 h-4" />
                <span>Generate Study Plan & Sync to Calendar</span>
              </>
            )}
          </button>
        </div>

        {/* Quick Add Topic Form */}
        <form onSubmit={handleQuickAdd} className="lg:col-span-2 p-5 rounded-xl border border-notion-border dark:border-notion-darkBorder bg-notion-bg dark:bg-notion-darkBg space-y-3.5">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <PlusCircle className="w-4 h-4 text-emerald-600" /> Quick Add Topic to Plan
          </h2>
          <div>
            <label className="block text-[11px] font-medium text-notion-muted mb-1">Subject Name</label>
            <input
              type="text"
              required
              value={qaSubject}
              onChange={(e) => setQaSubject(e.target.value)}
              placeholder="e.g. Computer Networks"
              className="w-full rounded-md border border-notion-border dark:border-notion-darkBorder bg-notion-callout/40 dark:bg-notion-darkCallout px-3 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-notion-muted mb-1">Topic Name</label>
            <input
              type="text"
              required
              value={qaTopic}
              onChange={(e) => setQaTopic(e.target.value)}
              placeholder="e.g. TCP Congestion Control"
              className="w-full rounded-md border border-notion-border dark:border-notion-darkBorder bg-notion-callout/40 dark:bg-notion-darkCallout px-3 py-1.5 text-xs"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-medium text-notion-muted mb-1">Target Date</label>
              <input
                type="date"
                required
                value={qaDate}
                onChange={(e) => setQaDate(e.target.value)}
                className="w-full rounded-md border border-notion-border dark:border-notion-darkBorder bg-notion-callout/40 dark:bg-notion-darkCallout px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-notion-muted mb-1">Study Time</label>
              <input
                type="time"
                required
                value={qaTime}
                onChange={(e) => setQaTime(e.target.value)}
                className="w-full rounded-md border border-notion-border dark:border-notion-darkBorder bg-notion-callout/40 dark:bg-notion-darkCallout px-2.5 py-1.5 text-xs"
              />
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-notion-muted mb-1">Difficulty (1-5)</label>
            <select
              value={qaDifficulty}
              onChange={(e) => setQaDifficulty(parseInt(e.target.value, 10))}
              className="w-full rounded-md border border-notion-border dark:border-notion-darkBorder bg-notion-callout/40 dark:bg-notion-darkCallout px-2.5 py-1.5 text-xs"
            >
              <option value="2">Easy (2/5)</option>
              <option value="3">Medium (3/5)</option>
              <option value="4">Hard (4/5)</option>
              <option value="5">Very Hard (5/5)</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={adding}
            className="w-full py-2 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-2"
          >
            {adding ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Adding topic...
              </>
            ) : '+ Add & Mark on Calendar'}
          </button>
        </form>
      </div>

      {/* Active Study Roadmap */}
      <div className="space-y-3">
        <div className="flex items-center justify-between border-b border-notion-border dark:border-notion-darkBorder pb-2">
          <h2 className="text-base font-semibold">Active Study Roadmap ({modules.length} Subjects)</h2>
          <button onClick={() => onNavigate('calendar')} className="text-xs text-blue-600 dark:text-blue-400 hover:underline">
            View Synced Calendar →
          </button>
        </div>

        <div className="space-y-2.5">
          {modules.length === 0 ? (
            <div className="p-6 rounded-xl border border-dashed border-notion-border dark:border-notion-darkBorder text-center">
              <p className="text-sm font-semibold">Your study roadmap is empty</p>
              <p className="text-xs text-notion-muted mt-1">Add a topic above or generate a plan from your syllabus.</p>
            </div>
          ) : modules.map((mod) => {
            const isExpanded = openMods[mod.id] !== false; // default open
            const doneCount = mod.topics.filter(t => t.status === 'completed' || t.masteryScore >= 75).length;
            return (
              <div key={mod.id} className="rounded-lg border border-notion-border dark:border-notion-darkBorder overflow-hidden">
                <div
                  onClick={() => toggleMod(mod.id)}
                  className="px-4 py-3 bg-notion-callout/60 dark:bg-notion-darkCallout/60 hover:bg-notion-hover/70 dark:hover:bg-notion-darkHover/70 cursor-pointer flex items-center justify-between gap-2 select-none"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <ChevronRight className={`w-4 h-4 text-notion-muted transition-transform ${isExpanded ? 'rotate-90' : ''}`} />
                    <span className="text-base">{mod.icon}</span>
                    <span className="font-semibold text-sm truncate">{mod.title}</span>
                    <span className="text-[11px] text-notion-muted shrink-0">({doneCount}/{mod.topics.length} done)</span>
                  </div>
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: mod.color }} />
                </div>

                {isExpanded && (
                  <div className="divide-y divide-notion-border/60 dark:divide-notion-darkBorder bg-notion-bg dark:bg-notion-darkBg">
                    {mod.topics.map((t) => {
                      const isDone = t.status === 'completed';
                      const score = Math.max(0, Math.min(100, Math.round(t.masteryScore ?? 30)));
                      let badgeCls = 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300';
                      let statusText = 'Strong';
                      if (score < 50) {
                        badgeCls = 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300';
                        statusText = 'Weak';
                      } else if (score < 75) {
                        badgeCls = 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300';
                        statusText = 'Needs Revision';
                      }

                      return (
                        <div key={t._id} className="px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-notion-callout/30 dark:hover:bg-notion-darkCallout/30">
                          <div className="flex items-start gap-3 min-w-0">
                            <input
                              type="checkbox"
                              checked={isDone}
                              onChange={() => toggleTaskCompletion(t._id, t.status, t.masteryScore || 30)}
                              className="mt-1 w-4 h-4 rounded cursor-pointer accent-blue-600 shrink-0"
                            />
                            <div className="min-w-0">
                              <div className={`text-sm font-medium ${isDone ? 'line-through text-notion-muted' : ''}`}>
                                {t.topic}
                              </div>
                              <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-notion-muted">
                                <span>📅 {t.scheduledDate}</span>
                                <span>·</span>
                                <span>⏰ {formatTime12h(t.scheduledTime || '18:00')}</span>
                                <span>·</span>
                                <span className={`px-1.5 py-0.5 rounded font-semibold ${badgeCls}`}>
                                  {statusText} ({score}%)
                                </span>
                                <span>·</span>
                                <span className="font-mono text-[10px] text-blue-600 dark:text-blue-400">
                                  ML Risk: {t.predictedRisk || 40}% · Optimal: {t.optimalDuration || t.durationMins || 45}m
                                </span>
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 pl-7 md:pl-0 shrink-0">
                            <button
                              onClick={() => onStudyTopic(t.topic, t._id)}
                              className="px-2.5 py-1.5 rounded-md border border-notion-border dark:border-notion-darkBorder text-xs font-medium hover:bg-notion-hover dark:hover:bg-notion-darkHover"
                            >
                              📖 Study
                            </button>
                            <button
                              onClick={() => onStartQuiz(t._id, t.topic)}
                              className="px-2.5 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium"
                            >
                              📝 Quiz
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
