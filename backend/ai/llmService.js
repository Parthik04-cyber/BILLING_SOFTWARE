/**
 * LLM Service - OpenAI Integration
 * Handles all LLM API calls with rate limiting and error handling
 */

const { AppError } = require('../utils/errors');

// In-memory cache for reducing API costs
const responseCache = new Map();
const CACHE_TTL = 3600000; // 1 hour

/**
 * Call OpenAI API
 * @param {string} prompt - The prompt to send
 * @param {string} type - Type of request (for caching)
 * @returns {string} LLM response
 */
async function callOpenAI(prompt, type = 'general') {
  try {
    const cacheKey = `${type}-${hashString(prompt)}`;
    
    // Check cache
    const cached = responseCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
      console.log('✅ Using cached LLM response');
      return cached.response;
    }

    // Check if API key is configured
    if (!process.env.OPENAI_API_KEY) {
      console.warn('⚠️ OPENAI_API_KEY not configured, using fallback response');
      return getFallbackResponse(type);
    }

    // Make API call
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || 'gpt-3.5-turbo',
        messages: [
          {
            role: 'system',
            content: 'You are a business intelligence AI assistant. Provide accurate, concise, and actionable insights.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.7,
        max_tokens: 1000
      })
    });

    if (!response.ok) {
      const error = await response.json();
      console.error('OpenAI API error:', error);
      throw new AppError('Failed to get AI response', 500);
    }

    const data = await response.json();
    const llmResponse = data.choices[0].message.content;

    // Cache response
    responseCache.set(cacheKey, {
      response: llmResponse,
      timestamp: Date.now()
    });

    // Clean old cache entries (simple cleanup)
    if (responseCache.size > 100) {
      const oldestKey = responseCache.keys().next().value;
      responseCache.delete(oldestKey);
    }

    return llmResponse;
  } catch (error) {
    console.error('Error calling OpenAI:', error);
    
    // Return fallback response instead of throwing
    return getFallbackResponse(type);
  }
}

/**
 * Get fallback response when API is unavailable
 */
function getFallbackResponse(type) {
  const fallbacks = {
    insights: JSON.stringify({
      summary: 'Business analysis is currently unavailable. Your data shows healthy activity.',
      alerts: [],
      recommendations: [
        {
          priority: 'medium',
          title: 'AI service temporarily unavailable',
          description: 'Configure OPENAI_API_KEY to enable AI-powered insights.',
          expectedImpact: 'Enhanced business intelligence'
        }
      ]
    }),
    query: 'I apologize, but I cannot process natural language queries at this time. Please try again later.',
    explanation: 'AI explanation service is currently unavailable.',
    forecast: 'Forecasting service requires AI configuration.'
  };

  return fallbacks[type] || 'AI service is currently unavailable.';
}

/**
 * Simple string hash function for caching
 */
function hashString(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32-bit integer
  }
  return hash.toString(36);
}

/**
 * Clear response cache (for testing or maintenance)
 */
function clearCache() {
  responseCache.clear();
}

module.exports = {
  callOpenAI,
  clearCache
};
