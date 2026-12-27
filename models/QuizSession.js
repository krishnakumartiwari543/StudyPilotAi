const mongoose = require('mongoose');

const quizSessionSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  topic: {
    type: String,
    required: true
  },
  subject: {
    type: String,
    default: 'General'
  },
  taskId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Task',
    default: null
  },
  questions: {
    type: Array,
    default: []
  },
  submittedAt: {
    type: Date
  },
  expiresAt: {
    type: Date,
    required: true,
    expires: 0
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('QuizSession', quizSessionSchema);
