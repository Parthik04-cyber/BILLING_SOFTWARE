import { PLAN_AMOUNTS } from '../config/upiConfig';

export const YEARLY_DISCOUNT = 0.03;

const PRICING = {
  medium: {
    monthly: PLAN_AMOUNTS.medium,
    yearly: Math.round(PLAN_AMOUNTS.medium * 12 * (1 - YEARLY_DISCOUNT))
  },
  pro: {
    monthly: PLAN_AMOUNTS.pro,
    yearly: Math.round(PLAN_AMOUNTS.pro * 12 * (1 - YEARLY_DISCOUNT))
  }
};

const PLAN_BLUEPRINTS = [
  {
    id: 'free',
    name: 'Free',
    description: 'Perfect for exploring the platform before you commit.',
    badge: null,
    highlight: false,
    isDark: true,
    summary: [
      { label: 'Store access', value: 'Trial workspace with read-only views' },
      { label: 'Product handling', value: 'Catalog preview only' },
      { label: 'Billing features', value: 'No invoice creation or GST billing' },
      { label: 'Reports & analytics', value: 'Preview-level dashboard insights' },
      { label: 'Customer management', value: 'Customer list view only' },
      { label: 'Support level', value: 'Self-serve onboarding' }
    ],
    features: [
      { name: 'Read-only dashboard access', included: true },
      { name: 'View products and customers', included: true },
      { name: 'Reports preview', included: true },
      { name: 'No add, edit, or delete actions', included: false },
      { name: 'No invoice generation', included: false },
      { name: 'No GST billing tools', included: false },
      { name: 'No export options', included: false },
      { name: 'No multi-user access', included: false }
    ],
    landingCta: 'Start Free Trial'
  },
  {
    id: 'medium',
    name: 'Medium',
    description: 'For small and growing stores that need day-to-day billing operations.',
    badge: null,
    highlight: false,
    isDark: false,
    summary: [
      { label: 'Store access', value: 'Full store operations' },
      { label: 'Product handling', value: 'Full product management' },
      { label: 'Billing features', value: 'GST invoices, PDF export, partial payments' },
      { label: 'Reports & analytics', value: 'Standard sales and billing reports' },
      { label: 'Customer management', value: 'Full customer records and history' },
      { label: 'Support level', value: 'Email support' }
    ],
    features: [
      { name: 'GST billing', included: true },
      { name: 'Customer management', included: true },
      { name: 'Product management', included: true },
      { name: 'Basic reports', included: true },
      { name: 'PDF export', included: true },
      { name: 'Partial payments', included: true },
      { name: 'Limited invoices (1000/month)', included: true },
      { name: 'Email support', included: true },
      { name: 'No AI insights', included: false },
      { name: 'No advanced analytics suite', included: false }
    ],
    landingCta: 'Choose Medium'
  },
  {
    id: 'pro',
    name: 'Pro',
    description: 'For scaling businesses that need unlimited billing and deeper insights.',
    badge: 'Most Popular',
    highlight: true,
    isDark: false,
    summary: [
      { label: 'Store access', value: 'Full operations with team roles' },
      { label: 'Product handling', value: 'Advanced catalog workflows' },
      { label: 'Billing features', value: 'Unlimited invoices and advanced billing controls' },
      { label: 'Reports & analytics', value: 'Advanced analytics with AI insights' },
      { label: 'Customer management', value: 'Full records plus role-based collaboration' },
      { label: 'Support level', value: 'Priority support' }
    ],
    features: [
      { name: 'Everything in Medium', included: true },
      { name: 'Unlimited invoices', included: true },
      { name: 'Advanced analytics', included: true },
      { name: 'Multi-user roles (admin, manager, cashier)', included: true },
      { name: 'Auto backup', included: true },
      { name: 'Payment aging reports', included: true },
      { name: 'Priority support', included: true },
      { name: 'AI sales insights', included: true },
      { name: 'Advanced report export', included: true }
    ],
    landingCta: 'Choose Pro'
  }
];

export const getPlanAmount = (planId, billingCycle = 'monthly') => {
  if (planId === 'free') {
    return 0;
  }

  return PRICING[planId]?.[billingCycle] ?? 0;
};

export const getPlanCatalog = ({ billingCycle = 'monthly', currentPlanType = null } = {}) => {
  return PLAN_BLUEPRINTS.map((plan) => {
    const amount = getPlanAmount(plan.id, billingCycle);
    const isFree = plan.id === 'free';

    return {
      ...plan,
      price: isFree ? '₹0' : `₹${amount}`,
      cycle: isFree
        ? '/trial'
        : billingCycle === 'yearly'
          ? '/year (inclusive of GST)'
          : '/month (inclusive of GST)',
      button: isFree
        ? (currentPlanType === 'free' ? 'Current Plan' : 'Start Free Trial')
        : `Select ${plan.name}`,
      buttonDisabled: currentPlanType === plan.id
    };
  });
};