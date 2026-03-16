const nodemailer = require('nodemailer');

const smtpHost = process.env.SMTP_HOST;
const smtpPort = Number(process.env.SMTP_PORT || 0);
const smtpUser = process.env.SMTP_USER;
const smtpPass = process.env.SMTP_PASS;
const fromEmail = process.env.FROM_EMAIL || smtpUser;
const baseUrl = process.env.PUBLIC_INVOICE_BASE_URL;
const REQUIRED_ADMIN_NOTIFICATION_EMAIL = 'parthikchadotara@gmail.com';

const getAdminNotificationRecipients = () => {
  const recipients = [REQUIRED_ADMIN_NOTIFICATION_EMAIL];
  const configured = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  if (configured && configured !== REQUIRED_ADMIN_NOTIFICATION_EMAIL) {
    recipients.push(configured);
  }
  return recipients.join(', ');
};

let transporter;
if (smtpHost && smtpPort && smtpUser && smtpPass) {
  transporter = nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: smtpPort === 465,
    auth: {
      user: smtpUser,
      pass: smtpPass
    }
  });
}

function buildBody(invoice, downloadUrl) {
  const lines = [
    `Invoice: ${invoice.invoiceNumber}`,
    `Customer: ${invoice.customerName || ''}`,
    `Total: ₹${Number(invoice.total || 0).toFixed(2)}`
  ];
  if (invoice.dueDate) {
    lines.push(`Due Date: ${new Date(invoice.dueDate).toLocaleDateString()}`);
  }
  if (downloadUrl) {
    lines.push(`Download: ${downloadUrl}`);
  }
  return lines.join('\n');
}

async function sendInvoiceEmail(invoice, pdfBuffer) {
  if (!invoice?.customerEmail) {
    console.warn('sendInvoiceEmail skipped: customerEmail missing');
    return;
  }
  if (!transporter) {
    console.warn('sendInvoiceEmail skipped: SMTP not configured');
    return;
  }

  const downloadUrl = baseUrl ? `${baseUrl}/api/invoices/${invoice._id}/pdf` : '';
  const text = buildBody(invoice, downloadUrl);

  const mailOptions = {
    from: fromEmail,
    to: invoice.customerEmail,
    subject: `Invoice ${invoice.invoiceNumber}`,
    text,
    html: text.replace(/\n/g, '<br/>'),
    attachments: pdfBuffer
      ? [{ filename: `invoice-${invoice.invoiceNumber}.pdf`, content: pdfBuffer }]
      : []
  };

  try {
    await transporter.sendMail(mailOptions);
  } catch (err) {
    console.error('sendInvoiceEmail failed:', err.message);
  }
}

async function sendSubscriptionPaymentNotification(subscriptionRequest, paymentStatus, transactionId) {
  if (!transporter) {
    console.warn('sendSubscriptionPaymentNotification skipped: SMTP not configured');
    return;
  }

  const adminEmail = getAdminNotificationRecipients();
  const planTypeFormatted = subscriptionRequest.planType.charAt(0).toUpperCase() + subscriptionRequest.planType.slice(1);
  const billingCycleFormatted = subscriptionRequest.billingCycle.charAt(0).toUpperCase() + subscriptionRequest.billingCycle.slice(1);

  let subject = '';
  let htmlBody = '';

  if (paymentStatus === 'success') {
    subject = `New Subscription Payment - Pending Approval [${planTypeFormatted} Plan]`;
    htmlBody = `
      <h2>New Subscription Payment Received</h2>
      <p>A user has completed payment for a subscription upgrade.</p>
      <h3>Payment Details:</h3>
      <ul>
        <li><strong>User ID:</strong> ${subscriptionRequest.userId}</li>
        <li><strong>Plan:</strong> ${planTypeFormatted}</li>
        <li><strong>Billing Cycle:</strong> ${billingCycleFormatted}</li>
        <li><strong>Amount:</strong> ₹${Number(subscriptionRequest.amount || 0).toFixed(2)}</li>
        <li><strong>Transaction ID:</strong> ${transactionId || 'N/A'}</li>
        <li><strong>Payment Status:</strong> <span style="color: green; font-weight: bold;">Success</span></li>
        <li><strong>Received At:</strong> ${new Date().toLocaleString()}</li>
      </ul>
      <p><strong>Action Required:</strong> Please review and approve/reject this subscription request in the admin dashboard.</p>
      <p style="color: #666; font-size: 12px;">This is an automated notification. Do not reply to this email.</p>
    `;
  } else if (paymentStatus === 'failed') {
    subject = `Subscription Payment Failed [${planTypeFormatted} Plan]`;
    htmlBody = `
      <h2>Subscription Payment Failed</h2>
      <p>A user's subscription payment has failed.</p>
      <h3>Payment Details:</h3>
      <ul>
        <li><strong>User ID:</strong> ${subscriptionRequest.userId}</li>
        <li><strong>Plan:</strong> ${planTypeFormatted}</li>
        <li><strong>Billing Cycle:</strong> ${billingCycleFormatted}</li>
        <li><strong>Amount:</strong> ₹${Number(subscriptionRequest.amount || 0).toFixed(2)}</li>
        <li><strong>Transaction ID:</strong> ${transactionId || 'N/A'}</li>
        <li><strong>Payment Status:</strong> <span style="color: red; font-weight: bold;">Failed</span></li>
        <li><strong>Failed At:</strong> ${new Date().toLocaleString()}</li>
      </ul>
      <p>The user will need to retry the payment.</p>
      <p style="color: #666; font-size: 12px;">This is an automated notification. Do not reply to this email.</p>
    `;
  } else if (paymentStatus === 'pending') {
    subject = `Subscription Payment Pending Review [${planTypeFormatted} Plan]`;
    htmlBody = `
      <h2>Subscription Payment Pending</h2>
      <p>A user has initiated a subscription payment that requires manual review.</p>
      <h3>Payment Details:</h3>
      <ul>
        <li><strong>User ID:</strong> ${subscriptionRequest.userId}</li>
        <li><strong>Plan:</strong> ${planTypeFormatted}</li>
        <li><strong>Billing Cycle:</strong> ${billingCycleFormatted}</li>
        <li><strong>Amount:</strong> ₹${Number(subscriptionRequest.amount || 0).toFixed(2)}</li>
        <li><strong>Transaction ID:</strong> ${transactionId || 'N/A'}</li>
        <li><strong>Payment Status:</strong> <span style="color: orange; font-weight: bold;">Pending</span></li>
        <li><strong>Initiated At:</strong> ${new Date().toLocaleString()}</li>
      </ul>
      <p><strong>Action Required:</strong> Please review this payment in the admin dashboard and approve or reject the subscription request.</p>
      <p style="color: #666; font-size: 12px;">This is an automated notification. Do not reply to this email.</p>
    `;
  }

  const mailOptions = {
    from: fromEmail,
    to: adminEmail,
    subject: subject,
    html: htmlBody
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log(`Admin notification sent for subscription payment - Status: ${paymentStatus}`);
  } catch (err) {
    console.error('sendSubscriptionPaymentNotification failed:', err.message);
  }
}

/**
 * Send admin approval email with secure approve/reject links
 * @param {Object} subscription - Subscription object with payment details
 * @param {Object} store - Store object with store details
 * @param {Object} links - Object with approve and reject links
 * @param {string} links.approve - Approval link with token
 * @param {string} links.reject - Rejection link with token
 * @param {string} transactionId - Payment transaction ID
 */
async function sendStoreApprovalEmail(subscription, store, links, transactionId, paymentConfirmation = {}) {
  if (!transporter) {
    console.warn('sendStoreApprovalEmail skipped: SMTP not configured');
    return;
  }

  const adminEmail = getAdminNotificationRecipients();
  const planTypeFormatted = subscription.plan_type ? 
    subscription.plan_type.charAt(0).toUpperCase() + subscription.plan_type.slice(1) : 
    'Unknown';
  const billingCycleFormatted = subscription.billing_cycle ? 
    subscription.billing_cycle.charAt(0).toUpperCase() + subscription.billing_cycle.slice(1) : 
    'N/A';
  const hasScreenshot = Boolean(paymentConfirmation?.screenshotDataUrl);

  const htmlBody = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #333; border-bottom: 2px solid #007bff; padding-bottom: 10px;">
        🎉 New Store Subscription - Awaiting Your Approval
      </h2>

      <div style="background-color: #f8f9fa; padding: 15px; border-radius: 5px; margin: 20px 0;">
        <h3 style="color: #495057; margin-top: 0;">Store Information</h3>
        <table style="width: 100%; border-collapse: collapse;">
          <tr>
            <td style="padding: 8px; border-bottom: 1px solid #dee2e6;"><strong>Store Name:</strong></td>
            <td style="padding: 8px; border-bottom: 1px solid #dee2e6;">${store.name || 'N/A'}</td>
          </tr>
          <tr>
            <td style="padding: 8px; border-bottom: 1px solid #dee2e6;"><strong>Owner Email:</strong></td>
            <td style="padding: 8px; border-bottom: 1px solid #dee2e6;">${store.owner_email || 'N/A'}</td>
          </tr>
          <tr>
            <td style="padding: 8px; border-bottom: 1px solid #dee2e6;"><strong>Store ID:</strong></td>
            <td style="padding: 8px; border-bottom: 1px solid #dee2e6;"><code>${store.id || 'N/A'}</code></td>
          </tr>
        </table>
      </div>

      <div style="background-color: #e7f3ff; padding: 15px; border-radius: 5px; margin: 20px 0; border-left: 4px solid #007bff;">
        <h3 style="color: #004085; margin-top: 0;">💳 Payment Details</h3>
        <table style="width: 100%; border-collapse: collapse;">
          <tr>
            <td style="padding: 8px;"><strong>Submitted By:</strong></td>
            <td style="padding: 8px;">${paymentConfirmation?.name || 'N/A'}</td>
          </tr>
          <tr>
            <td style="padding: 8px;"><strong>User Email:</strong></td>
            <td style="padding: 8px;">${paymentConfirmation?.email || store.owner_email || 'N/A'}</td>
          </tr>
          <tr>
            <td style="padding: 8px;"><strong>Plan Type:</strong></td>
            <td style="padding: 8px;">${planTypeFormatted}</td>
          </tr>
          <tr>
            <td style="padding: 8px;"><strong>Billing Cycle:</strong></td>
            <td style="padding: 8px;">${billingCycleFormatted}</td>
          </tr>
          <tr>
            <td style="padding: 8px;"><strong>Amount Paid:</strong></td>
            <td style="padding: 8px;">₹${Number(subscription.amount || 0).toFixed(2)}</td>
          </tr>
          <tr>
            <td style="padding: 8px;"><strong>Transaction ID:</strong></td>
            <td style="padding: 8px;"><code>${transactionId || 'N/A'}</code></td>
          </tr>
          <tr>
            <td style="padding: 8px;"><strong>Payment Status:</strong></td>
            <td style="padding: 8px;"><span style="background-color: #28a745; color: white; padding: 2px 8px; border-radius: 3px;">✓ Verified</span></td>
          </tr>
          <tr>
            <td style="padding: 8px;"><strong>Payment Date:</strong></td>
            <td style="padding: 8px;">${new Date().toLocaleString()}</td>
          </tr>
        </table>
      </div>

      ${hasScreenshot ? `
      <div style="background-color: #f8f9fa; padding: 15px; border-radius: 5px; margin: 20px 0; border-left: 4px solid #6c757d;">
        <h3 style="color: #495057; margin-top: 0;">🖼️ Payment Screenshot</h3>
        <p style="margin-top: 0; color: #666;">Uploaded file: ${paymentConfirmation?.screenshotName || 'attachment'}</p>
        <img src="${paymentConfirmation.screenshotDataUrl}" alt="Payment Screenshot" style="max-width: 100%; border: 1px solid #dee2e6; border-radius: 6px;" />
      </div>
      ` : ''}

      <div style="margin: 30px 0;">
        <h3 style="color: #333;">📋 Action Required</h3>
        <p style="color: #666;">Please review the payment and store details above, then take one of the actions below:</p>
        
        <div style="display: flex; gap: 15px; margin: 20px 0;">
          <a href="${links.approve}" 
             style="display: inline-block; padding: 12px 30px; background-color: #28a745; color: white; text-decoration: none; border-radius: 5px; font-weight: bold; text-align: center; flex: 1;">
            ✅ Approve Store
          </a>
          <a href="${links.reject}" 
             style="display: inline-block; padding: 12px 30px; background-color: #dc3545; color: white; text-decoration: none; border-radius: 5px; font-weight: bold; text-align: center; flex: 1;">
            ❌ Reject Store
          </a>
        </div>
      </div>

      <div style="background-color: #fff3cd; padding: 15px; border-radius: 5px; margin: 20px 0; border-left: 4px solid #ffc107;">
        <p style="color: #856404; margin: 0;">
          <strong>⏰ Note:</strong> These approval links expire in 72 hours. If expired, the store owner can request re-approval through the dashboard.
        </p>
      </div>

      <div style="background-color: #f8f9fa; padding: 15px; border-radius: 5px; margin: 20px 0; font-size: 12px; color: #666;">
        <p style="margin: 0;">This is an automated notification from your Billing Software system. Do not reply to this email.</p>
        <p style="margin: 10px 0 0 0;">For support, contact your system administrator.</p>
      </div>
    </div>
  `;

  const mailOptions = {
    from: fromEmail,
    to: adminEmail,
    subject: `🔔 Store Approval Required - ${store.name || 'New Store'} (${planTypeFormatted} Plan)`,
    html: htmlBody
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log(`✅ Store approval email sent for subscription ID: ${subscription.id}`);
  } catch (err) {
    console.error('❌ sendStoreApprovalEmail failed:', err.message);
    throw err;
  }
}

async function sendSubscriptionDecisionEmail({
  toEmail,
  userName,
  planType,
  transactionId,
  status,
  reason
}) {
  if (!toEmail) {
    return;
  }
  if (!transporter) {
    console.warn('sendSubscriptionDecisionEmail skipped: SMTP not configured');
    return;
  }

  const normalizedStatus = status === 'approved' ? 'approved' : 'rejected';
  const planLabel = planType ? `${String(planType).charAt(0).toUpperCase()}${String(planType).slice(1)}` : 'Selected';
  const isApproved = normalizedStatus === 'approved';
  const subject = isApproved
    ? `Subscription Approved - ${planLabel} Plan`
    : `Subscription Rejected - ${planLabel} Plan`;

  const text = isApproved
    ? `Hello ${userName || 'User'},\n\nCongratulations! Your ${planLabel} subscription is now active.\n\nThank you for your payment.`
    : `Hello ${userName || 'User'},\n\nYour ${planLabel} subscription request was rejected.${reason ? `\nReason: ${reason}` : ''}`;

  await transporter.sendMail({
    from: fromEmail,
    to: toEmail,
    subject,
    text,
    html: text.replace(/\n/g, '<br/>')
  });
}

async function sendPaymentSuccessEmail({
  toEmail,
  userName,
  planType,
  activated = false
}) {
  if (!toEmail) {
    return;
  }
  if (!transporter) {
    console.warn('sendPaymentSuccessEmail skipped: SMTP not configured');
    return;
  }

  const planLabel = planType ? `${String(planType).charAt(0).toUpperCase()}${String(planType).slice(1)}` : 'Selected';
  const subject = activated
    ? `Subscription Active - ${planLabel} Plan`
    : `Payment Received - ${planLabel} Plan`;
  const text = activated
    ? `Hello ${userName || 'User'},\n\nCongratulations! Your ${planLabel} subscription is now active.\n\nThank you for your payment.`
    : `Hello ${userName || 'User'},\n\nCongratulations! Your payment for the ${planLabel} plan was received successfully.\n\nYour subscription will be activated after admin approval.`;

  await transporter.sendMail({
    from: fromEmail,
    to: toEmail,
    subject,
    text,
    html: text.replace(/\n/g, '<br/>')
  });
}

/**
 * Send admin email for newly registered store approval.
 * This workflow is independent from subscription-payment approval.
 */
async function sendStoreRegistrationApprovalEmail(store, owner, links) {
  if (!transporter) {
    console.warn('sendStoreRegistrationApprovalEmail skipped: SMTP not configured');
    return;
  }

  const adminEmail = getAdminNotificationRecipients();
  const storeName = store?.name || store?.store_name || 'New Store';
  const ownerEmail = owner?.email || store?.owner_email || 'N/A';
  const ownerName = owner?.username || ownerEmail;

  const htmlBody = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #333; border-bottom: 2px solid #0d6efd; padding-bottom: 10px;">
        New Store Registration Pending Approval
      </h2>

      <p>A new store account has been created and is waiting for admin action.</p>

      <div style="background-color: #f8f9fa; padding: 15px; border-radius: 5px; margin: 20px 0;">
        <h3 style="margin-top: 0; color: #495057;">Registration Details</h3>
        <table style="width: 100%; border-collapse: collapse;">
          <tr>
            <td style="padding: 8px; border-bottom: 1px solid #dee2e6;"><strong>Store Name:</strong></td>
            <td style="padding: 8px; border-bottom: 1px solid #dee2e6;">${storeName}</td>
          </tr>
          <tr>
            <td style="padding: 8px; border-bottom: 1px solid #dee2e6;"><strong>Store ID:</strong></td>
            <td style="padding: 8px; border-bottom: 1px solid #dee2e6;"><code>${store?.id || 'N/A'}</code></td>
          </tr>
          <tr>
            <td style="padding: 8px; border-bottom: 1px solid #dee2e6;"><strong>Owner:</strong></td>
            <td style="padding: 8px; border-bottom: 1px solid #dee2e6;">${ownerName}</td>
          </tr>
          <tr>
            <td style="padding: 8px; border-bottom: 1px solid #dee2e6;"><strong>Owner Email:</strong></td>
            <td style="padding: 8px; border-bottom: 1px solid #dee2e6;">${ownerEmail}</td>
          </tr>
          <tr>
            <td style="padding: 8px;"><strong>Requested At:</strong></td>
            <td style="padding: 8px;">${new Date().toLocaleString()}</td>
          </tr>
        </table>
      </div>

      <p>Please choose one action:</p>

      <div style="display: flex; gap: 15px; margin: 20px 0;">
        <a href="${links.approve}" style="display: inline-block; padding: 12px 24px; background-color: #198754; color: #fff; text-decoration: none; border-radius: 6px; font-weight: bold;">
          Approve
        </a>
        <a href="${links.reject}" style="display: inline-block; padding: 12px 24px; background-color: #dc3545; color: #fff; text-decoration: none; border-radius: 6px; font-weight: bold;">
          Reject
        </a>
      </div>

      <p style="font-size: 12px; color: #666;">Approval links expire in 72 hours.</p>
    </div>
  `;

  const mailOptions = {
    from: fromEmail,
    to: adminEmail,
    subject: `Store Registration Approval Required - ${storeName}`,
    html: htmlBody
  };

  await transporter.sendMail(mailOptions);
  console.log(`✅ Store registration approval email sent for store ID: ${store?.id}`);
}

/**
 * Send approval/rejection confirmation email to admin
 * @param {Object} store - Store object
 * @param {Object} subscription - Subscription object
 * @param {string} action - 'approve' or 'reject'
 * @param {string} reason - Reason for rejection (if action is reject)
 */
async function sendApprovalConfirmationEmail(store, subscription, action, reason = null) {
  if (!transporter) {
    console.warn('sendApprovalConfirmationEmail skipped: SMTP not configured');
    return;
  }

  const adminEmail = getAdminNotificationRecipients();
  
  let subject = '';
  let htmlBody = '';

  if (action === 'approve') {
    subject = `✅ Subscription Approved - ${store.name || 'Store'} (${subscription.plan_type.toUpperCase()})`;
    htmlBody = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #28a745; border-bottom: 2px solid #28a745; padding-bottom: 10px;">
          ✅ Subscription Approved
        </h2>
        <p>You have successfully approved a new store subscription.</p>
        
        <div style="background-color: #d4edda; padding: 15px; border-radius: 5px; margin: 20px 0; border-left: 4px solid #28a745;">
          <h3 style="color: #155724; margin-top: 0;">Store Information</h3>
          <ul style="color: #155724;">
            <li><strong>Store Name:</strong> ${store.name || 'N/A'}</li>
            <li><strong>Store ID:</strong> <code>${store.id}</code></li>
            <li><strong>Owner Email:</strong> ${store.owner_email || 'N/A'}</li>
            <li><strong>Plan Type:</strong> ${subscription.plan_type}</li>
            <li><strong>Status:</strong> ACTIVE ✓</li>
          </ul>
        </div>

        <p style="color: #666;">The store is now active and the owner can access the dashboard.</p>
      </div>
    `;
  } else if (action === 'reject') {
    subject = `❌ Subscription Rejected - ${store.name || 'Store'} (${subscription.plan_type.toUpperCase()})`;
    htmlBody = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #dc3545; border-bottom: 2px solid #dc3545; padding-bottom: 10px;">
          ❌ Subscription Rejected
        </h2>
        <p>You have rejected a store subscription request.</p>
        
        <div style="background-color: #f8d7da; padding: 15px; border-radius: 5px; margin: 20px 0; border-left: 4px solid #dc3545;">
          <h3 style="color: #721c24; margin-top: 0;">Rejection Details</h3>
          <ul style="color: #721c24;">
            <li><strong>Store Name:</strong> ${store.name || 'N/A'}</li>
            <li><strong>Store ID:</strong> <code>${store.id}</code></li>
            <li><strong>Owner Email:</strong> ${store.owner_email || 'N/A'}</li>
            <li><strong>Plan Type:</strong> ${subscription.plan_type}</li>
            <li><strong>Status:</strong> REJECTED</li>
            <li><strong>Reason:</strong> ${reason || 'Not specified'}</li>
          </ul>
        </div>

        <p style="color: #666;">The store owner will be notified and can appeal the decision or try again with a corrected form.</p>
      </div>
    `;
  }

  const mailOptions = {
    from: fromEmail,
    to: adminEmail,
    subject: subject,
    html: htmlBody
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log(`✅ Approval confirmation email sent - Action: ${action}`);
  } catch (err) {
    console.error('❌ sendApprovalConfirmationEmail failed:', err.message);
    throw err;
  }
}

/**
 * Send registration confirmation email to store owner after manual payment submission
 * @param {string} ownerEmail - Store owner email
 * @param {string} storeName - Name of the store
 * @param {string} transactionId - UPI transaction ID
 * @param {number} amount - Payment amount
 * @param {string} planType - Subscription plan type
 */
async function sendRegistrationConfirmationEmail(ownerEmail, storeName, transactionId, amount, planType) {
  if (!transporter) {
    console.warn('sendRegistrationConfirmationEmail skipped: SMTP not configured');
    return;
  }

  const planTypeFormatted = planType ? planType.charAt(0).toUpperCase() + planType.slice(1) : 'Basic';

  const htmlBody = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #0d6efd; border-bottom: 2px solid #0d6efd; padding-bottom: 10px;">
        ✅ Registration Successful - Payment Under Review
      </h2>

      <p>Dear ${storeName} Team,</p>

      <p>Thank you for registering your store with our Billing Software! We have received your payment details and are currently reviewing them.</p>

      <div style="background-color: #cfe2ff; padding: 15px; border-radius: 5px; margin: 20px 0; border-left: 4px solid #0d6efd;">
        <h3 style="color: #084298; margin-top: 0;">📋 Payment Submission Details</h3>
        <table style="width: 100%; border-collapse: collapse; color: #084298;">
          <tr>
            <td style="padding: 8px;"><strong>Store Name:</strong></td>
            <td style="padding: 8px;">${storeName}</td>
          </tr>
          <tr>
            <td style="padding: 8px;"><strong>Plan Type:</strong></td>
            <td style="padding: 8px;">${planTypeFormatted}</td>
          </tr>
          <tr>
            <td style="padding: 8px;"><strong>Amount Paid:</strong></td>
            <td style="padding: 8px;">₹${Number(amount).toFixed(2)}</td>
          </tr>
          <tr>
            <td style="padding: 8px;"><strong>Transaction ID:</strong></td>
            <td style="padding: 8px;"><code style="background-color: #fff; padding: 2px 6px; border-radius: 3px;">${transactionId}</code></td>
          </tr>
          <tr>
            <td style="padding: 8px;"><strong>Status:</strong></td>
            <td style="padding: 8px;"><span style="background-color: #ffc107; color: #000; padding: 2px 8px; border-radius: 3px; font-weight: bold;">⏳ Pending Verification</span></td>
          </tr>
        </table>
      </div>

      <div style="background-color: #fff3cd; padding: 15px; border-radius: 5px; margin: 20px 0; border-left: 4px solid #ffc107;">
        <p style="color: #664d03; margin: 0;"><strong>⏰ What's Next?</strong></p>
        <p style="color: #664d03; margin: 10px 0 0 0;">Our admin team will verify your payment details within <strong>24-48 hours</strong>. You will receive an email notification once your store is activated.</p>
      </div>

      <p style="color: #666;">If you have any questions or concerns, please contact our support team.</p>

      <div style="background-color: #f8f9fa; padding: 15px; border-radius: 5px; margin: 20px 0; font-size: 12px; color: #666;">
        <p style="margin: 0;">This is an automated notification from Billing Software. Do not reply to this email.</p>
        <p style="margin: 10px 0 0 0;">Please save this email for your records.</p>
      </div>
    </div>
  `;

  const mailOptions = {
    from: fromEmail,
    to: ownerEmail,
    subject: `Registration Successful - Payment Under Review | ${storeName}`,
    html: htmlBody
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log(`✅ Registration confirmation email sent to: ${ownerEmail}`);
  } catch (err) {
    console.error('❌ sendRegistrationConfirmationEmail failed:', err.message);
    throw err;
  }
}

/**
 * Send payment verification email to admin with approve/reject buttons
 * @param {Object} paymentDetails - Payment details object
 * @param {string} paymentDetails.storeName - Store name
 * @param {string} paymentDetails.ownerEmail - Store owner email
 * @param {string} paymentDetails.transactionId - UPI transaction ID
 * @param {number} paymentDetails.amount - Payment amount
 * @param {string} paymentDetails.planType - Subscription plan type
 * @param {string} paymentDetails.storeId - Store ID
 * @param {string} approveLink - Admin approval link with token
 * @param {string} rejectLink - Admin rejection link with token
 */
async function sendPaymentSubmittedToAdminEmail(paymentDetails, approveLink, rejectLink) {
  if (!transporter) {
    console.warn('sendPaymentSubmittedToAdminEmail skipped: SMTP not configured');
    return;
  }

  const adminEmail = getAdminNotificationRecipients();
  const planTypeFormatted = paymentDetails.planType ? 
    paymentDetails.planType.charAt(0).toUpperCase() + paymentDetails.planType.slice(1) : 
    'Basic';

  const htmlBody = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #dc3545; border-bottom: 2px solid #dc3545; padding-bottom: 10px;">
        🔔 New Manual Payment Pending Verification
      </h2>

      <p style="font-size: 16px;"><strong>Action Required:</strong> A new store has submitted manual payment details for verification.</p>

      <div style="background-color: #f8f9fa; padding: 15px; border-radius: 5px; margin: 20px 0;">
        <h3 style="color: #495057; margin-top: 0;">Store Information</h3>
        <table style="width: 100%; border-collapse: collapse;">
          <tr>
            <td style="padding: 8px; border-bottom: 1px solid #dee2e6;"><strong>Store Name:</strong></td>
            <td style="padding: 8px; border-bottom: 1px solid #dee2e6;">${paymentDetails.storeName || 'N/A'}</td>
          </tr>
          <tr>
            <td style="padding: 8px; border-bottom: 1px solid #dee2e6;"><strong>Store ID:</strong></td>
            <td style="padding: 8px; border-bottom: 1px solid #dee2e6;"><code>${paymentDetails.storeId || 'N/A'}</code></td>
          </tr>
          <tr>
            <td style="padding: 8px; border-bottom: 1px solid #dee2e6;"><strong>Owner Email:</strong></td>
            <td style="padding: 8px; border-bottom: 1px solid #dee2e6;">${paymentDetails.ownerEmail || 'N/A'}</td>
          </tr>
        </table>
      </div>

      <div style="background-color: #fff3cd; padding: 15px; border-radius: 5px; margin: 20px 0; border-left: 4px solid #ffc107;">
        <h3 style="color: #664d03; margin-top: 0;">💳 Payment Details</h3>
        <table style="width: 100%; border-collapse: collapse; color: #664d03;">
          <tr>
            <td style="padding: 8px;"><strong>Plan Type:</strong></td>
            <td style="padding: 8px;">${planTypeFormatted}</td>
          </tr>
          <tr>
            <td style="padding: 8px;"><strong>Amount:</strong></td>
            <td style="padding: 8px; font-size: 18px; font-weight: bold;">₹${Number(paymentDetails.amount).toFixed(2)}</td>
          </tr>
          <tr>
            <td style="padding: 8px;"><strong>Transaction ID:</strong></td>
            <td style="padding: 8px;"><code style="background-color: #fff; padding: 4px 8px; border-radius: 3px; font-size: 14px;">${paymentDetails.transactionId}</code></td>
          </tr>
          <tr>
            <td style="padding: 8px;"><strong>Submitted At:</strong></td>
            <td style="padding: 8px;">${new Date().toLocaleString()}</td>
          </tr>
        </table>
      </div>

      <div style="margin: 30px 0;">
        <h3 style="color: #333;">⚡ Take Action</h3>
        <p style="color: #666;">Please verify the transaction ID in your UPI app/bank statement and take appropriate action:</p>
        
        <div style="display: flex; gap: 15px; margin: 20px 0;">
          <a href="${approveLink}" 
             style="display: inline-block; padding: 15px 35px; background-color: #28a745; color: white; text-decoration: none; border-radius: 6px; font-weight: bold; text-align: center; flex: 1; font-size: 16px;">
            ✅ Approve Payment
          </a>
          <a href="${rejectLink}" 
             style="display: inline-block; padding: 15px 35px; background-color: #dc3545; color: white; text-decoration: none; border-radius: 6px; font-weight: bold; text-align: center; flex: 1; font-size: 16px;">
            ❌ Reject Payment
          </a>
        </div>
      </div>

      <div style="background-color: #d1ecf1; padding: 15px; border-radius: 5px; margin: 20px 0; border-left: 4px solid #0c5460;">
        <p style="color: #0c5460; margin: 0;"><strong>💡 Verification Tips:</strong></p>
        <ul style="color: #0c5460; margin: 10px 0 0 0; padding-left: 20px;">
          <li>Check if the transaction ID exists in your UPI payment history</li>
          <li>Verify the amount matches exactly</li>
          <li>Confirm the timestamp is recent</li>
          <li>Look for any suspicious patterns or duplicate submissions</li>
        </ul>
      </div>

      <div style="background-color: #f8d7da; padding: 15px; border-radius: 5px; margin: 20px 0; border-left: 4px solid #721c24;">
        <p style="color: #721c24; margin: 0;">
          <strong>⏰ Important:</strong> Approval links expire in 72 hours. After expiration, manual approval via admin dashboard will be required.
        </p>
      </div>

      <div style="background-color: #f8f9fa; padding: 15px; border-radius: 5px; margin: 20px 0; font-size: 12px; color: #666;">
        <p style="margin: 0;">This is an automated notification from Billing Software Admin Panel.</p>
        <p style="margin: 10px 0 0 0;">Do not reply to this email. For support, contact system administrator.</p>
      </div>
    </div>
  `;

  const mailOptions = {
    from: fromEmail,
    to: adminEmail,
    subject: `⚠️ Manual Payment Verification Required - ${paymentDetails.storeName} (₹${Number(paymentDetails.amount).toFixed(2)})`,
    html: htmlBody
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log(`✅ Payment verification email sent to admin for transaction: ${paymentDetails.transactionId}`);
  } catch (err) {
    console.error('❌ sendPaymentSubmittedToAdminEmail failed:', err.message);
    throw err;
  }
}

/**
 * Send store activation email to owner after payment approval
 * @param {string} ownerEmail - Store owner email
 * @param {string} storeName - Name of the store
 * @param {string} planType - Subscription plan type
 * @param {string} validUntil - Subscription expiry date
 */
async function sendStoreActivationEmail(ownerEmail, storeName, planType, validUntil) {
  if (!transporter) {
    console.warn('sendStoreActivationEmail skipped: SMTP not configured');
    return;
  }

  const planTypeFormatted = planType ? planType.charAt(0).toUpperCase() + planType.slice(1) : 'Basic';
  const expiryDate = validUntil ? new Date(validUntil).toLocaleDateString('en-IN', { 
    year: 'numeric', 
    month: 'long', 
    day: 'numeric' 
  }) : 'N/A';

  const htmlBody = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background: linear-gradient(135deg, #28a745 0%, #20c997 100%); padding: 30px; border-radius: 10px 10px 0 0; text-align: center;">
        <h1 style="color: white; margin: 0; font-size: 28px;">🎉 Congratulations!</h1>
        <p style="color: white; margin: 10px 0 0 0; font-size: 16px;">Your Store is Now Active</p>
      </div>

      <div style="padding: 30px; background-color: #fff; border: 1px solid #dee2e6; border-top: none;">
        <p style="font-size: 16px; color: #333;">Dear ${storeName} Team,</p>

        <p style="font-size: 16px; color: #333;">Great news! Your payment has been verified and approved by our admin team. Your store is now <strong style="color: #28a745;">fully activated</strong> and ready to use!</p>

        <div style="background-color: #d4edda; padding: 20px; border-radius: 8px; margin: 25px 0; border-left: 5px solid #28a745;">
          <h3 style="color: #155724; margin-top: 0; font-size: 18px;">✅ Activation Details</h3>
          <table style="width: 100%; border-collapse: collapse; color: #155724;">
            <tr>
              <td style="padding: 10px 0;"><strong>Store Name:</strong></td>
              <td style="padding: 10px 0;">${storeName}</td>
            </tr>
            <tr>
              <td style="padding: 10px 0;"><strong>Plan Type:</strong></td>
              <td style="padding: 10px 0;"><span style="background-color: #28a745; color: white; padding: 4px 12px; border-radius: 4px; font-weight: bold;">${planTypeFormatted}</span></td>
            </tr>
            <tr>
              <td style="padding: 10px 0;"><strong>Status:</strong></td>
              <td style="padding: 10px 0;"><span style="color: #28a745; font-weight: bold; font-size: 16px;">● ACTIVE</span></td>
            </tr>
            <tr>
              <td style="padding: 10px 0;"><strong>Valid Until:</strong></td>
              <td style="padding: 10px 0;">${expiryDate}</td>
            </tr>
          </table>
        </div>

        <div style="background-color: #cfe2ff; padding: 20px; border-radius: 8px; margin: 25px 0; border-left: 5px solid #0d6efd;">
          <h3 style="color: #084298; margin-top: 0; font-size: 18px;">🚀 Getting Started</h3>
          <p style="color: #084298; margin: 0;">You can now access all features of your billing software dashboard:</p>
          <ul style="color: #084298; margin: 15px 0 0 0; padding-left: 20px;">
            <li>Create and manage invoices</li>
            <li>Add customers and products</li>
            <li>Generate PDF invoices</li>
            <li>Track payments and sales</li>
            <li>Manage your store profile</li>
          </ul>
        </div>

        <div style="text-align: center; margin: 30px 0;">
          <a href="${process.env.FRONTEND_URL || 'http://localhost:3000'}/dashboard" 
             style="display: inline-block; padding: 15px 40px; background-color: #0d6efd; color: white; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 16px;">
            🎯 Access Your Dashboard
          </a>
        </div>

        <div style="background-color: #fff3cd; padding: 15px; border-radius: 8px; margin: 25px 0; border-left: 5px solid #ffc107;">
          <p style="color: #664d03; margin: 0;"><strong>📌 Important Reminders:</strong></p>
          <ul style="color: #664d03; margin: 10px 0 0 0; padding-left: 20px;">
            <li>Your subscription will expire on <strong>${expiryDate}</strong></li>
            <li>You'll receive a renewal reminder before expiry</li>
            <li>Keep your store profile information up to date</li>
            <li>Contact support if you need any assistance</li>
          </ul>
        </div>

        <p style="font-size: 16px; color: #333;">Thank you for choosing our Billing Software. We wish you great success!</p>

        <p style="font-size: 14px; color: #666; margin-top: 30px;">
          Best Regards,<br>
          <strong>Billing Software Team</strong>
        </p>
      </div>

      <div style="background-color: #f8f9fa; padding: 20px; border-radius: 0 0 10px 10px; text-align: center; font-size: 12px; color: #666;">
        <p style="margin: 0;">This is an automated notification. Please do not reply to this email.</p>
        <p style="margin: 10px 0 0 0;">For support, please contact our help desk.</p>
      </div>
    </div>
  `;

  const mailOptions = {
    from: fromEmail,
    to: ownerEmail,
    subject: `🎉 Store Activated - Welcome to Billing Software | ${storeName}`,
    html: htmlBody
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log(`✅ Store activation email sent to: ${ownerEmail}`);
  } catch (err) {
    console.error('❌ sendStoreActivationEmail failed:', err.message);
    throw err;
  }
}

/**
 * Send payment rejection email to store owner
 * @param {string} ownerEmail - Store owner email
 * @param {string} storeName - Name of the store
 * @param {string} transactionId - UPI transaction ID
 * @param {string} rejectionReason - Reason for payment rejection
 */
async function sendPaymentRejectionEmail(ownerEmail, storeName, transactionId, rejectionReason) {
  if (!transporter) {
    console.warn('sendPaymentRejectionEmail skipped: SMTP not configured');
    return;
  }

  const htmlBody = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background-color: #dc3545; padding: 25px; border-radius: 10px 10px 0 0; text-align: center;">
        <h2 style="color: white; margin: 0; font-size: 24px;">❌ Payment Verification Failed</h2>
      </div>

      <div style="padding: 30px; background-color: #fff; border: 1px solid #dee2e6; border-top: none;">
        <p style="font-size: 16px; color: #333;">Dear ${storeName} Team,</p>

        <p style="font-size: 16px; color: #333;">We regret to inform you that your payment could not be verified by our admin team.</p>

        <div style="background-color: #f8d7da; padding: 20px; border-radius: 8px; margin: 25px 0; border-left: 5px solid #dc3545;">
          <h3 style="color: #721c24; margin-top: 0; font-size: 18px;">Rejection Details</h3>
          <table style="width: 100%; border-collapse: collapse; color: #721c24;">
            <tr>
              <td style="padding: 10px 0;"><strong>Store Name:</strong></td>
              <td style="padding: 10px 0;">${storeName}</td>
            </tr>
            <tr>
              <td style="padding: 10px 0;"><strong>Transaction ID:</strong></td>
              <td style="padding: 10px 0;"><code style="background-color: #fff; padding: 4px 8px; border-radius: 3px;">${transactionId}</code></td>
            </tr>
            <tr>
              <td style="padding: 10px 0; vertical-align: top;"><strong>Reason:</strong></td>
              <td style="padding: 10px 0;">${rejectionReason || 'Transaction could not be verified in our payment records.'}</td>
            </tr>
            <tr>
              <td style="padding: 10px 0;"><strong>Status:</strong></td>
              <td style="padding: 10px 0;"><span style="background-color: #dc3545; color: white; padding: 4px 12px; border-radius: 4px; font-weight: bold;">REJECTED</span></td>
            </tr>
          </table>
        </div>

        <div style="background-color: #cfe2ff; padding: 20px; border-radius: 8px; margin: 25px 0; border-left: 5px solid #0d6efd;">
          <h3 style="color: #084298; margin-top: 0; font-size: 18px;">📝 What to Do Next?</h3>
          <p style="color: #084298; margin: 0;">You can re-submit your payment with correct details:</p>
          <ol style="color: #084298; margin: 15px 0 0 0; padding-left: 25px;">
            <li><strong>Verify your transaction ID</strong> from your UPI app or bank statement</li>
            <li><strong>Ensure the amount matches</strong> the plan you selected</li>
            <li><strong>Submit a new payment request</strong> through your dashboard</li>
            <li>Wait for admin verification (usually within 24-48 hours)</li>
          </ol>
        </div>

        <div style="text-align: center; margin: 30px 0;">
          <a href="${process.env.FRONTEND_URL || 'http://localhost:3000'}/dashboard/payment" 
             style="display: inline-block; padding: 15px 40px; background-color: #0d6efd; color: white; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 16px;">
            🔄 Re-Submit Payment
          </a>
        </div>

        <div style="background-color: #fff3cd; padding: 15px; border-radius: 8px; margin: 25px 0; border-left: 5px solid #ffc107;">
          <p style="color: #664d03; margin: 0;"><strong>💡 Common Reasons for Rejection:</strong></p>
          <ul style="color: #664d03; margin: 10px 0 0 0; padding-left: 20px;">
            <li>Transaction ID not found in payment records</li>
            <li>Amount mismatch with selected plan</li>
            <li>Duplicate or already used transaction ID</li>
            <li>Invalid or incorrectly entered transaction details</li>
          </ul>
        </div>

        <p style="font-size: 16px; color: #333;">If you believe this is an error or need assistance, please contact our support team with your transaction details.</p>

        <p style="font-size: 14px; color: #666; margin-top: 30px;">
          Best Regards,<br>
          <strong>Billing Software Support Team</strong>
        </p>
      </div>

      <div style="background-color: #f8f9fa; padding: 20px; border-radius: 0 0 10px 10px; text-align: center; font-size: 12px; color: #666;">
        <p style="margin: 0;">This is an automated notification. Please do not reply to this email.</p>
        <p style="margin: 10px 0 0 0;">For support, contact: support@billingsoftware.com</p>
      </div>
    </div>
  `;

  const mailOptions = {
    from: fromEmail,
    to: ownerEmail,
    subject: `❌ Payment Verification Failed - Action Required | ${storeName}`,
    html: htmlBody
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log(`✅ Payment rejection email sent to: ${ownerEmail}`);
  } catch (err) {
    console.error('❌ sendPaymentRejectionEmail failed:', err.message);
    throw err;
  }
}

/**
 * Send OTP for password reset
 * @param {string} email - User email
 * @param {string} otp - 6-digit OTP code
 */
async function sendPasswordResetOTP(email, otp) {
  if (!transporter) {
    const err = new Error('SMTP is not configured for OTP email sending');
    console.warn('sendPasswordResetOTP failed:', err.message);
    throw err;
  }

  if (!email || !otp) {
    const err = new Error('Missing email or OTP');
    console.warn('sendPasswordResetOTP failed:', err.message);
    throw err;
  }

  const mailOptions = {
    from: fromEmail,
    to: email,
    subject: '🔐 Your Password Reset Code',
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0;">
          <h2 style="margin: 0; font-size: 24px;">Password Reset Request</h2>
        </div>
        
        <div style="background: #f8f9fa; padding: 30px; border-radius: 0 0 8px 8px; text-align: center;">
          <p style="color: #333; font-size: 16px; margin-bottom: 20px;">
            We received a request to reset your password. Use the code below to proceed:
          </p>
          
          <div style="background: white; border: 2px solid #667eea; border-radius: 8px; padding: 20px; margin: 20px 0;">
            <div style="font-size: 48px; font-weight: bold; color: #667eea; letter-spacing: 8px;">
              ${otp}
            </div>
          </div>
          
          <p style="color: #666; font-size: 14px; margin: 20px 0;">
            This code will expire in <strong>1 minute</strong>.
          </p>
          
          <p style="color: #999; font-size: 13px; margin: 20px 0;">
            If you didn't request a password reset, please ignore this email.
          </p>
          
          <hr style="border: none; border-top: 1px solid #ddd; margin: 30px 0;">
          
          <p style="color: #999; font-size: 12px;">
            © ${new Date().getFullYear()} Billing System. All rights reserved.
          </p>
        </div>
      </div>
    `
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log(`OTP sent successfully to ${email}`);
  } catch (err) {
    console.error('sendPasswordResetOTP failed:', err.message);
    throw err;
  }
}

module.exports = { 
  sendInvoiceEmail,
  sendSubscriptionPaymentNotification,
  sendStoreApprovalEmail,
  sendStoreRegistrationApprovalEmail,
  sendApprovalConfirmationEmail,
  sendRegistrationConfirmationEmail,
  sendPaymentSubmittedToAdminEmail,
  sendPaymentSuccessEmail,
  sendStoreActivationEmail,
  sendPaymentRejectionEmail,
  sendSubscriptionDecisionEmail,
  sendPasswordResetOTP
};
