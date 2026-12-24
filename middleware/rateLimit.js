const { rateLimit } = require('express-rate-limit');

const commonOptions = {
  standardHeaders: 'draft-7',
  legacyHeaders: false
};

const authLimiter = rateLimit({
  ...commonOptions,
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { error: 'Too many authentication requests. Try again later.' }
});

const apiLimiter = rateLimit({
  ...commonOptions,
  windowMs: 15 * 60 * 1000,
  max: 200,
  message: { error: 'Too many requests. Try again later.' }
});

const aiLimiter = rateLimit({
  ...commonOptions,
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: { error: 'Too many AI requests. Try again later.' }
});

module.exports = {
  authLimiter,
  apiLimiter,
  aiLimiter
};
