import React, { useEffect, useState } from 'react';
import axios from 'axios';
import './AIInsights.css';

/**
 * AI Business Insights Widget
 * Displays automated business intelligence insights
 */
function AIInsights() {
  const [insights, setInsights] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchInsights();
  }, []);

  const fetchInsights = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const { data } = await axios.post('/api/ai/insights');
      
      if (data.success) {
        setInsights(data.data);
      } else {
        setError('Failed to load insights');
      }
    } catch (err) {
      console.error('Error fetching AI insights:', err);
      setError(err.response?.data?.message || 'Failed to load AI insights');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="ai-insights-widget loading">
        <div className="spinner"></div>
        <p>Analyzing your business data...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="ai-insights-widget error">
        <p className="error-message">{error}</p>
        <button onClick={fetchInsights} className="retry-btn">
          Retry
        </button>
      </div>
    );
  }

  if (!insights) {
    return null;
  }

  return (
    <div className="ai-insights-widget">
      <div className="widget-header">
        <h2>🧠 AI Business Insights</h2>
        <button onClick={fetchInsights} className="refresh-btn" title="Refresh insights">
          🔄
        </button>
      </div>

      {/* Executive Summary */}
      <div className="insight-section summary-section">
        <h3>Executive Summary</h3>
        <p className="summary-text">{insights.summary}</p>
      </div>

      {/* Alerts */}
      {insights.alerts && insights.alerts.length > 0 && (
        <div className="insight-section alerts-section">
          <h3>🚨 Alerts</h3>
          <div className="alerts-list">
            {insights.alerts.map((alert, index) => (
              <div key={index} className={`alert alert-${alert.type}`}>
                <div className="alert-icon">
                  {alert.type === 'critical' && '🔴'}
                  {alert.type === 'warning' && '⚠️'}
                  {alert.type === 'info' && 'ℹ️'}
                </div>
                <div className="alert-content">
                  <p className="alert-message">{alert.message}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recommendations */}
      {insights.recommendations && insights.recommendations.length > 0 && (
        <div className="insight-section recommendations-section">
          <h3>💡 Recommendations</h3>
          <div className="recommendations-list">
            {insights.recommendations.map((rec, index) => (
              <div key={index} className={`recommendation priority-${rec.priority}`}>
                <div className="rec-header">
                  <span className={`priority-badge ${rec.priority}`}>
                    {rec.priority.toUpperCase()}
                  </span>
                  <h4>{rec.title}</h4>
                </div>
                <p className="rec-description">{rec.description}</p>
                {rec.expectedImpact && (
                  <p className="rec-impact">
                    <strong>Expected Impact:</strong> {rec.expectedImpact}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="widget-footer">
        <small>Last updated: {new Date().toLocaleString()}</small>
      </div>
    </div>
  );
}

export default AIInsights;
