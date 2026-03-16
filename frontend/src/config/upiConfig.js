/**
 * UPI Payment Configuration
 * 
 * Update these values with your actual UPI payment details.
 * This configuration is used for generating dynamic QR codes across the application.
 * 
 * IMPORTANT: 
 * - Replace 'merchant@paytm' with your actual UPI ID
 * - Replace 'Your Store Name' with your actual merchant/business name
 * - The amount will be automatically set based on the selected plan
 */

export const UPI_CONFIG = {
  // Your UPI ID (e.g., yourname@paytm, yourname@upi, etc.)
  upiId: 'parthikchadotara-1@okicici',
  
  // Your merchant/business name (will appear in UPI apps)
  merchantName: 'Your Store Name',
  
  // Currency (INR for Indian Rupees)
  currency: 'INR'
};

/**
 * Plan Pricing Configuration
 * These amounts will be used in the QR code generation
 */
export const PLAN_AMOUNTS = {
  medium: 1,  // ₹1 per month
  pro: 3      // ₹3 per month
};

/**
 * Generate UPI Payment URL
 * @param {string} planId - Plan identifier ('medium' or 'pro')
 * @returns {string} UPI payment URL
 */
export const generateUpiPaymentUrl = (planId) => {
  const amount = PLAN_AMOUNTS[planId] || 0;
  return `upi://pay?pa=${UPI_CONFIG.upiId}&pn=${encodeURIComponent(UPI_CONFIG.merchantName)}&am=${amount}&cu=${UPI_CONFIG.currency}`;
};
