const ML_SERVICE_URL = (process.env.ML_SERVICE_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '');
const ML_SERVICE_TIMEOUT_MS = 60_000;

async function predictTopicMastery(history) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), ML_SERVICE_TIMEOUT_MS);

  try {
    const response = await fetch(`${ML_SERVICE_URL}/predict`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ history }),
      signal: controller.signal
    });
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      console.warn(`Topic mastery service returned HTTP ${response.status}.`);
      return null;
    }
    if (data.status === 'not_enough_data') {
      return { status: 'not_enough_data', masteryScore: null, modelVersion: data.model_version || null };
    }
    if (data.status !== 'ok' || !Number.isFinite(data.mastery_score)) {
      console.warn('Topic mastery service returned an invalid prediction.');
      return null;
    }

    return {
      status: 'ok',
      masteryScore: Math.round(data.mastery_score),
      modelVersion: data.model_version || null
    };
  } catch (err) {
    const reason = err?.name === 'AbortError' ? 'timed out' : 'is unavailable';
    console.warn(`Topic mastery service ${reason}; continuing without a prediction.`);
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

module.exports = { predictTopicMastery };
