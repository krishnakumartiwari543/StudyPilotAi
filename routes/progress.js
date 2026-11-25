const express = require('express');
const router = express.Router();
const Task = require('../models/Task');
const QuizAttempt = require('../models/QuizAttempt');
const authMiddleware = require('../middleware/auth');
const mlEngine = require('../services/mlModel');
const { generateGeminiContent } = require('../services/geminiService');

router.use(authMiddleware);

// GET /api/progress/report
router.get('/report', async (req, res) => {
  try {
    const [tasks, quizAttempts] = await Promise.all([
      Task.find({ userId: req.user._id }).sort({ scheduledDate: 1 }),
      QuizAttempt.find({ userId: req.user._id }).sort({ createdAt: 1 })
    ]);

    // 1. Overall Completion %
    const totalTasks = tasks.length;
    const completedTasks = tasks.filter(t => t.status === 'completed' || t.masteryScore >= 75).length;
    const completionPercentage = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    // 2. Average Quiz Score
    const totalQuizAttempts = quizAttempts.length;
    const avgQuizScore = totalQuizAttempts > 0
      ? Math.round(quizAttempts.reduce((acc, q) => acc + q.percentage, 0) / totalQuizAttempts)
      : (totalTasks > 0 ? Math.round(tasks.reduce((acc, t) => acc + (t.masteryScore || 0), 0) / totalTasks) : 0);

    // 3. Per-Subject Progress Bars
    const subjectMap = {};
    tasks.forEach(t => {
      const s = t.subject || 'General';
      if (!subjectMap[s]) subjectMap[s] = { total: 0, completed: 0, totalMastery: 0, topics: [] };
      subjectMap[s].total++;
      if (t.status === 'completed' || t.masteryScore >= 75) subjectMap[s].completed++;
      subjectMap[s].totalMastery += (t.masteryScore || 0);
      subjectMap[s].topics.push(t);
    });

    const subjectProgress = Object.keys(subjectMap).map(subj => {
      const data = subjectMap[subj];
      return {
        subject: subj,
        totalTopics: data.total,
        completedTopics: data.completed,
        masteryPercentage: Math.round(data.totalMastery / data.total),
        completionPercentage: Math.round((data.completed / data.total) * 100)
      };
    });

    // 4. ML Clustering & Weak Topics List
    const plainTasks = tasks.map(t => t.toObject());
    const clusteredTasks = mlEngine.clusterTopics(plainTasks);

    const weakTopics = clusteredTasks
      .filter(t => (t.masteryScore < 65 || t.cluster === 'High Risk' || t.predictedRisk > 60))
      .sort((a, b) => a.masteryScore - b.masteryScore);

    // 5. Quiz Score Trend for Chart.js
    const trendData = quizAttempts.slice(-10).map(q => ({
      date: q.createdAt.toISOString().slice(0, 10),
      topic: q.topic,
      score: q.percentage
    }));

    // 6. Proactive Check-in Prompt Target
    const weakest = weakTopics[0] || (tasks.length ? tasks[0] : null);

    // 7. AI-Generated Personalized Recommendations
    let aiRecommendations = '';
    if (weakTopics.length > 0) {
      try {
        const topWeakNames = weakTopics.slice(0, 3).map(w => `${w.topic} (${w.subject}, mastery ${w.masteryScore}%, ML Risk: ${w.predictedRisk}%)`).join('; ');
        const prompt = `Based on a student's study performance:
Weak topics & ML risk: ${topWeakNames}
Overall completion: ${completionPercentage}%
Avg Quiz Score: ${avgQuizScore}%
Give 3 bullet points with tactical, high-impact study recommendations to ace exams. Keep it concise.`;

        aiRecommendations = await generateGeminiContent({ prompt });
      } catch (err) {
        aiRecommendations = `Focus immediate revision on: ${weakTopics.slice(0, 2).map(w => w.topic).join(' and ')}. Take conceptual quizzes in the Study tab to boost your score above 75%.`;
      }
    } else {
      aiRecommendations = 'Great performance! All topics are in good standing. Keep practicing flash quizzes and consistent daily sessions.';
    }

    return res.json({
      ok: true,
      completionPercentage,
      avgQuizScore,
      totalTasks,
      completedTasks,
      subjectProgress,
      weakTopics,
      trendData,
      checkinTopic: weakest ? { id: weakest._id, topic: weakest.topic, subject: weakest.subject, mastery: weakest.masteryScore } : null,
      recommendations: aiRecommendations
    });
  } catch (err) {
    console.error('Progress report error:', err);
    return res.status(500).json({ error: 'Failed to generate progress report.' });
  }
});

module.exports = router;
