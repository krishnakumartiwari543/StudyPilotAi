require('dotenv').config({ override: true });

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is required.');
  process.exit(1);
}

const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');
const { authLimiter, apiLimiter } = require('./middleware/rateLimit');

// Route Handlers
const authRoutes = require('./routes/auth');
const planRoutes = require('./routes/plan');
const studyRoutes = require('./routes/study');
const tutorRoutes = require('./routes/tutor');
const progressRoutes = require('./routes/progress');
const settingsRoutes = require('./routes/settings');

const app = express();
app.set('trust proxy', 1);

const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/studypilot';
const allowedOrigins = new Set(
  (process.env.CORS_ALLOWED_ORIGINS || '')
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean)
);

// Middleware
app.use(cors({
  origin(origin, callback) {
    callback(null, !origin || allowedOrigins.has(origin));
  }
}));
app.use(express.json({ limit: '20mb' }));
app.use(express.urlencoded({ extended: true, limit: '20mb' }));

// Static frontend serving
app.use(express.static(path.join(__dirname, 'public')));

// API Routes
app.use('/api', apiLimiter);
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/plan', planRoutes);
app.use('/api/study', studyRoutes);
app.use('/api/tutor', tutorRoutes);
app.use('/api/progress', progressRoutes);
app.use('/api/settings', settingsRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    app: 'Study Pilot AI',
    timestamp: new Date().toISOString()
  });
});

// SPA Fallback: serve index.html for unknown frontend routes
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Connect to MongoDB and start server
mongoose.connect(MONGO_URI)
  .then(async () => {
    console.log('Connected to MongoDB.');
    app.listen(PORT, () => {
      console.log(`Study Pilot AI server running at http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    const message = typeof err?.message === 'string'
      ? err.message
        .replace(/mongodb(?:\+srv)?:\/\/[^\s"'<>]+/gi, '[hidden]')
        .replace(/(password(?:\s+is)?\s*[=:]\s*)[^\s,;]+/gi, '$1[hidden]')
      : '';
    console.error('Failed to connect to MongoDB.', {
      name: err?.name || '',
      code: err?.code || '',
      message
    });
    process.exit(1);
  });
