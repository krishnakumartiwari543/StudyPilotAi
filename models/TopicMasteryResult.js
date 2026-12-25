const mongoose = require('mongoose');

const topicMasteryResultSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  attemptId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'QuizAttempt',
    required: true
  },
  sessionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'QuizSession',
    required: true
  },
  topic: {
    type: String,
    required: true
  },
  topicKey: {
    type: String,
    required: true,
    index: true
  },
  subject: {
    type: String,
    default: 'General'
  },
  questionIndex: {
    type: Number,
    required: true,
    min: 0
  },
  correct: {
    type: Boolean,
    required: true
  },
  answerIndex: {
    type: Number,
    required: true,
    min: 0,
    max: 3
  },
  correctIndex: {
    type: Number,
    required: true,
    min: 0,
    max: 3
  },
  subtopic: {
    type: String,
    default: ''
  },
  createdAt: {
    type: Date,
    default: Date.now,
    index: true
  }
});

topicMasteryResultSchema.index(
  { attemptId: 1, questionIndex: 1 },
  { unique: true }
);
topicMasteryResultSchema.index({ userId: 1, topicKey: 1, createdAt: 1 });

module.exports = mongoose.model('TopicMasteryResult', topicMasteryResultSchema);
