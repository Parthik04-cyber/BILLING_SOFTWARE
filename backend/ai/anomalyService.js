/**
 * AI Anomaly Detection Service
 * Detects unusual patterns in business data
 */

const { supabase, executeQuery } = require('../config/supabase');
const { logAIActivity } = require('./aiLogger');

/**
 * Detect anomalies in store data
 * @param {string} storeId - Store UUID
 * @returns {array} List of detected anomalies
 */
async function detectAnomalies(storeId, userId) {
  try {
    const anomalies = [];

    // Fetch recent data (last 90 days)
    const daysBack = 90;
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - daysBack);

    // Fetch invoices and payments
    const [invoices, payments] = await Promise.all([
      executeQuery(() =>
        supabase
          .from('invoices')
          .select('*')
          .eq('store_id', storeId)
          .gte('created_at', startDate.toISOString())
      ),
      executeQuery(() =>
        supabase
          .from('payments')
          .select('*')
          .eq('store_id', storeId)
          .gte('created_at', startDate.toISOString())
      )
    ]);

    // Run anomaly detection algorithms
    anomalies.push(...detectRevenueSpikesDips(payments));
    anomalies.push(...detectDuplicateInvoices(invoices));
    anomalies.push(...detectUnusualAmounts(invoices));
    anomalies.push(...detectPaymentFailureSpike(payments));
    anomalies.push(...detectInvoiceFrequencyAnomaly(invoices));

    // Sort by severity
    const sortedAnomalies = anomalies.sort((a, b) => {
      const severityOrder = { critical: 0, high: 1, medium: 2, low: 3 };
      return severityOrder[a.severity] - severityOrder[b.severity];
    });

    // Log AI activity
    await logAIActivity(
      storeId,
      userId,
      'anomaly',
      { invoiceCount: invoices.length, paymentCount: payments.length },
      { anomalyCount: sortedAnomalies.length, anomalies: sortedAnomalies }
    );

    return sortedAnomalies;
  } catch (error) {
    console.error('Error detecting anomalies:', error);
    throw error;
  }
}

/**
 * Detect sudden revenue spikes or dips
 */
function detectRevenueSpikesDips(payments) {
  const anomalies = [];

  // Group payments by week
  const weeklyRevenue = {};
  payments
    .filter(p => p.status === 'paid')
    .forEach(payment => {
      const date = new Date(payment.created_at);
      const weekKey = getWeekKey(date);
      weeklyRevenue[weekKey] = (weeklyRevenue[weekKey] || 0) + parseFloat(payment.amount);
    });

  const revenues = Object.values(weeklyRevenue);
  if (revenues.length < 4) return anomalies; // Not enough data

  // Calculate mean and standard deviation
  const mean = revenues.reduce((a, b) => a + b, 0) / revenues.length;
  const variance = revenues.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / revenues.length;
  const stdDev = Math.sqrt(variance);

  // Check last week for anomalies
  const weeks = Object.keys(weeklyRevenue).sort();
  const lastWeek = weeks[weeks.length - 1];
  const lastWeekRevenue = weeklyRevenue[lastWeek];

  // Spike: more than 2 standard deviations above mean
  if (lastWeekRevenue > mean + 2 * stdDev) {
    anomalies.push({
      type: 'Revenue Spike',
      severity: 'medium',
      date: lastWeek,
      description: `Revenue this week (₹${lastWeekRevenue.toFixed(2)}) is significantly higher than average (₹${mean.toFixed(2)})`,
      impact: 'positive',
      recommendation: 'Investigate what drove this increase to replicate success'
    });
  }

  // Dip: more than 1.5 standard deviations below mean
  if (lastWeekRevenue < mean - 1.5 * stdDev) {
    anomalies.push({
      type: 'Revenue Dip',
      severity: 'high',
      date: lastWeek,
      description: `Revenue this week (₹${lastWeekRevenue.toFixed(2)}) is significantly lower than average (₹${mean.toFixed(2)})`,
      impact: 'negative',
      recommendation: 'Review recent operations to identify potential issues'
    });
  }

  return anomalies;
}

/**
 * Detect duplicate invoices (same customer, similar amount, close dates)
 */
function detectDuplicateInvoices(invoices) {
  const anomalies = [];
  const seen = new Map();

  invoices.forEach(invoice => {
    const key = `${invoice.customer_id}-${Math.round(invoice.total_amount)}`;
    const existing = seen.get(key);

    if (existing) {
      const daysDiff = Math.abs(
        (new Date(invoice.created_at) - new Date(existing.created_at)) / (1000 * 60 * 60 * 24)
      );

      if (daysDiff < 7) {
        anomalies.push({
          type: 'Potential Duplicate Invoice',
          severity: 'medium',
          date: invoice.created_at,
          description: `Invoice ${invoice.invoice_number} may be a duplicate of ${existing.invoice_number}`,
          impact: 'neutral',
          recommendation: 'Review these invoices to ensure no billing errors',
          metadata: {
            invoice1: invoice.invoice_number,
            invoice2: existing.invoice_number
          }
        });
      }
    }

    seen.set(key, invoice);
  });

  return anomalies.slice(0, 5); // Limit to 5 duplicates
}

/**
 * Detect unusual transaction amounts
 */
function detectUnusualAmounts(invoices) {
  const anomalies = [];

  if (invoices.length < 10) return anomalies;

  const amounts = invoices.map(i => parseFloat(i.total_amount));
  const mean = amounts.reduce((a, b) => a + b, 0) / amounts.length;
  const variance = amounts.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / amounts.length;
  const stdDev = Math.sqrt(variance);

  // Check recent invoices for unusual amounts
  const recentInvoices = invoices.slice(0, 10);
  recentInvoices.forEach(invoice => {
    const amount = parseFloat(invoice.total_amount);
    
    if (amount > mean + 3 * stdDev) {
      anomalies.push({
        type: 'Unusually High Invoice Amount',
        severity: 'low',
        date: invoice.created_at,
        description: `Invoice ${invoice.invoice_number} amount (₹${amount.toFixed(2)}) is much higher than average (₹${mean.toFixed(2)})`,
        impact: 'neutral',
        recommendation: 'Verify this is a legitimate large transaction'
      });
    }
  });

  return anomalies;
}

/**
 * Detect spike in payment failures
 */
function detectPaymentFailureSpike(payments) {
  const anomalies = [];

  // Group by week
  const weeklyFailures = {};
  const weeklyTotal = {};

  payments.forEach(payment => {
    const date = new Date(payment.created_at);
    const weekKey = getWeekKey(date);
    
    weeklyTotal[weekKey] = (weeklyTotal[weekKey] || 0) + 1;
    if (payment.status === 'failed') {
      weeklyFailures[weekKey] = (weeklyFailures[weekKey] || 0) + 1;
    }
  });

  const weeks = Object.keys(weeklyTotal).sort();
  if (weeks.length < 2) return anomalies;

  const lastWeek = weeks[weeks.length - 1];
  const failureRate = (weeklyFailures[lastWeek] || 0) / weeklyTotal[lastWeek];

  // Alert if failure rate exceeds 15%
  if (failureRate > 0.15) {
    anomalies.push({
      type: 'High Payment Failure Rate',
      severity: 'high',
      date: lastWeek,
      description: `${(failureRate * 100).toFixed(1)}% of payments failed this week`,
      impact: 'negative',
      recommendation: 'Check payment gateway integration and customer payment methods'
    });
  }

  return anomalies;
}

/**
 * Detect unusual invoice creation frequency
 */
function detectInvoiceFrequencyAnomaly(invoices) {
  const anomalies = [];

  // Group by day
  const dailyCounts = {};
  invoices.forEach(invoice => {
    const date = new Date(invoice.created_at).toISOString().split('T')[0];
    dailyCounts[date] = (dailyCounts[date] || 0) + 1;
  });

  const counts = Object.values(dailyCounts);
  if (counts.length < 14) return anomalies;

  const mean = counts.reduce((a, b) => a + b, 0) / counts.length;
  
  // Check last 3 days
  const dates = Object.keys(dailyCounts).sort();
  const recentDates = dates.slice(-3);

  recentDates.forEach(date => {
    const count = dailyCounts[date];
    
    if (count > mean * 3) {
      anomalies.push({
        type: 'Unusual Invoice Volume',
        severity: 'low',
        date,
        description: `${count} invoices created (${(count / mean).toFixed(1)}x normal volume)`,
        impact: 'neutral',
        recommendation: 'High activity day - ensure all invoices are accurate'
      });
    }
  });

  return anomalies;
}

/**
 * Helper: Get week key for grouping
 */
function getWeekKey(date) {
  const year = date.getFullYear();
  const week = getWeekNumber(date);
  return `${year}-W${week.toString().padStart(2, '0')}`;
}

/**
 * Helper: Get ISO week number
 */
function getWeekNumber(date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
}

module.exports = {
  detectAnomalies
};
