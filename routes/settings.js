const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const { setCustomApiKey, getActiveApiKey } = require('../services/geminiService');

router.use(authMiddleware);

// GET /api/settings
router.get('/', (req, res) => {
  const activeKey = getActiveApiKey();
  const maskedKey = activeKey ? `${activeKey.slice(0, 6)}...${activeKey.slice(-4)}` : '';
  res.json({
    ok: true,
    hasCustomKey: !!activeKey,
    maskedKey
  });
});

// POST /api/settings/apikey
router.post('/apikey', (req, res) => {
  const { apiKey } = req.body;
  setCustomApiKey(apiKey);
  res.json({
    ok: true,
    message: apiKey ? 'Runtime Gemini API key updated successfully.' : 'Reset to default environment API key.'
  });
});

module.exports = router;
