/**
 * AI Activity Logger
 * Logs all AI operations for monitoring, debugging, and cost control
 */

const { supabase } = require('../config/supabase');

/**
 * Log AI activity to database
 * @param {string} storeId - Store UUID
 * @param {string} userId - User UUID
 * @param {string} featureType - Type of AI feature
 * @param {object} inputPayload - Input data
 * @param {object} outputPayload - AI response
 */
async function logAIActivity(storeId, userId, featureType, inputPayload, outputPayload) {
  try {
    const { error } = await supabase
      .from('ai_logs')
      .insert({
        store_id: storeId,
        user_id: userId,
        feature_type: featureType,
        input_payload: inputPayload,
        output_payload: outputPayload,
        created_at: new Date().toISOString()
      });

    if (error) {
      console.error('Error logging AI activity:', error);
      // Don't throw - logging failure shouldn't break the feature
    }
  } catch (error) {
    console.error('Error in logAIActivity:', error);
  }
}

/**
 * Get AI usage statistics for a store
 * @param {string} storeId - Store UUID
 * @param {number} days - Number of days to look back
 */
async function getAIUsageStats(storeId, days = 30) {
  try {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const { data, error } = await supabase
      .from('ai_logs')
      .select('feature_type, created_at')
      .eq('store_id', storeId)
      .gte('created_at', startDate.toISOString());

    if (error) {
      console.error('Error fetching AI usage stats:', error);
      return null;
    }

    // Group by feature type
    const stats = data.reduce((acc, log) => {
      acc[log.feature_type] = (acc[log.feature_type] || 0) + 1;
      return acc;
    }, {});

    return {
      totalCalls: data.length,
      byFeature: stats,
      period: `${days} days`
    };
  } catch (error) {
    console.error('Error in getAIUsageStats:', error);
    return null;
  }
}

module.exports = {
  logAIActivity,
  getAIUsageStats
};
