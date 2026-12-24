const mongoose = require('mongoose');

const quizAttemptSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  sessionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'QuizSession',
    unique: true,
    sparse: true
  },
  submissionId: {
    type: String,
    unique: true,
    sparse: true
  },
  topic: {
    type: String,
    required: true
  },
  subject: {
    type: String,
    default: 'General'
  },
  score: {
    type: Number,
    required: true
  },
  totalQuestions: {
    type: Number,
    required: true
  },
  percentage: {
    type: Number,
    required: true
  },
  weakSubtopics: [{
    type: String
  }],
  questions: {
    type: Array,
    default: []
  },
  createdAt: {
    type: Date,
    default: Date.now,
    index: true
  }
});

module.exports = mongoose.model('QuizAttempt', quizAttemptSchema);
