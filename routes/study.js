const express = require('express');
const router = express.Router();
const multer = require('multer');
const pdfParse = require('pdf-parse');
const Task = require('../models/Task');
const QuizAttempt = require('../models/QuizAttempt');
const QuizSession = require('../models/QuizSession');
const TopicMasteryResult = require('../models/TopicMasteryResult');
const authMiddleware = require('../middleware/auth');
const { generateGeminiContent } = require('../services/geminiService');
const { getRevisionSchedule, calculatePriorityWeight } = require('../services/adaptiveEngine');
const mlEngine = require('../services/mlModel');
const { predictTopicMastery } = require('../services/topicMasteryService');
const { aiLimiter } = require('../middleware/rateLimit');
const {
  isNonEmptyString,
  isOptionalString,
  isValidObjectId
} = require('../utils/validation');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter(req, file, callback) {
    const allowedMimeTypes = new Set([
      'application/pdf',
      'text/plain',
      'text/markdown',
      'image/jpeg',
      'image/png',
      'image/webp'
    ]);
    const allowedExtension = /\.(pdf|txt|md|png|jpe?g|webp)$/i.test(file.originalname);
    if (!allowedMimeTypes.has(file.mimetype) || !allowedExtension) {
      return callback(new Error('Unsupported study file type.'));
    }
    callback(null, true);
  }
});

function topicKey(topic) {
  return topic.trim().toLowerCase();
}

async function saveTopicMasteryHistory({
  attempt,
  session,
  answersLog,
  userId
}) {
  const createdAt = new Date();
  const normalizedTopic = topicKey(session.topic);
  const operations = session.questions.map((question, questionIndex) => ({
    updateOne: {
      filter: {
        attemptId: attempt._id,
        questionIndex
      },
      update: {
        $setOnInsert: {
          userId,
          attemptId: attempt._id,
          sessionId: session._id,
          topic: session.topic,
          topicKey: normalizedTopic,
          subject: session.subject,
          questionIndex,
          correct: answersLog[questionIndex] === question.correctIndex,
          answerIndex: answersLog[questionIndex],
          correctIndex: question.correctIndex,
          subtopic: question.subtopic || '',
          createdAt
        }
      },
      upsert: true
    }
  }));

  await TopicMasteryResult.bulkWrite(operations, { ordered: false });
  const history = await TopicMasteryResult.find({
    userId,
    topicKey: normalizedTopic
  })
    .sort({ createdAt: 1, questionIndex: 1 })
    .select('correct')
    .lean();

  const prediction = await predictTopicMastery(history.map(result => result.correct));
  if (prediction?.status === 'ok') {
    attempt.topicMastery = prediction.masteryScore;
    attempt.topicMasteryStatus = 'ok';
    attempt.topicMasteryModelVersion = prediction.modelVersion;
  } else if (prediction?.status === 'not_enough_data') {
    attempt.topicMastery = null;
    attempt.topicMasteryStatus = 'not_enough_data';
    attempt.topicMasteryModelVersion = prediction.modelVersion;
  } else {
    attempt.topicMastery = null;
    attempt.topicMasteryStatus = 'unavailable';
    attempt.topicMasteryModelVersion = null;
  }
  await attempt.save();
}

function handleUpload(req, res, next) {
  upload.single('file')(req, res, (err) => {
    if (err) {
      return res.status(400).json({ error: err.message || 'Invalid study upload.' });
    }
    next();
  });
}

router.use(authMiddleware);

// POST /api/study/explain
router.post('/explain', aiLimiter, handleUpload, async (req, res) => {
  try {
    const body = req.body || {};
    if (!isOptionalString(body.topic, 500)) {
      return res.status(400).json({ error: 'Topic must be a string.' });
    }
    const topic = (body.topic || '').trim();
    let fileText = '';
    let fileBase64 = null;
    let fileMime = null;
    let fileName = null;

    if (req.file) {
      fileName = req.file.originalname;
      fileMime = req.file.mimetype;
      if (fileMime === 'application/pdf') {
        const parsed = await pdfParse(req.file.buffer);
        fileText = (parsed.text || '').trim();
      } else if (fileMime.startsWith('text/') || fileName.match(/\.(txt|md)$/i)) {
        fileText = req.file.buffer.toString('utf-8');
      } else if (fileMime.startsWith('image/')) {
        fileBase64 = req.file.buffer.toString('base64');
      }
    }

    if (!topic && !fileText && !fileBase64) {
      return res.status(400).json({ error: 'Please enter a topic or upload a photo/document.' });
    }

    const title = topic || (fileName ? `Study Material from ${fileName}` : 'Study Topic');

    let prompt = `You are Study Pilot AI, an expert teacher. Create clear, beautifully structured Notion-style study notes for: "${title}".
Strictly organize using these headings:
## Definition
## Core Concepts
## Step-by-Step Breakdown
## Real-World Examples
## Key Takeaways

Ensure clear bullet points and bold key technical terms.`;

    const contents = [{ role: 'user', parts: [] }];

    if (fileBase64) {
      prompt += `\n\nCarefully read this uploaded document/photo, extract all handwritten or printed concepts, formulas, and diagrams, and explain them thoroughly.`;
      contents[0].parts.push({ text: prompt });
      contents[0].parts.push({
        inlineData: {
          mimeType: fileMime,
          data: fileBase64
        }
      });
    } else {
      if (fileText) {
        prompt += `\n\nReference Material from uploaded file (${fileName}):\n${fileText.slice(0, 10000)}`;
      }
      contents[0].parts.push({ text: prompt });
    }

    const notesContent = await generateGeminiContent({ contents });

    return res.json({
      ok: true,
      topicTitle: title,
      sourceName: fileName,
      content: notesContent
    });
  } catch (err) {
    console.error('Study explain error:', err);
    return res.status(500).json({ error: err.message || 'Failed to generate study explanation.' });
  }
});

// POST /api/study/quiz
router.post('/quiz', aiLimiter, async (req, res) => {
  try {
    const { topic, notesContext, taskId } = req.body || {};
    if (!isNonEmptyString(topic, 500)) {
      return res.status(400).json({ error: 'Topic is required to generate a quiz.' });
    }
    if (!isOptionalString(notesContext, 10000)) {
      return res.status(400).json({ error: 'Notes context must be a string.' });
    }
    if (taskId !== undefined && taskId !== null && !isValidObjectId(taskId)) {
      return res.status(400).json({ error: 'Invalid task ID.' });
    }

    const prompt = `You are Study Pilot AI exam generator. Generate exactly 5 high-quality, concept-testing multiple choice questions on the topic: "${topic}".
${notesContext ? `Base the questions primarily on these study notes:\n${notesContext.slice(0, 4000)}` : ''}

Respond in strict JSON with the following structure:
[
  {
    "question": "Question statement here?",
    "options": ["Option A", "Option B", "Option C", "Option D"],
    "correctIndex": 0,
    "explanation": "Detailed explanation why the correct answer is correct.",
    "subtopic": "Specific subconcept tested"
  }
]`;

    const response = await generateGeminiContent({
      prompt,
      responseMimeType: 'application/json'
    });

    let questions = [];
    try {
      questions = JSON.parse(response);
    } catch {
      return res.status(500).json({ error: 'Failed to parse generated quiz questions.' });
    }

    const matchedTask = taskId
      ? await Task.findOne({ _id: taskId, userId: req.user._id })
      : null;

    const session = await QuizSession.create({
      userId: req.user._id,
      topic,
      subject: matchedTask?.subject || 'General',
      taskId: matchedTask?._id || null,
      questions: questions.slice(0, 5),
      expiresAt: new Date(Date.now() + 30 * 60 * 1000)
    });

    const safeQuestions = session.questions.map(q => ({
      question: q.question,
      options: q.options,
      subtopic: q.subtopic
    }));

    return res.json({
      ok: true,
      topic,
      sessionId: session._id,
      questions: safeQuestions
    });
  } catch (err) {
    console.error('Study quiz error:', err);
    return res.status(500).json({ error: err.message || 'Failed to generate quiz.' });
  }
});

// POST /api/study/quiz/submit
router.post('/quiz/submit', async (req, res) => {
  try {
    const { sessionId, answersLog, taskId, submissionId } = req.body || {};
    if (!sessionId || !submissionId || !Array.isArray(answersLog)) {
      return res.status(400).json({ error: 'Missing required quiz submission fields.' });
    }
    if (!isValidObjectId(sessionId) || !isNonEmptyString(submissionId, 100)) {
      return res.status(400).json({ error: 'Invalid quiz submission fields.' });
    }
    if (taskId !== undefined && taskId !== null && !isValidObjectId(taskId)) {
      return res.status(400).json({ error: 'Invalid task ID.' });
    }

    const existingAttempt = await QuizAttempt.findOne({
      userId: req.user._id,
      submissionId
    });
    if (existingAttempt) {
      await QuizSession.updateOne(
        {
          _id: existingAttempt.sessionId,
          userId: req.user._id,
          submittedAt: { $exists: false }
        },
        { $set: { submittedAt: new Date() } }
      );
      const answerReview = existingAttempt.questions.map(q => ({
        correctIndex: q.correctIndex,
        explanation: q.explanation
      }));
      return res.json({
        ok: true,
        attempt: existingAttempt,
        score: existingAttempt.score,
        percentage: existingAttempt.percentage,
        answerReview,
        weakSubtopics: existingAttempt.weakSubtopics
      });
    }

    const session = await QuizSession.findOne({
      _id: sessionId,
      userId: req.user._id
    });
    if (!session) {
      return res.status(404).json({ error: 'Quiz session not found.' });
    }
    if (session.submittedAt) {
      return res.status(409).json({ error: 'This quiz has already been submitted.' });
    }
    if (answersLog.length !== session.questions.length) {
      return res.status(400).json({ error: 'Answer count does not match the quiz.' });
    }
    if (answersLog.some(answer => !Number.isInteger(answer) || answer < 0 || answer > 3)) {
      return res.status(400).json({ error: 'Answers must be option indices from 0 to 3.' });
    }

    const score = session.questions.reduce(
      (total, question, index) => total + (answersLog[index] === question.correctIndex ? 1 : 0),
      0
    );
    const percentage = Math.round((score / session.questions.length) * 100);

    // Identify weak subtopics from missed questions
    const weakSubtopics = [];
    session.questions.forEach((q, idx) => {
      if (answersLog[idx] !== q.correctIndex) {
        if (q.subtopic && !weakSubtopics.includes(q.subtopic)) {
          weakSubtopics.push(q.subtopic);
        }
      }
    });

    let attempt;
    try {
      attempt = await QuizAttempt.create({
        userId: req.user._id,
        sessionId: session._id,
        submissionId,
        topic: session.topic,
        subject: session.subject,
        score,
        totalQuestions: session.questions.length,
        percentage,
        weakSubtopics,
        questions: session.questions,
        answersLog
      });
    } catch (err) {
      if (err?.code === 11000) {
        attempt = await QuizAttempt.findOne({ userId: req.user._id, submissionId }) ||
          await QuizAttempt.findOne({ userId: req.user._id, sessionId: session._id });
        if (attempt) {
          await QuizSession.updateOne(
            {
              _id: session._id,
              userId: req.user._id,
              submittedAt: { $exists: false }
            },
            { $set: { submittedAt: new Date() } }
          );
          const answerReview = attempt.questions.map(q => ({
            correctIndex: q.correctIndex,
            explanation: q.explanation
          }));
          return res.json({
            ok: true,
            attempt,
            score: attempt.score,
            percentage: attempt.percentage,
            answerReview,
            weakSubtopics: attempt.weakSubtopics
          });
        }
      }
      throw err;
    }

    session.submittedAt = new Date();
    await session.save();

    await saveTopicMasteryHistory({
      attempt,
      session,
      answersLog,
      userId: req.user._id
    });

    // Match or create Task to update masteryScore
    let matchedTask = null;
    if (taskId) {
      matchedTask = await Task.findOne({ _id: taskId, userId: req.user._id });
    }
    if (!matchedTask) {
      matchedTask = await Task.findOne({
        userId: req.user._id,
        topic: { $regex: new RegExp(session.topic.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }
      });
    }

    let revisionTask = null;
    if (matchedTask) {
      // Dynamic ML Retraining with new observation
      mlEngine.addObservation({
        difficulty: matchedTask.difficulty,
        durationMins: matchedTask.durationMins,
        missedCount: matchedTask.missedCount,
        pastQuizScore: matchedTask.masteryScore,
        actualQuizScore: percentage
      });

      // Update mastery score with moving average
      const oldMastery = matchedTask.masteryScore || 40;
      matchedTask.masteryScore = Math.round(0.4 * oldMastery + 0.6 * percentage);
      if (percentage >= 75) matchedTask.status = 'completed';

      const { priorityWeight, predictedRisk, optimalDuration } = calculatePriorityWeight({
        difficulty: matchedTask.difficulty,
        targetDate: matchedTask.scheduledDate,
        masteryScore: matchedTask.masteryScore,
        missedCount: matchedTask.missedCount
      });
      matchedTask.priorityWeight = priorityWeight;
      matchedTask.predictedRisk = predictedRisk;
      matchedTask.optimalDuration = optimalDuration;
      await matchedTask.save();
    }

    // If score < 60%, auto-schedule revision session on Calendar for tomorrow
    if (percentage < 60) {
      const { revisionDate, revisionTime } = getRevisionSchedule();
      const subjectName = matchedTask ? matchedTask.subject : session.subject;
      const revisionTopic = session.topic.startsWith('Revision: ')
        ? session.topic
        : `Revision: ${session.topic}`;

      revisionTask = await Task.findOne({
        userId: req.user._id,
        topic: revisionTopic,
        status: 'pending'
      });
      if (!revisionTask) {
        revisionTask = await Task.create({
          userId: req.user._id,
          subject: subjectName,
          topic: revisionTopic,
          description: `Auto-scheduled spaced repetition revision (scored ${percentage}% on previous quiz). Focus on: ${weakSubtopics.join(', ') || topic}.`,
          scheduledDate: revisionDate,
          scheduledTime: revisionTime,
          durationMins: 45,
          difficulty: 4,
          priorityWeight: 85,
          masteryScore: percentage,
          status: 'pending',
          missedCount: 0,
          cluster: 'High Risk'
        });
      }
    }

    return res.json({
      ok: true,
      attempt,
      score,
      percentage,
      answerReview: session.questions.map(q => ({
        correctIndex: q.correctIndex,
        explanation: q.explanation
      })),
      weakSubtopics,
      updatedTask: matchedTask,
      revisionScheduled: revisionTask
    });
  } catch (err) {
    console.error('Submit quiz error:', err);
    return res.status(500).json({ error: 'Failed to save quiz attempt.' });
  }
});

module.exports = router;
