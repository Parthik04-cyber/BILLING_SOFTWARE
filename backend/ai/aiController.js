/**
 * AI Controller
 * Handles all AI feature endpoints
 */

const { generateBusinessInsights } = require('./insightsService');
const { generateRevenueForecast } = require('./forecastService');
const { processNaturalLanguageQuery } = require('./queryService');
const { detectAnomalies } = require('./anomalyService');
const { generateUpgradeSuggestion } = require('./upgradeService');
const { getAIUsageStats } = require('./aiLogger');
const asyncHandler = require('../middleware/asyncHandler');
const { AppError } = require('../utils/errors');

/**
 * POST /api/ai/insights
 * Generate AI business insights
 */
const getInsights = asyncHandler(async (req, res) => {
  const storeId = req.user.storeId;
  const userId = req.user.id;

  if (!storeId) {
    throw new AppError('Store ID is required', 400);
  }

  const insights = await generateBusinessInsights(storeId, userId);

  res.json({
    success: true,
    data: insights
  });
});

/**
 * GET /api/ai/forecast
 * Generate revenue forecast
 */
const getForecast = asyncHandler(async (req, res) => {
  const storeId = req.user.storeId;
  const userId = req.user.id;

  if (!storeId) {
    throw new AppError('Store ID is required', 400);
  }

  const forecast = await generateRevenueForecast(storeId, userId);

  res.json({
    success: true,
    data: forecast
  });
});

/**
 * POST /api/ai/query
 * Process natural language query
 */
const processQuery = asyncHandler(async (req, res) => {
  const { query } = req.body;
  const storeId = req.user.storeId;
  const userId = req.user.id;

  if (!query) {
    throw new AppError('Query is required', 400);
  }

  if (!storeId) {
    throw new AppError('Store ID is required', 400);
  }

  const result = await processNaturalLanguageQuery(query, storeId, userId);

  res.json({
    success: true,
    data: result
  });
});

/**
 * GET /api/ai/anomalies
 * Detect business anomalies
 */
const getAnomalies = asyncHandler(async (req, res) => {
  const storeId = req.user.storeId;
  const userId = req.user.id;

  if (!storeId) {
    throw new AppError('Store ID is required', 400);
  }

  const anomalies = await detectAnomalies(storeId, userId);

  res.json({
    success: true,
    data: {
      count: anomalies.length,
      anomalies
    }
  });
});

/**
 * GET /api/ai/upgrade-suggestion
 * Get subscription upgrade suggestion
 */
const getUpgradeSuggestion = asyncHandler(async (req, res) => {
  const storeId = req.user.storeId;
  const userId = req.user.id;

  if (!storeId) {
    throw new AppError('Store ID is required', 400);
  }

  const suggestion = await generateUpgradeSuggestion(storeId, userId);

  res.json({
    success: true,
    data: suggestion
  });
});

/**
 * GET /api/ai/usage-stats
 * Get AI usage statistics
 */
const getUsageStats = asyncHandler(async (req, res) => {
  const storeId = req.user.storeId;
  const { days = 30 } = req.query;

  if (!storeId) {
    throw new AppError('Store ID is required', 400);
  }

  const stats = await getAIUsageStats(storeId, parseInt(days));

  res.json({
    success: true,
    data: stats
  });
});

module.exports = {
  getInsights,
  getForecast,
  processQuery,
  getAnomalies,
  getUpgradeSuggestion,
  getUsageStats
};
