import React, { useState } from 'react';
import axios from 'axios';
import './NaturalLanguageQuery.css';

/**
 * Natural Language Query Component
 * Allows users to query business data using plain English
 */
function NaturalLanguageQuery() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const exampleQueries = [
    'Show unpaid invoices',
    'Top 5 customers by revenue',
    'Total revenue this month',
    'List products with low stock',
    'Recent payments in last 7 days'
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!query.trim()) {
      setError('Please enter a query');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      setResults(null);

      const { data } = await axios.post('/api/ai/query', { query });

      if (data.success) {
        setResults(data.data);
      } else {
        setError('Failed to process query');
      }
    } catch (err) {
      console.error('Error processing query:', err);
      setError(err.response?.data?.message || 'Failed to process your query');
    } finally {
      setLoading(false);
    }
  };

  const handleExampleClick = (exampleQuery) => {
    setQuery(exampleQuery);
  };

  return (
    <div className="natural-language-query">
      <div className="query-header">
        <h2>💬 Ask Your Business Data</h2>
        <p>Query your data using plain English - AI will translate it to SQL</p>
      </div>

      <form onSubmit={handleSubmit} className="query-form">
        <div className="input-group">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g., Show unpaid invoices from last month"
            className="query-input"
            maxLength={500}
            disabled={loading}
          />
          <button 
            type="submit" 
            className="query-btn"
            disabled={loading || !query.trim()}
          >
            {loading ? 'Searching...' : 'Search'}
          </button>
        </div>
        <div className="char-counter">
          {query.length}/500 characters
        </div>
      </form>

      {/* Example Queries */}
      <div className="example-queries">
        <p className="example-title">Try these examples:</p>
        <div className="example-chips">
          {exampleQueries.map((example, index) => (
            <button
              key={index}
              className="example-chip"
              onClick={() => handleExampleClick(example)}
              disabled={loading}
            >
              {example}
            </button>
          ))}
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="query-error">
          <span className="error-icon">⚠️</span>
          <span>{error}</span>
        </div>
      )}

      {/* Results */}
      {results && (
        <div className="query-results">
          <div className="results-header">
            <h3>Results</h3>
            <span className="result-count">
              {results.count} {results.count === 1 ? 'result' : 'results'} found
            </span>
          </div>

          {/* Explanation */}
          <div className="results-explanation">
            <p>{results.explanation}</p>
          </div>

          {/* SQL Query (collapsible) */}
          <details className="sql-details">
            <summary>View Generated SQL</summary>
            <code className="sql-code">{results.sql}</code>
          </details>

          {/* Data Table */}
          {results.results && results.results.length > 0 ? (
            <div className="results-table-container">
              <table className="results-table">
                <thead>
                  <tr>
                    {Object.keys(results.results[0]).map((key) => (
                      <th key={key}>{formatColumnName(key)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {results.results.map((row, rowIndex) => (
                    <tr key={rowIndex}>
                      {Object.values(row).map((value, colIndex) => (
                        <td key={colIndex}>{formatCellValue(value)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="no-results">
              <p>No data found matching your query.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// Helper function to format column names
function formatColumnName(name) {
  return name
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

// Helper function to format cell values
function formatCellValue(value) {
  if (value === null || value === undefined) {
    return '-';
  }
  
  if (typeof value === 'boolean') {
    return value ? '✓' : '✗';
  }
  
  if (typeof value === 'string' && value.match(/^\d{4}-\d{2}-\d{2}/)) {
    return new Date(value).toLocaleDateString();
  }
  
  if (typeof value === 'number' && value % 1 !== 0) {
    return value.toFixed(2);
  }
  
  return value.toString();
}

export default NaturalLanguageQuery;
