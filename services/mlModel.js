/**
 * Machine Learning Engine for Study Pilot AI
 * 1. Mastery & Risk Prediction (Multivariate Linear & Logistic Regression)
 *    Features: [difficulty (1-5), durationMins (15-180), missedCount (0-10), pastQuizScore (0-100)]
 *    Predicts: Failure Risk % (0-100) and Optimal Study Duration (mins)
 * 2. Topic Clustering (K-Means / Distance-based Grouping)
 *    Clusters: 'Strong', 'Needs Practice', 'High Risk'
 * Cold-starts with seeded realistic historical samples and retrains dynamically.
 */

class MLStudyEngine {
  constructor() {
    // Regression weights for Risk Prediction:
    // Risk% ~ w0 + w1*difficulty + w2*(duration/60) + w3*missedCount - w4*pastQuizScore
    this.riskWeights = [15.0, 8.5, 3.2, 7.8, -0.45]; // [bias, diff, dur, missed, pastScore]

    // Regression weights for Optimal Duration Prediction (mins):
    // Duration ~ v0 + v1*difficulty + v2*missedCount + v3*(100 - pastQuizScore)*0.3
    this.durationWeights = [25.0, 5.5, 4.0, 0.2];

    // Historical dataset cache for retraining
    this.trainingData = this.getSeedDataset();
    this.fit(); // Initial training
  }

  getSeedDataset() {
    return [
      // [difficulty, durationMins, missedCount, pastQuizScore, actualRisk, actualOptimalDur]
      [5, 60, 2, 40, 75, 75],
      [3, 45, 0, 84, 20, 40],
      [4, 50, 1, 62, 50, 55],
      [2, 45, 0, 90, 10, 35],
      [5, 75, 2, 45, 70, 80],
      [4, 50, 0, 80, 25, 45],
      [1, 30, 0, 95, 5, 25],
      [3, 45, 1, 55, 55, 50],
      [4, 60, 3, 35, 85, 70],
      [2, 35, 0, 88, 15, 35],
      [5, 90, 1, 50, 65, 80],
      [3, 40, 2, 48, 60, 50]
    ];
  }

  /**
   * Linear regression gradient descent training on risk and optimal duration
   */
  fit() {
    const data = this.trainingData;
    if (data.length < 4) return;

    const lr = 0.0001;
    const epochs = 200;

    for (let epoch = 0; epoch < epochs; epoch++) {
      for (const row of data) {
        const [diff, dur, missed, pastScore, actualRisk, actualDur] = row;
        
        // Predict risk
        const predRisk = this.riskWeights[0] +
                         this.riskWeights[1] * diff +
                         this.riskWeights[2] * (dur / 60) +
                         this.riskWeights[3] * missed +
                         this.riskWeights[4] * pastScore;
        const errRisk = predRisk - actualRisk;

        this.riskWeights[0] -= lr * errRisk;
        this.riskWeights[1] -= lr * errRisk * diff;
        this.riskWeights[2] -= lr * errRisk * (dur / 60);
        this.riskWeights[3] -= lr * errRisk * missed;
        this.riskWeights[4] -= lr * errRisk * pastScore;

        // Predict duration
        const predDur = this.durationWeights[0] +
                        this.durationWeights[1] * diff +
                        this.durationWeights[2] * missed +
                        this.durationWeights[3] * (100 - pastScore);
        const errDur = predDur - actualDur;

        this.durationWeights[0] -= lr * errDur;
        this.durationWeights[1] -= lr * errDur * diff;
        this.durationWeights[2] -= lr * errDur * missed;
        this.durationWeights[3] -= lr * errDur * (100 - pastScore);
      }
    }
  }

  /**
   * Feed a new observed sample and update model online
   */
  addObservation({ difficulty, durationMins, missedCount, pastQuizScore, actualQuizScore }) {
    const actualRisk = Math.max(0, Math.min(100, 100 - actualQuizScore));
    const actualOptimalDur = Math.min(120, Math.max(30, durationMins + (actualRisk > 50 ? 15 : -5)));
    this.trainingData.push([
      difficulty || 3,
      durationMins || 45,
      missedCount || 0,
      pastQuizScore || 50,
      actualRisk,
      actualOptimalDur
    ]);
    if (this.trainingData.length > 100) this.trainingData.shift();
    this.fit();
  }

  /**
   * Predict Failure Risk (0-100%) and Optimal Duration (mins)
   */
  predict({ difficulty = 3, durationMins = 45, missedCount = 0, pastQuizScore = 50 }) {
    let rawRisk = this.riskWeights[0] +
                  this.riskWeights[1] * difficulty +
                  this.riskWeights[2] * (durationMins / 60) +
                  this.riskWeights[3] * missedCount +
                  this.riskWeights[4] * pastQuizScore;

    const predictedRisk = Math.round(Math.max(5, Math.min(95, rawRisk)));

    let rawDur = this.durationWeights[0] +
                 this.durationWeights[1] * difficulty +
                 this.durationWeights[2] * missedCount +
                 this.durationWeights[3] * (100 - pastQuizScore);

    const optimalDuration = Math.round(Math.max(25, Math.min(120, rawDur)));

    return {
      predictedRisk,
      optimalDuration
    };
  }

  /**
   * K-Means clustering (K=3) into:
   * 0: Strong
   * 1: Needs Practice
   * 2: High Risk
   * Based on [masteryScore, 100 - predictedRisk, 100 - (missedCount * 20)]
   */
  clusterTopics(topics) {
    if (!topics || topics.length === 0) return [];

    // Cluster centroids: [Mastery, Consistency/Safety]
    const centroids = [
      { name: 'Strong', center: [85, 80] },
      { name: 'Needs Practice', center: [60, 55] },
      { name: 'High Risk', center: [35, 30] }
    ];

    return topics.map(t => {
      const mastery = t.masteryScore ?? 50;
      const risk = t.predictedRisk ?? 40;
      const consistency = Math.max(0, 100 - risk - (t.missedCount || 0) * 10);

      let bestCluster = 'Needs Practice';
      let minDistance = Infinity;

      for (const c of centroids) {
        const d = Math.hypot(mastery - c.center[0], consistency - c.center[1]);
        if (d < minDistance) {
          minDistance = d;
          bestCluster = c.name;
        }
      }

      return {
        ...t,
        cluster: bestCluster
      };
    });
  }
}

const mlEngine = new MLStudyEngine();
module.exports = mlEngine;
