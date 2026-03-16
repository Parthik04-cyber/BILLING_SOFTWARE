const { supabase, executeQuery } = require('../config/supabase');
const { ValidationError, NotFoundError } = require('../utils/errors');
const { 
  sendPaymentSubmittedEmail, 
  sendStoreActivationEmail, 
  sendPaymentRejectedEmail 
} = require('../utils/mailer');
const { generatePaymentApprovalLink } = require('../utils/approvalToken');

/**
 * Submit manual payment with transaction ID
 * @param {Object} data - Payment submission data
 * @param {UUID} data.storeId - Store ID
 * @param {string} data.transactionId - UPI Transaction ID
 * @param {string} data.plan - Selected plan (free/medium/pro)
 * @param {number} data.amount - Payment amount
 * @returns {Promise<Object>} - Created payment record
 */
const submitManualPayment = async ({ storeId, transactionId, plan, amount, ownerEmail, storeName }) => {
  if (!storeId || !transactionId || !plan || !amount) {
    throw new ValidationError('Missing required payment fields');
  }

  // Check if transaction ID already used
  const existingPayment = await executeQuery(() =>
    supabase
      .from('payments')
      .select('*')
      .eq('razorpay_payment_id', transactionId)
      .maybeSingle()
  );

  if (existingPayment) {
    throw new ValidationError('This transaction ID has already been submitted');
  }

  // Get store details
  const store = await executeQuery(() =>
    supabase
      .from('stores')
      .select('*')
      .eq('id', storeId)
      .single()
  );

  if (!store) {
    throw new NotFoundError('Store not found');
  }

  // Create payment record with pending status
  const payment = await executeQuery(() =>
    supabase
      .from('payments')
      .insert({
        store_id: storeId,
        amount: amount,
        currency: 'INR',
        status: 'pending',
        gateway: 'manual_upi',
        razorpay_payment_id: transactionId, // Using this field for transaction ID
        raw_event: {
          plan,
          submitted_at: new Date().toISOString(),
          method: 'manual_verification'
        }
      })
      .select()
      .single()
  );

  // Generate approval/rejection links
  const baseUrl = process.env.PUBLIC_API_BASE_URL || 'http://localhost:5000';
  const approveLink = generatePaymentApprovalLink(transactionId, 'approve', baseUrl);
  const rejectLink = generatePaymentApprovalLink(transactionId, 'reject', baseUrl);

  // Send email to admin
  try {
    await sendPaymentSubmittedEmail(
      {
        store_name: storeName || store.name,
        owner_email: ownerEmail,
        plan,
        amount,
        transaction_id: transactionId
      },
      {
        approve: approveLink,
        reject: rejectLink
      }
    );
  } catch (error) {
    console.error('Failed to send payment submission email:', error.message);
    // Don't fail payment submission if email fails
  }

  return {
    success: true,
    payment,
    message: 'Payment submitted successfully. Awaiting admin approval.'
  };
};

/**
 * Approve payment and activate store
 * @param {string} transactionId - Transaction ID
 * @returns {Promise<Object>} - Updated payment and store
 */
const approvePayment = async (transactionId) => {
  // Find payment by transaction ID
  const payment = await executeQuery(() =>
    supabase
      .from('payments')
      .select('*')
      .eq('razorpay_payment_id', transactionId)
      .single()
  );

  if (!payment) {
    throw new NotFoundError('Payment not found');
  }

  if (payment.status === 'paid') {
    throw new ValidationError('Payment already approved');
  }

  // Update payment status to paid
  const updatedPayment = await executeQuery(() =>
    supabase
      .from('payments')
      .update({
        status: 'paid',
        captured_at: new Date().toISOString()
      })
      .eq('id', payment.id)
      .select()
      .single()
  );

  // Get store details
  const store = await executeQuery(() =>
    supabase
      .from('stores')
      .select('*, users!stores_owner_id_fkey(email)')
      .eq('id', payment.store_id)
      .single()
  );

  // Update store status to active/approved
  const updatedStore = await executeQuery(() =>
    supabase
      .from('stores')
      .update({
        status: 'approved',
        approval_status: 'approved',
        is_active: true
      })
      .eq('id', payment.store_id)
      .select()
      .single()
  );

  // Update subscription if exists
  await executeQuery(() =>
    supabase
      .from('subscriptions')
      .update({
        approval_status: 'approved',
        is_active: true,
        payment_status: 'paid'
      })
      .eq('store_id', payment.store_id)
  );

  // Send activation email to store owner
  try {
    const ownerEmail = store.users?.email || store.owner_email;
    const plan = payment.raw_event?.plan || 'standard';
    
    await sendStoreActivationEmail({
      store_name: store.name,
      owner_email: ownerEmail,
      plan
    });
  } catch (error) {
    console.error('Failed to send activation email:', error.message);
  }

  return {
    success: true,
    payment: updatedPayment,
    store: updatedStore,
    message: 'Payment approved and store activated successfully'
  };
};

/**
 * Reject payment
 * @param {string} transactionId - Transaction ID
 * @param {string} reason - Rejection reason
 * @returns {Promise<Object>} - Updated payment
 */
const rejectPayment = async (transactionId, reason = 'Payment verification failed') => {
  // Find payment by transaction ID
  const payment = await executeQuery(() =>
    supabase
      .from('payments')
      .select('*')
      .eq('razorpay_payment_id', transactionId)
      .single()
  );

  if (!payment) {
    throw new NotFoundError('Payment not found');
  }

  if (payment.status === 'failed') {
    throw new ValidationError('Payment already rejected');
  }

  // Update payment status to failed
  const updatedPayment = await executeQuery(() =>
    supabase
      .from('payments')
      .update({
        status: 'failed',
        raw_event: {
          ...payment.raw_event,
          rejection_reason: reason,
          rejected_at: new Date().toISOString()
        }
      })
      .eq('id', payment.id)
      .select()
      .single()
  );

  // Get store details
  const store = await executeQuery(() =>
    supabase
      .from('stores')
      .select('*, users!stores_owner_id_fkey(email)')
      .eq('id', payment.store_id)
      .single()
  );

  // Send rejection email to store owner
  try {
    const ownerEmail = store.users?.email || store.owner_email;
    
    await sendPaymentRejectedEmail({
      store_name: store.name,
      owner_email: ownerEmail,
      transaction_id: transactionId,
      admin_reason: reason
    });
  } catch (error) {
    console.error('Failed to send rejection email:', error.message);
  }

  return {
    success: true,
    payment: updatedPayment,
    message: 'Payment rejected successfully'
  };
};

/**
 * Get payment status by transaction ID
 * @param {string} transactionId - Transaction ID
 * @returns {Promise<Object>} - Payment record
 */
const getPaymentByTransactionId = async (transactionId) => {
  const payment = await executeQuery(() =>
    supabase
      .from('payments')
      .select('*')
      .eq('razorpay_payment_id', transactionId)
      .maybeSingle()
  );

  return payment;
};

module.exports = {
  submitManualPayment,
  approvePayment,
  rejectPayment,
  getPaymentByTransactionId
};
