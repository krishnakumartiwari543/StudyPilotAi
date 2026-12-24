const express = require('express');
const router = express.Router();
const multer = require('multer');
const pdfParse = require('pdf-parse');
const mongoose = require('mongoose');
const Task = require('../models/Task');
const authMiddleware = require('../middleware/auth');
const { generateGeminiContent } = require('../services/geminiService');
const { calculatePriorityWeight, getRescheduleDateAndSlot } = require('../services/adaptiveEngine');
const mlEngine = require('../services/mlModel');
const { aiLimiter } = require('../middleware/rateLimit');
const {
  isNonEmptyString,
  isOptionalString,
  isValidDate,
  isValidTime,
  isValidObjectId,
  isIntegerInRange
} = require('../utils/validation');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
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
      return callback(new Error('Unsupported syllabus file type.'));
    }
    callback(null, true);
  }
});

function handleUpload(req, res, next) {
  upload.single('file')(req, res, (err) => {
    if (err) {
      return res.status(400).json({ error: err.message || 'Invalid syllabus upload.' });
    }
    next();
  });
}

router.use(authMiddleware);

// Helpers
function formatISODate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// POST /api/plan/generate
router.post('/generate', aiLimiter, handleUpload, async (req, res) => {
  try {
    const body = req.body || {};
    if (!isOptionalString(body.syllabusText, 20000)) {
      return res.status(400).json({ error: 'Syllabus text must be a string.' });
    }
    const preferredTime = body.preferredTime || '18:00';
    if (!isValidTime(preferredTime)) {
      return res.status(400).json({ error: 'Preferred time must use HH:mm format.' });
    }
    let syllabusText = (body.syllabusText || '').trim();

    if (req.file) {
      if (req.file.mimetype === 'application/pdf') {
        const parsedPdf = await pdfParse(req.file.buffer);
        syllabusText = (parsedPdf.text || '').trim();
      } else if (req.file.mimetype.startsWith('text/') || req.file.originalname.match(/\.(txt|md)$/i)) {
        syllabusText = req.file.buffer.toString('utf-8');
      } else if (req.file.mimetype.startsWith('image/')) {
        // Image syllabus: multimodal Gemini call
        const imageBase64 = req.file.buffer.toString('base64');
        const contents = [
          {
            role: 'user',
            parts: [
              {
                text: 'Extract the full course syllabus, subjects, units, and list of all topics shown in this image. Output clean text.'
              },
              {
                inlineData: {
                  mimeType: req.file.mimetype,
                  data: imageBase64
                }
              }
            ]
          }
        ];
        syllabusText = await generateGeminiContent({ contents });
      }
    }

    if (!syllabusText) {
      return res.status(400).json({ error: 'Please paste syllabus text or upload a document/image.' });
    }

    const extractionPrompt = `You are Study Pilot AI curriculum planner. Extract modules/subjects and their specific topics from this syllabus text.
Assign realistic duration in minutes (30-90) and difficulty (1-5) for each topic.
Respond in strict JSON with schema:
[
  {
    "title": "Subject or Module Name",
    "topics": [
      {
        "name": "Topic Name",
        "description": "Brief 1-sentence topic summary",
        "duration": 45,
        "difficulty": 3
      }
    ]
  }
]

Syllabus content:
${syllabusText.slice(0, 15000)}`;

    let extractedModules = [];
    try {
      const geminiResult = await generateGeminiContent({
        prompt: extractionPrompt,
        responseMimeType: 'application/json'
      });
      extractedModules = JSON.parse(geminiResult);
    } catch (parseErr) {
      console.warn('Gemini extraction parsing failed, using rule-based parser:', parseErr.message);
      // Fallback parser
      const lines = syllabusText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
      let cur = { title: 'General Syllabus', topics: [] };
      extractedModules.push(cur);
      for (const line of lines) {
        if (/^(unit|module|chapter|\d+\.)/i.test(line) && !line.startsWith('-')) {
          cur = { title: line.replace(/^(unit|module|chapter)\s*\d*[:.\-]?\s*/i, '').trim() || line, topics: [] };
          extractedModules.push(cur);
        } else {
          const clean = line.replace(/^[-*•\d.)]+\s*/, '').trim();
          if (clean.length > 2) {
            cur.topics.push({ name: clean, description: 'Core syllabus topic', duration: 45, difficulty: 3 });
          }
        }
      }
    }

    if (!Array.isArray(extractedModules) || extractedModules.length === 0) {
      return res.status(422).json({ error: 'Unable to parse topics from syllabus.' });
    }

    // Schedule topics starting from today sequentially
    const createdTasks = [];
    const baseDate = new Date();
    const mongoSession = await mongoose.startSession();

    try {
      await mongoSession.withTransaction(async () => {
        createdTasks.length = 0;
        let dayOffset = 0;

        for (const mod of extractedModules) {
          const subject = mod.title || 'General';
          const topics = Array.isArray(mod.topics) ? mod.topics : [];

          for (const tp of topics) {
            const taskDate = new Date(baseDate);
            taskDate.setDate(taskDate.getDate() + dayOffset);
            const isoDate = formatISODate(taskDate);

            const diff = Math.min(5, Math.max(1, tp.difficulty || 3));
            const dur = Math.min(120, Math.max(30, tp.duration || 45));

            const { priorityWeight, predictedRisk, optimalDuration } = calculatePriorityWeight({
              difficulty: diff,
              targetDate: isoDate,
              masteryScore: 30,
              missedCount: 0
            });

            const task = await Task.create({
              userId: req.user._id,
              subject,
              topic: tp.name || 'Study Topic',
              description: tp.description || '',
              scheduledDate: isoDate,
              scheduledTime: preferredTime,
              durationMins: optimalDuration || dur,
              difficulty: diff,
              priorityWeight,
              masteryScore: 30,
              status: 'pending',
              missedCount: 0,
              predictedRisk,
              optimalDuration,
              cluster: 'Needs Practice'
            }, { session: mongoSession });

            createdTasks.push(task);
            dayOffset++;
          }
        }
      });
    } finally {
      await mongoSession.endSession();
    }

    return res.json({
      ok: true,
      message: `Successfully scheduled ${createdTasks.length} topics on your Study Plan and Calendar!`,
      tasks: createdTasks
    });
  } catch (err) {
    console.error('Plan generate error:', err);
    return res.status(500).json({ error: err.message || 'Failed to generate study plan.' });
  }
});

// GET /api/plan/tasks
router.get('/tasks', async (req, res) => {
  try {
    const tasks = await Task.find({ userId: req.user._id }).sort({ scheduledDate: 1, scheduledTime: 1 });
    
    // Enrich with ML clustering
    const plainTasks = tasks.map(t => t.toObject());
    const clustered = mlEngine.clusterTopics(plainTasks);

    return res.json({ ok: true, tasks: clustered });
  } catch (err) {
    console.error('Fetch tasks error:', err);
    return res.status(500).json({ error: 'Failed to retrieve tasks.' });
  }
});

// POST /api/plan/tasks (Manual Add)
router.post('/tasks', async (req, res) => {
  try {
    const { subject, topic, scheduledDate, scheduledTime, durationMins, difficulty } = req.body || {};
    if (!isNonEmptyString(subject, 100) || !isNonEmptyString(topic, 200) ||
      !isValidDate(scheduledDate)) {
      return res.status(400).json({ error: 'Subject, topic, and scheduledDate are required.' });
    }
    if (scheduledTime && !isValidTime(scheduledTime)) {
      return res.status(400).json({ error: 'Scheduled time must use HH:mm format.' });
    }
    if (durationMins !== undefined && !isIntegerInRange(durationMins, 15, 180)) {
      return res.status(400).json({ error: 'Duration must be an integer from 15 to 180 minutes.' });
    }
    if (difficulty !== undefined && !isIntegerInRange(difficulty, 1, 5)) {
      return res.status(400).json({ error: 'Difficulty must be an integer from 1 to 5.' });
    }

    const diff = Math.min(5, Math.max(1, parseInt(difficulty, 10) || 3));
    const dur = parseInt(durationMins, 10) || 45;

    const { priorityWeight, predictedRisk, optimalDuration } = calculatePriorityWeight({
      difficulty: diff,
      targetDate: scheduledDate,
      masteryScore: 30,
      missedCount: 0
    });

    const task = await Task.create({
      userId: req.user._id,
      subject: subject.trim(),
      topic: topic.trim(),
      scheduledDate,
      scheduledTime: scheduledTime || '18:00',
      durationMins: optimalDuration || dur,
      difficulty: diff,
      priorityWeight,
      masteryScore: 30,
      status: 'pending',
      missedCount: 0,
      predictedRisk,
      optimalDuration,
      cluster: 'Needs Practice'
    });

    return res.status(201).json({ ok: true, task });
  } catch (err) {
    console.error('Add task error:', err);
    return res.status(500).json({ error: 'Failed to add task.' });
  }
});

// PATCH /api/plan/tasks/:id (Update task)
router.patch('/tasks/:id', async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid task ID.' });
    }
    const updates = req.body || {};
    if (updates.status !== undefined && !['pending', 'completed', 'missed'].includes(updates.status)) {
      return res.status(400).json({ error: 'Invalid task status.' });
    }
    if (updates.scheduledDate !== undefined && !isValidDate(updates.scheduledDate)) {
      return res.status(400).json({ error: 'Invalid scheduled date.' });
    }
    if (updates.scheduledTime !== undefined && !isValidTime(updates.scheduledTime)) {
      return res.status(400).json({ error: 'Scheduled time must use HH:mm format.' });
    }
    if (updates.durationMins !== undefined && !isIntegerInRange(updates.durationMins, 15, 180)) {
      return res.status(400).json({ error: 'Duration must be an integer from 15 to 180 minutes.' });
    }
    if (updates.masteryScore !== undefined && !isIntegerInRange(updates.masteryScore, 0, 100)) {
      return res.status(400).json({ error: 'Mastery score must be an integer from 0 to 100.' });
    }

    const task = await Task.findOne({ _id: req.params.id, userId: req.user._id });
    if (!task) return res.status(404).json({ error: 'Task not found.' });

    if (updates.status) task.status = updates.status;
    if (updates.scheduledDate) task.scheduledDate = updates.scheduledDate;
    if (updates.scheduledTime) task.scheduledTime = updates.scheduledTime;
    if (updates.durationMins) task.durationMins = updates.durationMins;
    if (updates.masteryScore !== undefined) {
      task.masteryScore = updates.masteryScore;
      if (task.masteryScore >= 75) task.status = 'completed';
    }

    // Recalculate priority
    const { priorityWeight, predictedRisk, optimalDuration } = calculatePriorityWeight({
      difficulty: task.difficulty,
      targetDate: task.scheduledDate,
      masteryScore: task.masteryScore,
      missedCount: task.missedCount
    });
    task.priorityWeight = priorityWeight;
    task.predictedRisk = predictedRisk;
    task.optimalDuration = optimalDuration;

    await task.save();
    return res.json({ ok: true, task });
  } catch (err) {
    console.error('Update task error:', err);
    return res.status(500).json({ error: 'Failed to update task.' });
  }
});

// POST /api/plan/tasks/:id/missed (Adaptive reschedule)
router.post('/tasks/:id/missed', async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid task ID.' });
    }
    const task = await Task.findOne({ _id: req.params.id, userId: req.user._id });
    if (!task) return res.status(404).json({ error: 'Task not found.' });

    task.missedCount = (task.missedCount || 0) + 1;
    task.status = 'pending'; // keep pending on new slot

    const { nextDate, nextTime } = getRescheduleDateAndSlot(task.scheduledDate);
    task.scheduledDate = nextDate;
    task.scheduledTime = nextTime;
    task.reminderSent = false;

    // Recalculate priority weight with penalty and updated ML risk
    const { priorityWeight, predictedRisk, optimalDuration } = calculatePriorityWeight({
      difficulty: task.difficulty,
      targetDate: task.scheduledDate,
      masteryScore: task.masteryScore,
      missedCount: task.missedCount
    });
    task.priorityWeight = priorityWeight;
    task.predictedRisk = predictedRisk;
    task.optimalDuration = optimalDuration;

    await task.save();

    return res.json({
      ok: true,
      message: `Task rescheduled to ${task.scheduledDate} at ${task.scheduledTime} with elevated priority weight (${task.priorityWeight})!`,
      task
    });
  } catch (err) {
    console.error('Task missed error:', err);
    return res.status(500).json({ error: 'Failed to reschedule missed task.' });
  }
});

module.exports = router;
