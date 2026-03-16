/**
 * AI Routes
 * All AI Intelligence Layer endpoints
 */

const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const checkStoreApproval = require('../middleware/checkStoreApproval');
const { aiRateLimiter } = require('../middleware/aiRateLimiter');

const {
  getInsights,
  getForecast,
  processQuery,
  getAnomalies,
  getUpgradeSuggestion,
  getUsageStats
} = require('../ai/aiController');

// Apply middleware to all AI routes
router.use(authMiddleware);
router.use(checkStoreApproval);
router.use(aiRateLimiter);

/**
 * @route   POST /api/ai/insights
 * @desc    Get AI-generated business insights
 * @access  Private (requires store)
 */
router.post('/insights', getInsights);

/**
 * @route   GET /api/ai/forecast
 * @desc    Get revenue forecast
 * @access  Private (requires store)
 */
router.get('/forecast', getForecast);

/**
 * @route   POST /api/ai/query
 * @desc    Process natural language query
 * @access  Private (requires store)
 */
router.post('/query', processQuery);

/**
 * @route   GET /api/ai/anomalies
 * @desc    Detect business anomalies
 * @access  Private (requires store)
 */
router.get('/anomalies', getAnomalies);

/**
 * @route   GET /api/ai/upgrade-suggestion
 * @desc    Get smart upgrade suggestion
 * @access  Private (requires store)
 */
router.get('/upgrade-suggestion', getUpgradeSuggestion);

/**
 * @route   GET /api/ai/usage-stats
 * @desc    Get AI usage statistics
 * @access  Private (requires store)
 */
router.get('/usage-stats', getUsageStats);

module.exports = router;
