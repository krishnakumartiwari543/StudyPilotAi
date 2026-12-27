const { after, before, beforeEach, test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const express = require('express');
const mongoose = require('mongoose');

const quizQuestions = [
  {
    question: 'Which option is correct?',
    options: ['A', 'B', 'C', 'D'],
    correctIndex: 0,
    explanation: 'A is correct.',
    subtopic: 'Pointers'
  },
  {
    question: 'Which option is second?',
    options: ['A', 'B', 'C', 'D'],
    correctIndex: 1,
    explanation: 'B is correct.',
    subtopic: 'Pointers'
  },
  {
    question: 'Which option is third?',
    options: ['A', 'B', 'C', 'D'],
    correctIndex: 1,
    explanation: 'B is correct.',
    subtopic: 'Memory'
  },
  {
    question: 'Which option is fourth?',
    options: ['A', 'B', 'C', 'D'],
    correctIndex: 3,
    explanation: 'D is correct.',
    subtopic: 'Memory'
  },
  {
    question: 'Which option is final?',
    options: ['A', 'B', 'C', 'D'],
    correctIndex: 2,
    explanation: 'C is correct.',
    subtopic: 'Traversal'
  }
];

let appServer;
let fastApiServer;
let baseUrl;
let predictionHistory = null;

function closeServer(server) {
  if (!server) return Promise.resolve();
  return new Promise((resolve, reject) => {
    server.close(err => (err ? reject(err) : resolve()));
  });
}

async function apiRequest(path, { method = 'GET', token, body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const data = await response.json();
  return { status: response.status, data };
}

async function registerUser(email = 'test-user@example.com') {
  const result = await apiRequest('/api/auth/register', {
    method: 'POST',
    body: {
      email,
      password: 'password',
      name: 'Test Student'
    }
  });
  assert.equal(result.status, 201, JSON.stringify(result.data));
  assert.equal(result.data.ok, true);
  return {
    token: result.data.token,
    userId: result.data.user.id
  };
}

before(async () => {
  process.env.JWT_SECRET = 'test-secret';

  fastApiServer = http.createServer((req, res) => {
    if (req.method !== 'POST' || req.url !== '/predict') {
      res.writeHead(404).end();
      return;
    }

    let rawBody = '';
    req.on('data', chunk => {
      rawBody += chunk;
    });
    req.on('end', () => {
      const requestBody = JSON.parse(rawBody);
      predictionHistory = requestBody.history;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        status: 'ok',
        mastery_probability: 0.75,
        mastery_score: 75,
        model_version: 'test-model'
      }));
    });
  });
  await new Promise((resolve, reject) => {
    fastApiServer.once('error', reject);
    fastApiServer.listen(0, '127.0.0.1', resolve);
  });
  const fastApiAddress = fastApiServer.address();
  process.env.ML_SERVICE_URL = `http://127.0.0.1:${fastApiAddress.port}`;

  const geminiPath = require.resolve('../services/geminiService');
  require.cache[geminiPath] = {
    id: geminiPath,
    filename: geminiPath,
    loaded: true,
    exports: {
      setCustomApiKey() {},
      getActiveApiKey() {
        return 'test-key';
      },
      async generateGeminiContent() {
        return JSON.stringify(quizQuestions);
      }
    }
  };

  const testMongoUri = 'mongodb://127.0.0.1:27017/studypilot_test';
  await mongoose.connect(testMongoUri);

  const authRoutes = require('../routes/auth');
  const studyRoutes = require('../routes/study');
  const progressRoutes = require('../routes/progress');

  const app = express();
  app.use(express.json({ limit: '20mb' }));
  app.use('/api/auth', authRoutes);
  app.use('/api/study', studyRoutes);
  app.use('/api/progress', progressRoutes);

  appServer = app.listen(0, '127.0.0.1');
  await new Promise(resolve => appServer.once('listening', resolve));
  const appAddress = appServer.address();
  baseUrl = `http://127.0.0.1:${appAddress.port}`;
}, { timeout: 30_000 });

beforeEach(async () => {
  await mongoose.connection.db.dropDatabase();
  predictionHistory = null;
});

after(async () => {
  await closeServer(appServer);
  await closeServer(fastApiServer);
  await mongoose.disconnect();
}, { timeout: 30_000 });

test('auth register, login, and authenticated user lookup', { timeout: 30_000 }, async () => {
  const registered = await apiRequest('/api/auth/register', {
    method: 'POST',
    body: {
      email: '  Auth.Student@Example.COM  ',
      password: 'password',
      name: 'Auth Student'
    }
  });
  assert.equal(registered.status, 201);
  assert.equal(registered.data.user.email, 'auth.student@example.com');

  const login = await apiRequest('/api/auth/login', {
    method: 'POST',
    body: {
      email: 'AUTH.STUDENT@EXAMPLE.COM',
      password: 'password'
    }
  });
  assert.equal(login.status, 200);
  assert.equal(login.data.ok, true);

  const me = await apiRequest('/api/auth/me', {
    token: login.data.token
  });
  assert.equal(me.status, 200);
  assert.equal(me.data.user.email, 'auth.student@example.com');

  const missingToken = await apiRequest('/api/auth/me');
  assert.equal(missingToken.status, 401);

  const invalidLogin = await apiRequest('/api/auth/login', {
    method: 'POST',
    body: {
      email: 'auth.student@example.com',
      password: 'wrong-password'
    }
  });
  assert.equal(invalidLogin.status, 401);

  const duplicate = await apiRequest('/api/auth/register', {
    method: 'POST',
    body: {
      email: 'AUTH.STUDENT@example.com',
      password: 'password',
      name: 'Duplicate Student'
    }
  });
  assert.equal(duplicate.status, 400);
  assert.equal(duplicate.data.error, 'Email is already registered.');

  const invalidEmail = await apiRequest('/api/auth/register', {
    method: 'POST',
    body: {
      email: 'not-an-email',
      password: 'password',
      name: 'Invalid Student'
    }
  });
  assert.equal(invalidEmail.status, 400);
  assert.equal(invalidEmail.data.error, 'A valid email and password are required.');
});

test('quiz input validation rejects malformed requests and answers', { timeout: 30_000 }, async () => {
  const { token } = await registerUser('validation-user@example.com');

  const missingTopic = await apiRequest('/api/study/quiz', {
    method: 'POST',
    token,
    body: {}
  });
  assert.equal(missingTopic.status, 400);

  const invalidNotes = await apiRequest('/api/study/quiz', {
    method: 'POST',
    token,
    body: {
      topic: 'Linked List',
      notesContext: { invalid: true }
    }
  });
  assert.equal(invalidNotes.status, 400);

  const quiz = await apiRequest('/api/study/quiz', {
    method: 'POST',
    token,
    body: {
      topic: 'Linked List',
      taskId: 'not-an-object-id'
    }
  });
  assert.equal(quiz.status, 400);

  const validQuiz = await apiRequest('/api/study/quiz', {
    method: 'POST',
    token,
    body: { topic: 'Linked List' }
  });
  assert.equal(validQuiz.status, 200);

  const wrongCount = await apiRequest('/api/study/quiz/submit', {
    method: 'POST',
    token,
    body: {
      sessionId: validQuiz.data.sessionId,
      answersLog: [0],
      submissionId: 'validation-wrong-count'
    }
  });
  assert.equal(wrongCount.status, 400);

  const invalidIndex = await apiRequest('/api/study/quiz/submit', {
    method: 'POST',
    token,
    body: {
      sessionId: validQuiz.data.sessionId,
      answersLog: [0, 1, 4, 3, 2],
      submissionId: 'validation-invalid-index'
    }
  });
  assert.equal(invalidIndex.status, 400);
});

test('quiz generation accepts a real taskId and treats missing or null taskId as no task', { timeout: 30_000 }, async () => {
  const { token, userId } = await registerUser('task-quiz-user@example.com');
  const Task = require('../models/Task');
  const task = await Task.create({
    userId,
    subject: 'Data Structures',
    topic: 'Linked List',
    scheduledDate: '2026-12-26'
  });

  const withTask = await apiRequest('/api/study/quiz', {
    method: 'POST',
    token,
    body: {
      topic: task.topic,
      taskId: task._id.toString()
    }
  });
  assert.equal(withTask.status, 200);
  const withTaskSubmission = await apiRequest('/api/study/quiz/submit', {
    method: 'POST',
    token,
    body: {
      sessionId: withTask.data.sessionId,
      answersLog: [0, 1, 2, 3, 0],
      taskId: task._id.toString(),
      submissionId: 'with-task-submission'
    }
  });
  assert.equal(withTaskSubmission.status, 200);

  const withoutTask = await apiRequest('/api/study/quiz', {
    method: 'POST',
    token,
    body: {
      topic: 'Binary Search'
    }
  });
  assert.equal(withoutTask.status, 200);
  const QuizSession = require('../models/QuizSession');
  const sessionWithTask = await QuizSession.findById(withTask.data.sessionId).lean();
  assert.equal(sessionWithTask.taskId.toString(), task._id.toString());
  const sessionWithoutTask = await QuizSession.findById(withoutTask.data.sessionId).lean();
  assert.equal(sessionWithoutTask.taskId, null);

  const nullTask = await apiRequest('/api/study/quiz', {
    method: 'POST',
    token,
    body: {
      topic: 'Stacks',
      taskId: null
    }
  });
  assert.equal(nullTask.status, 200);
});

test('quiz submission accepts null or missing taskId and rejects invalid taskId strings', { timeout: 30_000 }, async () => {
  const { token } = await registerUser('submission-task-user@example.com');

  const noTaskQuiz = await apiRequest('/api/study/quiz', {
    method: 'POST',
    token,
    body: {
      topic: 'Binary Search',
      taskId: null
    }
  });
  assert.equal(noTaskQuiz.status, 200);

  const noTaskSubmission = await apiRequest('/api/study/quiz/submit', {
    method: 'POST',
    token,
    body: {
      sessionId: noTaskQuiz.data.sessionId,
      answersLog: [0, 1, 2, 3, 0],
      taskId: null,
      submissionId: 'no-task-submission'
    }
  });
  assert.equal(noTaskSubmission.status, 200);
  const QuizSession = require('../models/QuizSession');
  const noTaskSession = await QuizSession.findById(noTaskQuiz.data.sessionId).lean();
  assert.equal(noTaskSession.taskId, null);

  const missingTaskQuiz = await apiRequest('/api/study/quiz', {
    method: 'POST',
    token,
    body: { topic: 'Stacks' }
  });
  assert.equal(missingTaskQuiz.status, 200);

  const missingTaskSubmission = await apiRequest('/api/study/quiz/submit', {
    method: 'POST',
    token,
    body: {
      sessionId: missingTaskQuiz.data.sessionId,
      answersLog: [0, 1, 2, 3, 0],
      submissionId: 'missing-task-submission'
    }
  });
  assert.equal(missingTaskSubmission.status, 200);

  const invalidTaskSubmission = await apiRequest('/api/study/quiz/submit', {
    method: 'POST',
    token,
    body: {
      sessionId: missingTaskQuiz.data.sessionId,
      answersLog: [0, 1, 2, 3, 0],
      taskId: 'not-an-object-id',
      submissionId: 'invalid-task-submission'
    }
  });
  assert.equal(invalidTaskSubmission.status, 400);
  assert.equal(invalidTaskSubmission.data.error, 'Invalid task ID.');
});

test('quiz submission scores answers server-side and saves topic mastery', { timeout: 30_000 }, async () => {
  const { token } = await registerUser('scoring-user@example.com');

  const quiz = await apiRequest('/api/study/quiz', {
    method: 'POST',
    token,
    body: { topic: 'Linked List' }
  });
  assert.equal(quiz.status, 200);

  const submission = await apiRequest('/api/study/quiz/submit', {
    method: 'POST',
    token,
    body: {
      sessionId: quiz.data.sessionId,
      answersLog: [0, 1, 2, 3, 0],
      submissionId: 'scoring-submission'
    }
  });
  assert.equal(submission.status, 200);
  assert.equal(submission.data.score, 3);
  assert.equal(submission.data.percentage, 60);
  assert.deepEqual(submission.data.weakSubtopics, ['Memory', 'Traversal']);

  const QuizAttempt = require('../models/QuizAttempt');
  const TopicMasteryResult = require('../models/TopicMasteryResult');
  const attempt = await QuizAttempt.findOne({ submissionId: 'scoring-submission' }).lean();
  assert.equal(attempt.topicMasteryStatus, 'ok');
  assert.equal(attempt.topicMastery, 75);
  assert.equal(attempt.topicMasteryModelVersion, 'test-model');
  assert.deepEqual(predictionHistory, [true, true, false, true, false]);
  assert.equal(await TopicMasteryResult.countDocuments({ attemptId: attempt._id }), 5);
});

test('revision task avoids repeated prefixes and pending duplicates', { timeout: 30_000 }, async () => {
  const { token } = await registerUser('revision-task-user@example.com');
  const Task = require('../models/Task');

  const firstQuiz = await apiRequest('/api/study/quiz', {
    method: 'POST',
    token,
    body: { topic: 'Revision: Sets' }
  });
  assert.equal(firstQuiz.status, 200);

  const firstSubmission = await apiRequest('/api/study/quiz/submit', {
    method: 'POST',
    token,
    body: {
      sessionId: firstQuiz.data.sessionId,
      answersLog: [0, 0, 0, 0, 0],
      submissionId: 'revision-first-submission'
    }
  });
  assert.equal(firstSubmission.status, 200);
  assert.equal(firstSubmission.data.percentage, 20);

  const firstRevision = await Task.findOne({
    topic: 'Revision: Sets',
    status: 'pending'
  }).lean();
  assert.ok(firstRevision);
  assert.equal(await Task.countDocuments({ topic: 'Revision: Sets', status: 'pending' }), 1);

  const secondQuiz = await apiRequest('/api/study/quiz', {
    method: 'POST',
    token,
    body: { topic: 'Revision: Sets' }
  });
  assert.equal(secondQuiz.status, 200);

  const secondSubmission = await apiRequest('/api/study/quiz/submit', {
    method: 'POST',
    token,
    body: {
      sessionId: secondQuiz.data.sessionId,
      answersLog: [0, 0, 0, 0, 0],
      submissionId: 'revision-second-submission'
    }
  });
  assert.equal(secondSubmission.status, 200);
  assert.equal(secondSubmission.data.percentage, 20);
  assert.equal(await Task.countDocuments({ topic: 'Revision: Sets', status: 'pending' }), 1);
  assert.equal(await Task.countDocuments({ topic: 'Revision: Revision: Sets' }), 0);
});

test('progress report merges topic keys and reports topic mastery', { timeout: 30_000 }, async () => {
  const { token, userId } = await registerUser('progress-user@example.com');
  const Task = require('../models/Task');
  const QuizAttempt = require('../models/QuizAttempt');

  await Task.create([
    {
      userId,
      subject: 'dsa',
      topic: 'Linked List',
      scheduledDate: '2026-12-26',
      masteryScore: 30,
      status: 'pending'
    },
    {
      userId,
      subject: 'theory of compution',
      topic: 'regular expresion',
      scheduledDate: '2026-12-26',
      masteryScore: 40,
      status: 'pending'
    }
  ]);

  await QuizAttempt.create([
    {
      userId,
      topic: ' linked list ',
      subject: 'General',
      score: 8,
      totalQuestions: 10,
      percentage: 80,
      topicMasteryStatus: 'ok',
      topicMastery: 82,
      topicMasteryModelVersion: 'test-model'
    },
    {
      userId,
      topic: 'theory of compution',
      subject: 'theory of compution',
      score: 5,
      totalQuestions: 10,
      percentage: 50,
      topicMasteryStatus: 'not_enough_data',
      topicMastery: null
    }
  ]);

  const report = await apiRequest('/api/progress/report', { token });
  assert.equal(report.status, 200);
  assert.equal(report.data.avgQuizScore, 65);

  const linkedList = report.data.topicMastery.find(item => item.topic === 'Linked List');
  assert.equal(linkedList.subject, 'dsa');
  assert.equal(linkedList.status, 'ok');
  assert.equal(linkedList.masteryScore, 82);
  assert.equal(linkedList.modelVersion, 'test-model');

  const regularExpression = report.data.topicMastery.find(
    item => item.topic === 'regular expresion'
  );
  assert.equal(regularExpression.subject, 'theory of compution');
  assert.equal(regularExpression.status, 'not_enough_data');

  const subjectTopic = report.data.topicMastery.find(
    item => item.topic === 'theory of compution'
  );
  assert.equal(subjectTopic.status, 'not_enough_data');
  assert.equal(
    report.data.topicMastery.filter(item => item.topic === 'Linked List').length,
    1
  );
});
