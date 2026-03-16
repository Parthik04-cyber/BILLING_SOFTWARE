/**
 * Revenue Forecasting Service
 * Predicts future revenue using historical financial data
 */

const { supabase, executeQuery } = require('../config/supabase');
const { logAIActivity } = require('./aiLogger');

/**
 * Generate revenue forecast for next 30 days
 * @param {string} storeId - The store UUID
 * @returns {object} Forecast with predicted revenue, confidence score, and trend
 */
async function generateRevenueForecast(storeId, userId) {
  try {
    // Fetch historical revenue data (last 180 days)
    const daysBack = 180;
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - daysBack);

    // Fetch payments data
    const payments = await executeQuery(() =>
      supabase
        .from('payments')
        .select('amount, status, created_at')
        .eq('store_id', storeId)
        .eq('status', 'paid')
        .gte('created_at', startDate.toISOString())
        .order('created_at', { ascending: true })
    );

    if (payments.length < 30) {
      // Not enough data for reliable forecast
      return {
        predictedRevenue: 0,
        confidenceScore: 0,
        trend: 'insufficient_data',
        message: 'Not enough historical data for accurate forecasting. Need at least 30 days of payment history.',
        historicalData: []
      };
    }

    // Calculate forecast using time series analysis
    const forecast = calculateSimpleForecast(payments);

    // Log AI activity
    await logAIActivity(
      storeId,
      userId,
      'forecast',
      { paymentCount: payments.length, daysAnalyzed: daysBack },
      forecast
    );

    return forecast;
  } catch (error) {
    console.error('Error generating revenue forecast:', error);
    throw error;
  }
}

/**
 * Calculate forecast using moving average and trend analysis
 */
function calculateSimpleForecast(payments) {
  // Group payments by day
  const dailyRevenue = {};
  payments.forEach(payment => {
    const date = new Date(payment.created_at).toISOString().split('T')[0];
    dailyRevenue[date] = (dailyRevenue[date] || 0) + parseFloat(payment.amount);
  });

  // Convert to array and sort
  const revenueData = Object.entries(dailyRevenue)
    .map(([date, amount]) => ({ date, amount }))
    .sort((a, b) => new Date(a.date) - new Date(b.date));

  // Calculate moving averages
  const windowSize = 7; // 7-day moving average
  const movingAverages = [];
  
  for (let i = windowSize - 1; i < revenueData.length; i++) {
    const window = revenueData.slice(i - windowSize + 1, i + 1);
    const average = window.reduce((sum, day) => sum + day.amount, 0) / windowSize;
    movingAverages.push(average);
  }

  // Calculate trend (linear regression)
  const n = movingAverages.length;
  const xValues = Array.from({ length: n }, (_, i) => i);
  const yValues = movingAverages;

  const sumX = xValues.reduce((a, b) => a + b, 0);
  const sumY = yValues.reduce((a, b) => a + b, 0);
  const sumXY = xValues.reduce((sum, x, i) => sum + x * yValues[i], 0);
  const sumX2 = xValues.reduce((sum, x) => sum + x * x, 0);

  const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
  const intercept = (sumY - slope * sumX) / n;

  // Predict next 30 days
  const forecastDays = 30;
  const predictedDailyRevenue = slope * (n + forecastDays / 2) + intercept;
  const predictedRevenue = Math.max(0, predictedDailyRevenue * forecastDays);

  // Calculate confidence score based on data consistency
  const variance = yValues.reduce((sum, val) => {
    const mean = sumY / n;
    return sum + Math.pow(val - mean, 2);
  }, 0) / n;
  const stdDev = Math.sqrt(variance);
  const coefficientOfVariation = stdDev / (sumY / n);
  const confidenceScore = Math.max(0, Math.min(1, 1 - coefficientOfVariation));

  // Determine trend
  let trend = 'stable';
  if (slope > 100) trend = 'increasing';
  else if (slope < -100) trend = 'decreasing';

  // Historical data for charting (last 30 days)
  const historicalData = revenueData.slice(-30).map(item => ({
    date: item.date,
    revenue: parseFloat(item.amount.toFixed(2))
  }));

  return {
    predictedRevenue: parseFloat(predictedRevenue.toFixed(2)),
    confidenceScore: parseFloat(confidenceScore.toFixed(2)),
    trend,
    dailyAverage: parseFloat((predictedRevenue / forecastDays).toFixed(2)),
    historicalData,
    metadata: {
      dataPoints: payments.length,
      daysAnalyzed: revenueData.length,
      forecastPeriod: forecastDays
    }
  };
}

module.exports = {
  generateRevenueForecast
};
