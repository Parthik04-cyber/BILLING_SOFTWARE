/**
 * AI Rate Limiter Middleware
 * Prevents abuse of AI features which consume API credits
 */

const rateLimit = require('express-rate-limit');

/**
 * AI-specific rate limiter
 * More restrictive than general API rate limiting
 */
const aiRateLimiter = rateLimit({
  windowMs: Number(process.env.AI_RATE_LIMIT_WINDOW_MS || 15 * 60 * 1000), // 15 minutes
  max: Number(process.env.AI_RATE_LIMIT_MAX || 20), // 20 requests per window
  message: {
    success: false,
    message: 'Too many AI requests. Please try again later.',
    retryAfter: '15 minutes'
  },
  standardHeaders: true,
  legacyHeaders: false,
  // Use store ID for tracking
  keyGenerator: (req) => {
    return req.user?.storeId || req.ip;
  },
  // Skip rate limiting for admin users
  skip: (req) => {
    return req.user?.role === 'admin';
  }
});

/**
 * Stricter rate limiter for expensive operations (like natural language queries)
 */
const strictAiRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 10, // 10 requests per hour
  message: {
    success: false,
    message: 'AI query limit reached. Please try again in an hour.',
    retryAfter: '1 hour'
  },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    return req.user?.storeId || req.ip;
  },
  skip: (req) => {
    return req.user?.role === 'admin';
  }
});

module.exports = {
  aiRateLimiter,
  strictAiRateLimiter
};
