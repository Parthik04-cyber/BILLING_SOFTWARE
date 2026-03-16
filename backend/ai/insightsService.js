/**
 * AI Business Insights Engine
 * Generates automated operational and financial insights using store-level data
 */

const { supabase, executeQuery } = require('../config/supabase');
const { logAIActivity } = require('./aiLogger');
const { callOpenAI } = require('./llmService');

/**
 * Generate business insights for a store
 * @param {string} storeId - The store UUID
 * @returns {object} Insights with summary, alerts, and recommendations
 */
async function generateBusinessInsights(storeId, userId) {
  try {
    // Fetch data from last 60-90 days
    const daysBack = 90;
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - daysBack);

    // Fetch invoices data
    const invoices = await executeQuery(() =>
      supabase
        .from('invoices')
        .select('*')
        .eq('store_id', storeId)
        .gte('created_at', startDate.toISOString())
        .order('created_at', { ascending: false })
    );

    // Fetch payments data
    const payments = await executeQuery(() =>
      supabase
        .from('payments')
        .select('*')
        .eq('store_id', storeId)
        .gte('created_at', startDate.toISOString())
        .order('created_at', { ascending: false })
    );

    // Fetch customers data
    const customers = await executeQuery(() =>
      supabase
        .from('customers')
        .select('*')
        .eq('store_id', storeId)
        .order('created_at', { ascending: false })
    );

    // Fetch subscription data
    const subscription = await executeQuery(() =>
      supabase
        .from('subscriptions')
        .select('*')
        .eq('store_id', storeId)
        .maybeSingle()
    );

    // Calculate key metrics
    const metrics = calculateMetrics(invoices, payments, customers, subscription);

    // Prepare structured data for LLM
    const contextData = {
      timeframe: `Last ${daysBack} days`,
      totalRevenue: metrics.totalRevenue,
      invoiceCount: metrics.invoiceCount,
      paidInvoices: metrics.paidInvoices,
      unpaidInvoices: metrics.unpaidInvoices,
      paymentSuccessRate: metrics.paymentSuccessRate,
      topCustomers: metrics.topCustomers,
      averageInvoiceValue: metrics.averageInvoiceValue,
      revenueGrowth: metrics.revenueGrowth,
      customerCount: metrics.customerCount,
      subscriptionPlan: subscription?.plan_type || 'none',
      subscriptionStatus: subscription?.status || 'none'
    };

    // Generate insights using LLM
    const prompt = buildInsightsPrompt(contextData);
    const llmResponse = await callOpenAI(prompt, 'insights');

    // Parse LLM response
    const insights = parseInsightsResponse(llmResponse);

    // Log AI activity
    await logAIActivity(
      storeId,
      userId,
      'insights',
      contextData,
      insights
    );

    return insights;
  } catch (error) {
    console.error('Error generating business insights:', error);
    throw error;
  }
}

/**
 * Calculate key business metrics
 */
function calculateMetrics(invoices, payments, customers, subscription) {
  const totalRevenue = payments
    .filter(p => p.status === 'paid')
    .reduce((sum, p) => sum + parseFloat(p.amount || 0), 0);

  const paidInvoices = invoices.filter(i => i.payment_status === 'paid').length;
  const unpaidInvoices = invoices.filter(i => i.payment_status === 'unpaid').length;
  
  const paymentSuccessRate = invoices.length > 0
    ? ((paidInvoices / invoices.length) * 100).toFixed(2)
    : 0;

  // Calculate revenue by customer
  const revenueByCustomer = {};
  invoices.forEach(invoice => {
    if (invoice.payment_status === 'paid') {
      revenueByCustomer[invoice.customer_id] = 
        (revenueByCustomer[invoice.customer_id] || 0) + parseFloat(invoice.total_amount || 0);
    }
  });

  // Get top 5 customers
  const topCustomers = Object.entries(revenueByCustomer)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([customerId, revenue]) => {
      const customer = customers.find(c => c.id === customerId);
      return {
        name: customer?.name || 'Unknown',
        revenue: revenue.toFixed(2)
      };
    });

  const averageInvoiceValue = invoices.length > 0
    ? (totalRevenue / invoices.length).toFixed(2)
    : 0;

  // Calculate revenue growth (comparing first and second half of period)
  const midpoint = Math.floor(invoices.length / 2);
  const firstHalf = invoices.slice(midpoint);
  const secondHalf = invoices.slice(0, midpoint);
  
  const firstHalfRevenue = firstHalf
    .filter(i => i.payment_status === 'paid')
    .reduce((sum, i) => sum + parseFloat(i.total_amount || 0), 0);
  
  const secondHalfRevenue = secondHalf
    .filter(i => i.payment_status === 'paid')
    .reduce((sum, i) => sum + parseFloat(i.total_amount || 0), 0);

  const revenueGrowth = firstHalfRevenue > 0
    ? (((secondHalfRevenue - firstHalfRevenue) / firstHalfRevenue) * 100).toFixed(2)
    : 0;

  return {
    totalRevenue: totalRevenue.toFixed(2),
    invoiceCount: invoices.length,
    paidInvoices,
    unpaidInvoices,
    paymentSuccessRate,
    topCustomers,
    averageInvoiceValue,
    revenueGrowth,
    customerCount: customers.length
  };
}

/**
 * Build prompt for LLM
 */
function buildInsightsPrompt(contextData) {
  return `You are a business intelligence AI assistant. Analyze the following business data and provide actionable insights.

**Business Data (${contextData.timeframe}):**
- Total Revenue: ₹${contextData.totalRevenue}
- Total Invoices: ${contextData.invoiceCount}
- Paid Invoices: ${contextData.paidInvoices}
- Unpaid Invoices: ${contextData.unpaidInvoices}
- Payment Success Rate: ${contextData.paymentSuccessRate}%
- Average Invoice Value: ₹${contextData.averageInvoiceValue}
- Revenue Growth: ${contextData.revenueGrowth}%
- Total Customers: ${contextData.customerCount}
- Subscription Plan: ${contextData.subscriptionPlan}
- Top 5 Customers: ${JSON.stringify(contextData.topCustomers)}

**Task:** Generate a structured business insights report with:
1. A concise executive summary (2-3 sentences)
2. Key alerts or warnings (if any concerning trends)
3. 3-5 actionable recommendations

**Output Format (JSON):**
{
  "summary": "Brief executive summary of business health",
  "alerts": [
    {
      "type": "warning|info|critical",
      "message": "Alert description"
    }
  ],
  "recommendations": [
    {
      "priority": "high|medium|low",
      "title": "Recommendation title",
      "description": "Detailed recommendation",
      "expectedImpact": "Expected impact description"
    }
  ]
}

**Guidelines:**
- Be specific and data-driven
- Focus on actionable insights
- Highlight concerning trends
- Suggest growth opportunities
- Keep it concise and professional
`;
}

/**
 * Parse LLM response into structured format
 */
function parseInsightsResponse(llmResponse) {
  try {
    // Try to extract JSON from response
    const jsonMatch = llmResponse.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }

    // Fallback: create basic structure
    return {
      summary: llmResponse.substring(0, 300),
      alerts: [],
      recommendations: []
    };
  } catch (error) {
    console.error('Error parsing LLM response:', error);
    return {
      summary: 'Unable to generate insights at this time.',
      alerts: [],
      recommendations: []
    };
  }
}

module.exports = {
  generateBusinessInsights
};
