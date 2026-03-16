/**
 * Smart Subscription Upgrade Suggestions
 * Recommends subscription upgrades based on usage patterns
 */

const { supabase, executeQuery } = require('../config/supabase');
const { logAIActivity } = require('./aiLogger');

/**
 * Generate subscription upgrade suggestions
 * @param {string} storeId - Store UUID
 * @returns {object} Upgrade suggestion or null
 */
async function generateUpgradeSuggestion(storeId, userId) {
  try {
    // Fetch current subscription
    const subscription = await executeQuery(() =>
      supabase
        .from('subscriptions')
        .select('*')
        .eq('store_id', storeId)
        .maybeSingle()
    );

    if (!subscription) {
      return null; // No subscription
    }

    // Don't suggest upgrade if already on highest plan
    if (subscription.plan_type === 'pro') {
      return null;
    }

    // Fetch usage data (last 30 days)
    const daysBack = 30;
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - daysBack);

    const [invoices, customers, payments] = await Promise.all([
      executeQuery(() =>
        supabase
          .from('invoices')
          .select('*')
          .eq('store_id', storeId)
          .gte('created_at', startDate.toISOString())
      ),
      executeQuery(() =>
        supabase
          .from('customers')
          .select('*')
          .eq('store_id', storeId)
      ),
      executeQuery(() =>
        supabase
          .from('payments')
          .select('*')
          .eq('store_id', storeId)
          .eq('status', 'paid')
          .gte('created_at', startDate.toISOString())
      )
    ]);

    // Calculate metrics
    const totalRevenue = payments.reduce((sum, p) => sum + parseFloat(p.amount || 0), 0);
    const invoiceCount = invoices.length;
    const customerCount = customers.length;

    // Calculate revenue growth
    const previousPeriodStart = new Date(startDate);
    previousPeriodStart.setDate(previousPeriodStart.getDate() - 30);

    const previousPayments = await executeQuery(() =>
      supabase
        .from('payments')
        .select('amount')
        .eq('store_id', storeId)
        .eq('status', 'paid')
        .gte('created_at', previousPeriodStart.toISOString())
        .lt('created_at', startDate.toISOString())
    );

    const previousRevenue = previousPayments.reduce((sum, p) => sum + parseFloat(p.amount || 0), 0);
    const revenueGrowth = previousRevenue > 0 ? ((totalRevenue - previousRevenue) / previousRevenue) * 100 : 0;

    // Decision logic for upgrade suggestion
    const suggestion = evaluateUpgradeNeed(
      subscription.plan_type,
      totalRevenue,
      invoiceCount,
      customerCount,
      revenueGrowth
    );

    if (suggestion) {
      // Log AI activity
      await logAIActivity(
        storeId,
        userId,
        'upgrade_suggestion',
        {
          currentPlan: subscription.plan_type,
          totalRevenue,
          invoiceCount,
          customerCount,
          revenueGrowth
        },
        suggestion
      );
    }

    return suggestion;
  } catch (error) {
    console.error('Error generating upgrade suggestion:', error);
    return null;
  }
}

/**
 * Evaluate if upgrade is recommended
 */
function evaluateUpgradeNeed(currentPlan, totalRevenue, invoiceCount, customerCount, revenueGrowth) {
  // Define plan thresholds
  const thresholds = {
    free: {
      revenue: 25000,
      invoices: 50,
      customers: 30,
      growth: 50
    },
    medium: {
      revenue: 100000,
      invoices: 200,
      customers: 100,
      growth: 100
    }
  };

  let shouldUpgrade = false;
  let reasons = [];
  let recommendedPlan = currentPlan;

  if (currentPlan === 'free') {
    const threshold = thresholds.free;
    
    if (totalRevenue > threshold.revenue) {
      shouldUpgrade = true;
      reasons.push(`Monthly revenue (₹${totalRevenue.toFixed(2)}) exceeds free plan limit`);
    }
    
    if (invoiceCount > threshold.invoices) {
      shouldUpgrade = true;
      reasons.push(`Invoice volume (${invoiceCount}) exceeds free plan capacity`);
    }
    
    if (customerCount > threshold.customers) {
      shouldUpgrade = true;
      reasons.push(`Customer base (${customerCount}) has outgrown free plan`);
    }
    
    if (revenueGrowth > threshold.growth) {
      shouldUpgrade = true;
      reasons.push(`Strong growth rate (${revenueGrowth.toFixed(1)}%) indicates scaling needs`);
    }

    if (shouldUpgrade) {
      recommendedPlan = 'medium';
    }
  } else if (currentPlan === 'medium') {
    const threshold = thresholds.medium;
    
    if (totalRevenue > threshold.revenue) {
      shouldUpgrade = true;
      reasons.push(`Monthly revenue (₹${totalRevenue.toFixed(2)}) is ready for Pro features`);
    }
    
    if (invoiceCount > threshold.invoices) {
      shouldUpgrade = true;
      reasons.push(`High invoice volume (${invoiceCount}) benefits from Pro plan automation`);
    }
    
    if (customerCount > threshold.customers) {
      shouldUpgrade = true;
      reasons.push(`Large customer base (${customerCount}) needs Pro plan features`);
    }
    
    if (revenueGrowth > threshold.growth) {
      shouldUpgrade = true;
      reasons.push(`Exceptional growth (${revenueGrowth.toFixed(1)}%) warrants Pro investment`);
    }

    if (shouldUpgrade) {
      recommendedPlan = 'pro';
    }
  }

  if (!shouldUpgrade) {
    return null;
  }

  // Generate benefits list
  const benefits = getPlanBenefits(recommendedPlan);

  return {
    currentPlan,
    recommendedPlan,
    confidence: reasons.length >= 2 ? 'high' : 'medium',
    reasons,
    benefits,
    metrics: {
      totalRevenue: totalRevenue.toFixed(2),
      invoiceCount,
      customerCount,
      revenueGrowth: revenueGrowth.toFixed(1)
    },
    message: `Based on your growth metrics, upgrading to ${recommendedPlan.toUpperCase()} plan is recommended.`
  };
}

/**
 * Get benefits for a plan
 */
function getPlanBenefits(plan) {
  const planBenefits = {
    medium: [
      'Unlimited invoices and customers',
      'Advanced reporting and analytics',
      'Priority email support',
      'Custom invoice templates',
      'Payment reminders'
    ],
    pro: [
      'All Medium plan features',
      'AI-powered insights and forecasting',
      'Multi-user access',
      '24/7 priority support',
      'Custom integrations',
      'Advanced automation',
      'Dedicated account manager'
    ]
  };

  return planBenefits[plan] || [];
}

module.exports = {
  generateUpgradeSuggestion
};
