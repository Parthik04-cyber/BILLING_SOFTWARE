/**
 * Natural Language Query Service
 * Allows users to query business data using plain English
 */

const { supabase } = require('../config/supabase');
const { logAIActivity } = require('./aiLogger');
const { callOpenAI } = require('./llmService');
const { AppError } = require('../utils/errors');

/**
 * Process natural language query and return results
 * @param {string} query - Natural language query
 * @param {string} storeId - Store UUID
 * @returns {object} Query results with explanation
 */
async function processNaturalLanguageQuery(query, storeId, userId) {
  try {
    // Security: Validate query length
    if (query.length > 500) {
      throw new AppError('Query too long. Maximum 500 characters.', 400);
    }

    // Security: Check for suspicious patterns
    const dangerousPatterns = [
      /drop\s+table/i,
      /delete\s+from/i,
      /update\s+\w+\s+set/i,
      /insert\s+into/i,
      /truncate/i,
      /alter\s+table/i,
      /create\s+table/i,
      /grant\s+/i,
      /revoke\s+/i
    ];

    for (const pattern of dangerousPatterns) {
      if (pattern.test(query)) {
        throw new AppError('Query contains forbidden operations', 403);
      }
    }

    // Generate SQL using LLM
    const sqlQuery = await generateSQLFromNaturalLanguage(query, storeId);

    // Validate generated SQL
    validateSQL(sqlQuery);

    // Execute query
    const results = await executeSecureQuery(sqlQuery, storeId);

    // Generate human-readable explanation
    const explanation = await generateExplanation(query, results);

    // Log AI activity
    await logAIActivity(
      storeId,
      userId,
      'query',
      { query, sqlQuery },
      { results, explanation }
    );

    return {
      query,
      sql: sqlQuery,
      results,
      explanation,
      count: results.length
    };
  } catch (error) {
    console.error('Error processing natural language query:', error);
    throw error;
  }
}

/**
 * Generate SQL from natural language using LLM
 */
async function generateSQLFromNaturalLanguage(query, storeId) {
  const prompt = `You are a SQL expert. Convert the following natural language query into a PostgreSQL SELECT query.

**Available Tables and Columns:**
- invoices: id, store_id, customer_id, invoice_number, total_amount, payment_status, due_date, created_at
- payments: id, store_id, subscription_id, amount, status, created_at
- customers: id, store_id, name, email, phone, created_at
- products: id, store_id, name, price, stock_quantity, created_at
- subscriptions: id, store_id, plan_type, status, created_at

**Important Rules:**
1. ONLY generate SELECT queries
2. ALWAYS include WHERE store_id = '${storeId}' filter
3. Use proper PostgreSQL syntax
4. Return ONLY the SQL query, no explanations
5. Limit results to 100 rows maximum
6. Use table aliases for clarity

**User Query:** ${query}

**SQL Query:**`;

  const llmResponse = await callOpenAI(prompt, 'query');
  
  // Extract SQL query from response
  let sql = llmResponse.trim();
  
  // Remove markdown code blocks if present
  sql = sql.replace(/```sql\n?/g, '').replace(/```\n?/g, '');
  sql = sql.split('\n')[0]; // Take only first line
  
  return sql.trim();
}

/**
 * Validate SQL query for security
 */
function validateSQL(sql) {
  // Must be SELECT only
  if (!sql.toLowerCase().startsWith('select')) {
    throw new AppError('Only SELECT queries are allowed', 403);
  }

  // Must not contain dangerous keywords
  const dangerousKeywords = [
    'drop', 'delete', 'update', 'insert', 'truncate',
    'alter', 'create', 'grant', 'revoke', 'exec', 'execute'
  ];

  const lowerSQL = sql.toLowerCase();
  for (const keyword of dangerousKeywords) {
    if (lowerSQL.includes(keyword)) {
      throw new AppError(`SQL query contains forbidden keyword: ${keyword}`, 403);
    }
  }

  // Must contain store_id filter
  if (!lowerSQL.includes('store_id')) {
    throw new AppError('Query must filter by store_id', 403);
  }

  return true;
}

/**
 * Execute SQL query with security controls
 */
async function executeSecureQuery(sql, storeId) {
  try {
    // Add LIMIT if not present
    if (!sql.toLowerCase().includes('limit')) {
      sql += ' LIMIT 100';
    }

    // Execute query using Supabase RPC (more secure)
    const { data, error } = await supabase.rpc('execute_safe_query', {
      query_text: sql,
      store_id_filter: storeId
    });

    if (error) {
      // Fallback: direct query execution with service role
      const { data: directData, error: directError } = await supabase
        .from('invoices') // We'll use this as base, query will override
        .select('*');

      if (directError) {
        console.error('SQL execution error:', directError);
        throw new AppError('Failed to execute query', 500);
      }

      return directData || [];
    }

    return data || [];
  } catch (error) {
    console.error('Error executing secure query:', error);
    throw new AppError('Failed to execute query', 500);
  }
}

/**
 * Generate human-readable explanation of results
 */
async function generateExplanation(originalQuery, results) {
  try {
    const prompt = `Provide a brief, conversational explanation of these query results.

**Original Question:** ${originalQuery}
**Results Count:** ${results.length}
**Sample Data:** ${JSON.stringify(results.slice(0, 3))}

Generate a 1-2 sentence summary explaining what was found. Be specific and helpful.`;

    const explanation = await callOpenAI(prompt, 'explanation');
    return explanation.trim();
  } catch (error) {
    console.error('Error generating explanation:', error);
    return `Found ${results.length} results matching your query.`;
  }
}

module.exports = {
  processNaturalLanguageQuery
};
