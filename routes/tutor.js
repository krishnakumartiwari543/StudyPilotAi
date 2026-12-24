const express = require('express');
const router = express.Router();
const ChatHistory = require('../models/ChatHistory');
const authMiddleware = require('../middleware/auth');
const { generateGeminiContent } = require('../services/geminiService');
const { aiLimiter } = require('../middleware/rateLimit');
const {
  isNonEmptyString,
  isOptionalString
} = require('../utils/validation');

router.use(authMiddleware);

// POST /api/tutor/chat
router.post('/chat', aiLimiter, async (req, res) => {
  try {
    const { message, isVoiceMode, topic } = req.body || {};
    if (!isNonEmptyString(message, 5000)) {
      return res.status(400).json({ error: 'Message cannot be empty.' });
    }
    if (!isOptionalString(topic, 200)) {
      return res.status(400).json({ error: 'Topic must be a string.' });
    }
    if (isVoiceMode !== undefined && typeof isVoiceMode !== 'boolean') {
      return res.status(400).json({ error: 'Voice mode must be a boolean.' });
    }

    const cleanMsg = message.trim();
    const activeTopic = topic || 'General Study';

    // Save user message to MongoDB
    await ChatHistory.create({
      userId: req.user._id,
      topic: activeTopic,
      role: 'user',
      content: cleanMsg
    });

    // Load recent chat history for context (last 8 messages)
    const recent = await ChatHistory.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(8);
    recent.reverse();

    // Construct Gemini contents array
    const contents = recent.map(msg => ({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content }]
    }));

    // If current message isn't already the last one, append it
    if (!contents.length || contents[contents.length - 1].parts[0].text !== cleanMsg) {
      contents.push({ role: 'user', parts: [{ text: cleanMsg }] });
    }

    let systemInstruction = 'You are Study Pilot AI, a clear, friendly, encouraging 1-on-1 tutor for university and school students. Provide intuitive, step-by-step explanations with easy real-world analogies.';

    if (isVoiceMode) {
      systemInstruction += ' IMPORTANT: Voice Assistant Mode is ACTIVE. Provide crisp, conversational answers spoken in natural sentences (strictly under 90 words). NEVER use markdown asterisks (**), hashtags (##), code fences, or bullet points because this response will be read directly by browser Text-To-Speech.';
    }

    const reply = await generateGeminiContent({
      contents,
      systemInstruction
    });

    // Save assistant reply to MongoDB
    const botMessage = await ChatHistory.create({
      userId: req.user._id,
      topic: activeTopic,
      role: 'assistant',
      content: reply
    });

    return res.json({
      ok: true,
      reply,
      messageId: botMessage._id
    });
  } catch (err) {
    console.error('Tutor chat error:', err);
    return res.status(500).json({ error: err.message || 'Failed to generate tutor reply.' });
  }
});

// GET /api/tutor/history
router.get('/history', async (req, res) => {
  try {
    const history = await ChatHistory.find({ userId: req.user._id })
      .sort({ createdAt: 1 })
      .limit(50);
    return res.json({ ok: true, history });
  } catch (err) {
    console.error('Tutor history error:', err);
    return res.status(500).json({ error: 'Failed to retrieve chat history.' });
  }
});

module.exports = router;
