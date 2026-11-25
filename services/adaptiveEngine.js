const mlEngine = require('./mlModel');

/**
 * Adaptive Priority & Spaced Repetition Scheduling Engine
 * Combines ML Predicted Risk, Difficulty, Urgency, Mastery, and Missed Count.
 */

function calculatePriorityWeight({ difficulty = 3, targetDate, masteryScore = 50, missedCount = 0 }) {
  // Urgency: days until target date (closer = higher urgency 1-10)
  let urgency = 5;
  if (targetDate) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(targetDate);
    target.setHours(0, 0, 0, 0);
    const diffDays = Math.ceil((target - today) / (1000 * 60 * 60 * 24));
    if (diffDays <= 0) urgency = 10;
    else if (diffDays === 1) urgency = 8;
    else if (diffDays <= 3) urgency = 6;
    else urgency = 3;
  }

  // ML Failure Risk & Optimal Duration prediction
  const { predictedRisk, optimalDuration } = mlEngine.predict({
    difficulty,
    durationMins: 45,
    missedCount,
    pastQuizScore: masteryScore
  });

  // Adaptive Formula:
  // priority = (difficulty * 0.3) + (urgency * 0.25) + ((100 - masteryScore) * 0.25) + (missedCount * 10) + (predictedRisk * 0.2)
  const priorityWeight = Math.round(
    (difficulty * 6) +
    (urgency * 3.5) +
    ((100 - masteryScore) * 0.25) +
    (missedCount * 10) +
    (predictedRisk * 0.2)
  );

  return {
    priorityWeight,
    predictedRisk,
    optimalDuration
  };
}

/**
 * Reschedule a missed task to the next optimal date and slot
 */
function getRescheduleDateAndSlot(currentDate) {
  const d = currentDate ? new Date(currentDate) : new Date();
  d.setDate(d.getDate() + 1); // Next day

  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const nextDate = `${y}-${m}-${day}`;

  // Optimal morning/evening slot
  const nextTime = '10:00';

  return { nextDate, nextTime };
}

/**
 * Next-day revision for low quiz scores (< 60%)
 */
function getRevisionSchedule() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return {
    revisionDate: `${y}-${m}-${day}`,
    revisionTime: '09:30'
  };
}

module.exports = {
  calculatePriorityWeight,
  getRescheduleDateAndSlot,
  getRevisionSchedule
};
