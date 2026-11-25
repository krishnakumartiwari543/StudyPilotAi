require('dotenv').config({ override: true });
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');
const bcrypt = require('bcryptjs');

const User = require('./models/User');
const Task = require('./models/Task');
const QuizAttempt = require('./models/QuizAttempt');

// Route Handlers
const authRoutes = require('./routes/auth');
const planRoutes = require('./routes/plan');
const studyRoutes = require('./routes/study');
const tutorRoutes = require('./routes/tutor');
const progressRoutes = require('./routes/progress');
const settingsRoutes = require('./routes/settings');

const app = express();
const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/studypilot';

// Middleware
app.use(cors());
app.use(express.json({ limit: '20mb' }));
app.use(express.urlencoded({ extended: true, limit: '20mb' }));

// Static frontend serving
app.use(express.static(path.join(__dirname, 'public')));

// API Routes
app.use('/api/auth', authRoutes);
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

// Seed default admin user & demo tasks if fresh database
async function seedDefaultUserAndData() {
  try {
    let admin = await User.findOne({ username: 'admin' });
    if (!admin) {
      console.log('Seeding default admin user: admin / 1234 ...');
      const hashedPassword = await bcrypt.hash('1234', 10);
      admin = await User.create({
        username: 'admin',
        password: hashedPassword,
        name: 'Admin Student'
      });
      console.log('Admin user seeded successfully with ID:', admin._id);
    }

    // Seed initial demo tasks if database has no tasks for this user
    const taskCount = await Task.countDocuments({ userId: admin._id });
    if (taskCount === 0) {
      console.log('Seeding initial CS study tasks for admin...');
      const today = new Date();
      const formatDate = (offset) => {
        const d = new Date(today);
        d.setDate(d.getDate() + offset);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      };

      const seedTasks = [
        {
          userId: admin._id,
          subject: 'Operating Systems',
          topic: "Deadlocks & Banker's Algorithm",
          description: 'Safe state algorithms and Coffman deadlock conditions',
          scheduledDate: formatDate(0),
          scheduledTime: '18:00',
          durationMins: 60,
          difficulty: 5,
          priorityWeight: 85,
          masteryScore: 40,
          status: 'pending',
          missedCount: 1,
          predictedRisk: 75,
          optimalDuration: 65,
          cluster: 'High Risk'
        },
        {
          userId: admin._id,
          subject: 'Operating Systems',
          topic: 'CPU Scheduling (SJF, Round Robin)',
          description: 'Preemptive vs Non-preemptive scheduling algorithms',
          scheduledDate: formatDate(1),
          scheduledTime: '10:00',
          durationMins: 45,
          difficulty: 3,
          priorityWeight: 35,
          masteryScore: 84,
          status: 'completed',
          missedCount: 0,
          predictedRisk: 20,
          optimalDuration: 40,
          cluster: 'Strong'
        },
        {
          userId: admin._id,
          subject: 'Database Management Systems',
          topic: 'Normalization (1NF to BCNF)',
          description: 'Functional dependencies, 3NF synthesis, and lossless join decomposition',
          scheduledDate: formatDate(0),
          scheduledTime: '20:00',
          durationMins: 50,
          difficulty: 4,
          priorityWeight: 60,
          masteryScore: 62,
          status: 'pending',
          missedCount: 0,
          predictedRisk: 48,
          optimalDuration: 50,
          cluster: 'Needs Practice'
        },
        {
          userId: admin._id,
          subject: 'Database Management Systems',
          topic: 'ACID Properties & Transactions',
          description: 'Concurrency control, 2-phase locking and write-ahead logging',
          scheduledDate: formatDate(2),
          scheduledTime: '17:00',
          durationMins: 45,
          difficulty: 2,
          priorityWeight: 20,
          masteryScore: 90,
          status: 'completed',
          missedCount: 0,
          predictedRisk: 12,
          optimalDuration: 35,
          cluster: 'Strong'
        },
        {
          userId: admin._id,
          subject: 'Data Structures & Algorithms',
          topic: 'Dynamic Programming (Knapsack & LCS)',
          description: 'Overlapping subproblems, optimal substructure, and tabulation',
          scheduledDate: formatDate(1),
          scheduledTime: '18:30',
          durationMins: 75,
          difficulty: 5,
          priorityWeight: 75,
          masteryScore: 45,
          status: 'pending',
          missedCount: 1,
          predictedRisk: 70,
          optimalDuration: 75,
          cluster: 'High Risk'
        }
      ];

      await Task.insertMany(seedTasks);

      // Seed initial quiz history for trends
      await QuizAttempt.insertMany([
        {
          userId: admin._id,
          subject: 'Operating Systems',
          topic: 'CPU Scheduling',
          score: 4,
          totalQuestions: 5,
          percentage: 80,
          createdAt: new Date(Date.now() - 5 * 86400000)
        },
        {
          userId: admin._id,
          subject: 'Operating Systems',
          topic: "Deadlocks & Banker's Algorithm",
          score: 2,
          totalQuestions: 5,
          percentage: 40,
          weakSubtopics: ["Banker's Algorithm", 'Resource Allocation Graph'],
          createdAt: new Date(Date.now() - 4 * 86400000)
        },
        {
          userId: admin._id,
          subject: 'Data Structures & Algorithms',
          topic: 'Dynamic Programming',
          score: 2,
          totalQuestions: 5,
          percentage: 40,
          weakSubtopics: ['0/1 Knapsack State Transition'],
          createdAt: new Date(Date.now() - 3 * 86400000)
        },
        {
          userId: admin._id,
          subject: 'Database Management Systems',
          topic: 'Normalization (1NF to BCNF)',
          score: 3,
          totalQuestions: 5,
          percentage: 60,
          createdAt: new Date(Date.now() - 2 * 86400000)
        },
        {
          userId: admin._id,
          subject: 'Database Management Systems',
          topic: 'ACID Properties',
          score: 5,
          totalQuestions: 5,
          percentage: 100,
          createdAt: new Date(Date.now() - 1 * 86400000)
        }
      ]);

      console.log('Initial study tasks and quiz history seeded successfully.');
    }
  } catch (err) {
    console.error('Error seeding data:', err);
  }
}

// Connect to MongoDB and start server
mongoose.connect(MONGO_URI)
  .then(async () => {
    console.log(`Connected to MongoDB at ${MONGO_URI}`);
    await seedDefaultUserAndData();
    app.listen(PORT, () => {
      console.log(`Study Pilot AI server running at http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Failed to connect to MongoDB:', err.message);
    process.exit(1);
  });
