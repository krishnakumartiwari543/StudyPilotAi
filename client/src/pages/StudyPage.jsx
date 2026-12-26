import React, { useState } from 'react';
import { 
  Sparkles, 
  Loader2, 
  CheckCircle2, 
  ImagePlus, 
  FileText 
} from 'lucide-react';
import { Api } from '../services/api';

function createSubmissionId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export default function StudyPage({
  tasks,
  initialTopic,
  initialTaskId,
  initialSubTab = 'learn',
  onRefreshTasks,
  onNavigate,
  onToast
}) {
  const [subTab, setSubTab] = useState(initialSubTab); // 'learn' | 'quiz'
  const [topicQuery, setTopicQuery] = useState(initialTopic || '');
  const [uploadedFile, setUploadedFile] = useState(null);
  const [generatedNotes, setGeneratedNotes] = useState(null);
  const [loadingNotes, setLoadingNotes] = useState(false);
  const [notesError, setNotesError] = useState('');

  // Quiz State
  const [quizState, setQuizState] = useState({
    taskId: initialTaskId || null,
    topicTitle: initialTopic || '',
    questions: [],
    currentIndex: 0,
    score: 0,
    percentage: 0,
    answered: false,
    finished: false,
    answersLog: [],
    sessionId: null,
    submissionId: null,
    answerReview: [],
    submissionError: '',
    generationError: '',
    submitting: false,
    loading: false
  });

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      const isImg = file.type.startsWith('image/');
      setUploadedFile({
        rawFile: file,
        name: file.name,
        isImage: isImg,
        previewUrl: isImg ? URL.createObjectURL(file) : null
      });
      onToast(`Attached "${file.name}"!`, 'success');
    }
  };

  const handleGenerateNotes = async (customTopic = null) => {
    const query = customTopic || topicQuery.trim();
    if (!query && !uploadedFile) {
      onToast('Enter a topic or attach a file first.', 'warning');
      return;
    }

    setLoadingNotes(true);
    setNotesError('');
    try {
      const formData = new FormData();
      if (query) formData.append('topic', query);
      if (uploadedFile?.rawFile) formData.append('file', uploadedFile.rawFile);

      const data = await Api.request('/api/study/explain', {
        method: 'POST',
        body: formData
      });

      if (data.ok) {
        setGeneratedNotes({
          topicTitle: data.topicTitle,
          content: data.content,
          sourceName: data.sourceName
        });
      }
    } catch (err) {
      setNotesError(err.message || 'Study notes could not be generated.');
      onToast(err.message, 'error');
    } finally {
      setLoadingNotes(false);
    }
  };

  const handleStartQuiz = async (topicTitle, taskId = null, notesContext = '') => {
    setSubTab('quiz');
    setQuizState({
      taskId,
      topicTitle,
      questions: [],
      currentIndex: 0,
      score: 0,
      percentage: 0,
      answered: false,
      finished: false,
      answersLog: [],
      sessionId: null,
      submissionId: createSubmissionId(),
      answerReview: [],
      submissionError: '',
      generationError: '',
      submitting: false,
      loading: true
    });

    try {
      const requestBody = { topic: topicTitle, notesContext };
      if (taskId !== undefined && taskId !== null) {
        requestBody.taskId = taskId;
      }
      const data = await Api.request('/api/study/quiz', {
        method: 'POST',
        body: JSON.stringify(requestBody)
      });

      if (data.ok && Array.isArray(data.questions) && data.questions.length > 0) {
        setQuizState(prev => ({
          ...prev,
          questions: data.questions,
          sessionId: data.sessionId,
          loading: false
        }));
      } else {
        setQuizState(prev => ({
          ...prev,
          loading: false,
          generationError: 'The quiz service did not return any questions. Please try again.'
        }));
      }
    } catch (err) {
      onToast('Failed to generate quiz: ' + err.message, 'error');
      setQuizState(prev => ({
        ...prev,
        loading: false,
        generationError: err.message || 'The quiz could not be generated.'
      }));
    }
  };

  const handleAnswerClick = (optIdx) => {
    if (quizState.answered) return;

    setQuizState(prev => {
      const updatedLog = [...prev.answersLog];
      updatedLog[prev.currentIndex] = optIdx;
      return {
        ...prev,
        answered: true,
        answersLog: updatedLog
      };
    });
  };

  const handleNextQuestion = async () => {
    if (quizState.currentIndex + 1 < quizState.questions.length) {
      setQuizState(prev => ({
        ...prev,
        currentIndex: prev.currentIndex + 1,
        answered: false
      }));
    } else {
      // Finished quiz -> submit to MongoDB
      await submitQuizResults();
    }
  };

  const submitQuizResults = async () => {
    setQuizState(prev => ({ ...prev, submitting: true, submissionError: '' }));
    try {
      const data = await Api.request('/api/study/quiz/submit', {
        method: 'POST',
        body: JSON.stringify({
          sessionId: quizState.sessionId,
          answersLog: quizState.answersLog,
          taskId: quizState.taskId,
          submissionId: quizState.submissionId
        })
      });

      if (data.ok) {
        setQuizState(prev => ({
          ...prev,
          score: data.score,
          percentage: data.percentage,
          answerReview: data.answerReview || [],
          finished: true,
          submitting: false
        }));
        try {
          await onRefreshTasks();
        } catch (refreshErr) {
          console.warn('Quiz saved but task refresh failed:', refreshErr);
        }
        if (data.revisionScheduled) {
          onToast(`Scored ${data.percentage}%. Revision scheduled for tomorrow!`, 'warning');
        } else {
          onToast('Quiz saved! Mastery score updated.', 'success');
        }
      }
    } catch (err) {
      setQuizState(prev => ({
        ...prev,
        submitting: false,
        submissionError: err.message
      }));
      onToast('Failed to submit quiz: ' + err.message, 'error');
    }
  };

  return (
    <div className="page-enter space-y-6">
      {/* Header + SubTab Selector */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-notion-border dark:border-notion-darkBorder pb-4">
        <div>
          <div className="text-4xl mb-2">📖</div>
          <h1 className="text-3xl font-bold tracking-tight">Study</h1>
          <p className="text-sm text-notion-muted dark:text-notion-darkMuted mt-1">
            Ask any topic, upload photos or documents for Gemini to read & explain, then test yourself with an instant Quiz.
          </p>
        </div>

        {notesError && (
          <div className="p-3 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50/60 dark:bg-rose-950/30 text-xs text-rose-800 dark:text-rose-300" role="alert">
            {notesError}
          </div>
        )}

        <div className="inline-flex p-1 rounded-lg bg-notion-callout dark:bg-notion-darkCallout border border-notion-border dark:border-notion-darkBorder self-start sm:self-auto shrink-0">
          <button
            onClick={() => setSubTab('learn')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              subTab === 'learn'
                ? 'bg-notion-bg dark:bg-notion-darkBg shadow-sm text-notion-text dark:text-white'
                : 'text-notion-muted hover:text-notion-text dark:hover:text-white'
            }`}
          >
            📚 Learn & Upload
          </button>
          <button
            onClick={() => setSubTab('quiz')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              subTab === 'quiz'
                ? 'bg-notion-bg dark:bg-notion-darkBg shadow-sm text-notion-text dark:text-white'
                : 'text-notion-muted hover:text-notion-text dark:hover:text-white'
            }`}
          >
            📝 Quiz
          </button>
        </div>
      </div>

      {/* LEARN & UPLOAD TAB */}
      {subTab === 'learn' && (
        <div className="space-y-6">
          <div className="p-5 rounded-xl bg-notion-callout dark:bg-notion-darkCallout border border-notion-border dark:border-notion-darkBorder space-y-4">
            <form onSubmit={(e) => { e.preventDefault(); handleGenerateNotes(); }} className="space-y-3">
              <label className="block text-xs font-semibold">Ask a Topic or Question</label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={topicQuery}
                  onChange={(e) => setTopicQuery(e.target.value)}
                  placeholder="e.g. Normalization in DBMS, Deadlocks in OS, or ask about your uploaded photo/doc..."
                  className="flex-1 rounded-lg border border-notion-border dark:border-notion-darkBorder bg-notion-bg dark:bg-notion-darkBg px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                />
                <button
                  type="submit"
                  disabled={loadingNotes}
                  className="px-5 py-2.5 rounded-lg bg-notion-text dark:bg-white text-white dark:text-notion-darkBg text-xs font-semibold hover:opacity-90 shrink-0 inline-flex items-center justify-center gap-2"
                >
                  {loadingNotes ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Analyzing with Gemini...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Explain with AI</span>
                    </>
                  )}
                </button>
              </div>
            </form>

            {/* Multimodal Upload Box */}
            <div className="pt-2 border-t border-notion-border/70 dark:border-notion-darkBorder space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-notion-muted">
                  Attach Photo (Notes / Textbook) or Document (.pdf, .txt, .md)
                </span>
                {uploadedFile && (
                  <button onClick={() => setUploadedFile(null)} className="text-xs text-rose-600 dark:text-rose-400 hover:underline">
                    Remove attachment
                  </button>
                )}
              </div>

              {uploadedFile ? (
                <div className="p-3 rounded-lg bg-notion-bg dark:bg-notion-darkBg border border-notion-border dark:border-notion-darkBorder flex items-center gap-3">
                  {uploadedFile.isImage ? (
                    <img src={uploadedFile.previewUrl} alt="Preview" className="w-16 h-16 object-cover rounded-md border border-notion-border shrink-0" />
                  ) : (
                    <div className="w-12 h-12 rounded-md bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                      <FileText className="w-6 h-6" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold truncate">{uploadedFile.name}</div>
                    <div className="text-[11px] text-notion-muted">Ready for Gemini Multimodal Analysis</div>
                  </div>
                  <button
                    onClick={() => handleGenerateNotes()}
                    className="px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shrink-0"
                  >
                    Read & Explain
                  </button>
                </div>
              ) : (
                <label className="flex flex-col sm:flex-row items-center justify-center gap-2.5 p-4 rounded-lg border border-dashed border-notion-border dark:border-notion-darkBorder bg-notion-bg dark:bg-notion-darkBg hover:border-blue-500 cursor-pointer transition-colors">
                  <ImagePlus className="w-5 h-5 text-notion-muted" />
                  <span className="text-xs text-notion-muted text-center">
                    Click to upload <strong>Photo (.png, .jpg, .webp)</strong> or <strong>Document (.pdf, .txt, .md)</strong>
                  </span>
                  <input
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp,.pdf,.txt,.md"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
              )}
            </div>
          </div>

          {/* Generated Study Notes */}
          {generatedNotes ? (
            <div className="rounded-xl border border-notion-border dark:border-notion-darkBorder bg-notion-bg dark:bg-notion-darkBg overflow-hidden page-enter">
              <div className="px-5 py-4 border-b border-notion-border dark:border-notion-darkBorder bg-notion-callout/50 dark:bg-notion-darkCallout/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                    AI Study Notes
                  </div>
                  <h2 className="text-lg font-bold">{generatedNotes.topicTitle}</h2>
                  {generatedNotes.sourceName && (
                    <div className="text-[11px] text-notion-muted">Source: {generatedNotes.sourceName}</div>
                  )}
                </div>
                <button
                  onClick={() => handleStartQuiz(generatedNotes.topicTitle, null, generatedNotes.content)}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm shrink-0 transition-colors"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Start Quiz on This Topic →</span>
                </button>
              </div>

              <div className="p-5 sm:p-6 text-sm leading-relaxed whitespace-pre-wrap">
                {generatedNotes.content}
              </div>

              <div className="px-5 py-3.5 border-t border-notion-border dark:border-notion-darkBorder bg-notion-callout/40 dark:bg-notion-darkCallout/40 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-notion-muted">Finished reading? Test your understanding right now!</span>
                <button
                  onClick={() => handleStartQuiz(generatedNotes.topicTitle, null, generatedNotes.content)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                >
                  📝 Start Quiz on This Topic
                </button>
              </div>
            </div>
          ) : (
            /* Quick Topics from Plan */
            <div className="space-y-2.5">
              <div className="text-xs font-semibold text-notion-muted">Quick Topics from Your Plan:</div>
              {tasks.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {tasks.slice(0, 8).map(t => (
                    <button
                      key={t._id}
                      onClick={() => { setTopicQuery(t.topic); handleGenerateNotes(t.topic); }}
                      className="px-3 py-1.5 rounded-lg border border-notion-border dark:border-notion-darkBorder bg-notion-bg dark:bg-notion-darkBg hover:bg-notion-callout dark:hover:bg-notion-darkCallout text-xs font-medium transition-colors"
                    >
                      {t.topic}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="p-4 rounded-lg border border-dashed border-notion-border dark:border-notion-darkBorder text-center">
                  <p className="text-xs text-notion-muted">No topics in your plan yet. Add one to start learning.</p>
                  <button
                    onClick={() => onNavigate('plan')}
                    className="mt-2 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    Create a Study Plan →
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* QUIZ TAB */}
      {subTab === 'quiz' && (
        <div>
          {quizState.loading ? (
            <div className="p-10 rounded-xl border border-notion-border dark:border-notion-darkBorder bg-notion-callout/40 dark:bg-notion-darkCallout/40 text-center space-y-3">
              <Loader2 className="w-8 h-8 animate-spin mx-auto text-blue-600" />
              <div className="text-sm font-semibold">Generating 5-Question Quiz for "{quizState.topicTitle}"...</div>
              <p className="text-xs text-notion-muted">Calling Gemini API to tailor conceptual MCQs from your material.</p>
            </div>
          ) : quizState.generationError ? (
            <div className="p-6 sm:p-8 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/60 dark:bg-rose-950/30 text-center space-y-3" role="alert">
              <div className="text-3xl">⚠️</div>
              <h2 className="text-sm font-semibold">Could not generate a quiz</h2>
              <p className="text-xs text-notion-muted">{quizState.generationError}</p>
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  onClick={() => handleStartQuiz(quizState.topicTitle, quizState.taskId)}
                  className="px-4 py-2 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
                >
                  Retry
                </button>
                <button
                  onClick={() => setQuizState(prev => ({
                    ...prev,
                    taskId: null,
                    generationError: ''
                  }))}
                  className="px-4 py-2 rounded-md border border-notion-border dark:border-notion-darkBorder text-xs font-semibold"
                >
                  Choose Another Topic
                </button>
              </div>
            </div>
          ) : quizState.questions.length === 0 ? (
            <div className="p-6 sm:p-8 rounded-xl border border-notion-border dark:border-notion-darkBorder bg-notion-callout/40 dark:bg-notion-darkCallout/40 space-y-5">
              <div className="text-center space-y-1.5">
                <div className="text-4xl">📝</div>
                <h2 className="text-lg font-bold">Topic Quiz</h2>
                <p className="text-xs text-notion-muted max-w-md mx-auto">
                  Select any topic below (or generate notes in "Learn & Upload" and click "Start Quiz on This Topic"). Scores automatically save to MongoDB & update your Progress Report.
                </p>
              </div>
              {tasks.length > 0 ? (
                <div className="max-w-md mx-auto flex flex-col sm:flex-row gap-2">
                  <select
                    id="quiz-topic-select"
                    className="flex-1 rounded-lg border border-notion-border dark:border-notion-darkBorder bg-notion-bg dark:bg-notion-darkBg px-3 py-2 text-xs font-medium"
                  >
                    {tasks.map(t => (
                      <option key={t._id} value={t._id} data-name={t.topic}>
                        {t.subject} — {t.topic}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={() => {
                      const sel = document.getElementById('quiz-topic-select');
                      const opt = sel.options[sel.selectedIndex];
                      handleStartQuiz(opt.dataset.name, sel.value);
                    }}
                    className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shrink-0"
                  >
                    Start 5-Q Quiz
                  </button>
                </div>
              ) : (
                <div className="max-w-md mx-auto p-4 rounded-lg border border-dashed border-notion-border dark:border-notion-darkBorder text-center">
                  <p className="text-xs text-notion-muted">No topics are available for a quiz yet.</p>
                  <button
                    onClick={() => onNavigate('plan')}
                    className="mt-2 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    Add a topic to your plan →
                  </button>
                </div>
              )}
            </div>
          ) : quizState.finished ? (
            <div className="p-6 sm:p-8 rounded-xl border border-notion-border dark:border-notion-darkBorder bg-notion-callout/40 dark:bg-notion-darkCallout/40 text-center space-y-5 page-enter">
              <div className="text-5xl">{quizState.score >= 3 ? '🎉' : '🎯'}</div>
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-notion-muted">
                  Saved to MongoDB QuizAttempt
                </div>
                <h2 className="text-3xl font-bold mt-1">
                  {quizState.score} / {quizState.questions.length} ({Math.round((quizState.score / quizState.questions.length) * 100)}%)
                </h2>
                <div className="text-sm font-medium mt-1">{quizState.topicTitle}</div>
                <p className="text-xs text-notion-muted mt-2 max-w-md mx-auto">
                  {quizState.score >= 3
                    ? 'Awesome! Your mastery score and topic progress bar have been updated.'
                    : 'Score below 60%: Marked as a weak area in Progress Report and auto-scheduled a revision session on your Calendar for tomorrow via adaptiveEngine.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  onClick={() => handleStartQuiz(quizState.topicTitle, quizState.taskId)}
                  className="px-4 py-2 rounded-md border border-notion-border dark:border-notion-darkBorder text-xs font-semibold hover:bg-notion-hover dark:hover:bg-notion-darkHover"
                >
                  Retake Quiz
                </button>
                <button
                  onClick={() => onNavigate('progress')}
                  className="px-4 py-2 rounded-md bg-notion-text dark:bg-white text-white dark:text-notion-darkBg text-xs font-semibold"
                >
                  View Progress Report →
                </button>
              </div>
            </div>
          ) : (
            /* Active Question Card */
            <div className="rounded-xl border border-notion-border dark:border-notion-darkBorder bg-notion-bg dark:bg-notion-darkBg p-5 sm:p-6 space-y-5 page-enter">
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs text-notion-muted font-medium">
                  <span>{quizState.topicTitle} · Q{quizState.currentIndex + 1} of {quizState.questions.length}</span>
                  <span>Score: {quizState.score}</span>
                </div>
                <div className="w-full h-1.5 bg-notion-hover dark:bg-notion-darkHover rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-600 transition-all duration-300"
                    style={{ width: `${Math.round(((quizState.currentIndex + (quizState.answered ? 1 : 0)) / quizState.questions.length) * 100)}%` }}
                  />
                </div>
              </div>

              <h3 className="text-base sm:text-lg font-semibold leading-snug">
                {quizState.questions[quizState.currentIndex].question}
              </h3>

              <div className="space-y-2.5">
                {quizState.questions[quizState.currentIndex].options.map((opt, idx) => {
                  let cls = 'border-notion-border dark:border-notion-darkBorder hover:bg-notion-callout dark:hover:bg-notion-darkCallout';
                  if (quizState.answered && idx === quizState.answersLog[quizState.currentIndex]) {
                    cls = 'border-blue-500 bg-blue-50 dark:bg-blue-950/40 text-blue-900 dark:text-blue-200 font-medium';
                  }
                  return (
                    <button
                      key={idx}
                      disabled={quizState.answered}
                      onClick={() => handleAnswerClick(idx)}
                      className={`w-full text-left px-4 py-3 rounded-lg border text-xs sm:text-sm transition-colors flex items-center gap-3 ${cls}`}
                    >
                      <span className="w-6 h-6 rounded-md border border-current/25 flex items-center justify-center text-xs font-mono shrink-0">
                        {String.fromCharCode(65 + idx)}
                      </span>
                      <span>{opt}</span>
                    </button>
                  );
                })}
              </div>

              {quizState.answered && (
                <div className="space-y-3">
                  <div className="p-3.5 rounded-lg bg-notion-callout dark:bg-notion-darkCallout border border-notion-border dark:border-notion-darkBorder text-xs leading-relaxed">
                    Answer recorded. Submit the quiz to see the correct answer and explanation.
                  </div>
                  <div className="flex justify-end">
                    {quizState.submissionError ? (
                      <div className="flex flex-col items-end gap-2">
                        <div className="text-xs text-rose-600 dark:text-rose-400">
                          {quizState.submissionError}
                        </div>
                        <button
                          onClick={submitQuizResults}
                          disabled={quizState.submitting}
                          className="px-4 py-2 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-60"
                        >
                          {quizState.submitting ? 'Retrying...' : 'Retry Submission'}
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={handleNextQuestion}
                        disabled={quizState.submitting}
                        className="px-4 py-2 rounded-md bg-notion-text dark:bg-white text-white dark:text-notion-darkBg text-xs font-semibold disabled:opacity-60"
                      >
                        {quizState.submitting
                          ? 'Saving...'
                          : (quizState.currentIndex + 1 === quizState.questions.length
                            ? 'Finish & Save to MongoDB →'
                            : 'Next Question →')}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
