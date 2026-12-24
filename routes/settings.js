const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const { getActiveApiKey } = require('../services/geminiService');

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

module.exports = router;
