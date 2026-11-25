const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  subject: {
    type: String,
    required: true,
    trim: true
  },
  topic: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    default: ''
  },
  scheduledDate: {
    type: String, // YYYY-MM-DD
    required: true,
    index: true
  },
  scheduledTime: {
    type: String, // HH:mm (24h)
    default: '18:00'
  },
  durationMins: {
    type: Number,
    default: 45
  },
  difficulty: {
    type: Number,
    min: 1,
    max: 5,
    default: 3
  },
  priorityWeight: {
    type: Number,
    default: 50
  },
  masteryScore: {
    type: Number,
    min: 0,
    max: 100,
    default: 30
  },
  status: {
    type: String,
    enum: ['pending', 'completed', 'missed'],
    default: 'pending',
    index: true
  },
  missedCount: {
    type: Number,
    default: 0
  },
  reminderSent: {
    type: Boolean,
    default: false
  },
  predictedRisk: {
    type: Number, // Percentage 0-100 predicted by ML model
    default: 40
  },
  optimalDuration: {
    type: Number, // In minutes predicted by ML model
    default: 45
  },
  cluster: {
    type: String, // 'Strong' | 'Needs Practice' | 'High Risk'
    default: 'Needs Practice'
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('Task', taskSchema);
