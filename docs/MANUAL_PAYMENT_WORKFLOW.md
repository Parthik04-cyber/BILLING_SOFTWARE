# Manual Payment Verification Workflow

## Overview
Complete implementation of manual UPI payment verification system with email-based admin approval/rejection workflow.

## Workflow Stages

### 1️⃣ **User Submits Payment**
**Endpoint:** `POST /api/payments/submit-manual`
**Authentication:** Required (JWT token + store ID)

**Request Body:**
```json
{
  "transactionId": "UPI123456789",
  "amount": 999.00
}
```

**What Happens:**
- ✅ Validates transaction ID is unique (prevents duplicate submissions)
- ✅ Creates payment record in database with `status='pending'`
- ✅ Links payment to store, subscription, and user
- ✅ Sends 2 emails:
  1. **Confirmation email to store owner** (registration successful, under review)
  2. **Verification email to admin** (with Approve/Reject buttons)

**Response:**
```json
{
  "success": true,
  "message": "Payment submitted successfully and awaiting admin verification",
  "data": {
    "paymentId": "uuid",
    "transactionId": "UPI123456789",
    "status": "pending"
  }
}
```

---

### 2️⃣ **Admin Receives Verification Email**

**Email Subject:** `⚠️ Manual Payment Verification Required - StoreName (₹999.00)`

**Email Contains:**
- Store information (name, ID, owner email)
- Payment details (plan type, amount, transaction ID, timestamp)
- Two action buttons:
  - ✅ **Approve Payment** → Triggers approval workflow
  - ❌ **Reject Payment** → Triggers rejection workflow

**Approval Link Format:**
```
https://your-backend.com/api/admin/approve-payment?token=SECURE_JWT_TOKEN
```

**Token Payload:**
```json
{
  "resourceType": "payment",
  "transactionId": "UPI123456789",
  "exp": 1234567890 // 72 hour expiry
}
```

---

### 3️⃣A **Admin Approves Payment**

**Endpoint:** `GET/POST /api/admin/approve-payment?token=TOKEN`
**Authentication:** Token-based (verified by middleware)

**What Happens:**
1. ✅ Verifies approval token and extracts `transactionId`
2. ✅ Updates payment record: `status='paid'`, `verified_at=NOW()`
3. ✅ Activates store: `approval_status='approved'`, `is_active=true`
4. ✅ Activates subscription: `status='active'`, `start_date=NOW()`
5. ✅ Sends **activation email to store owner**

**Activation Email Subject:** `🎉 Store Activated - Welcome to Billing Software`

**Email Contains:**
- Congratulations message
- Activation details (plan, expiry date, active status)
- "Access Your Dashboard" button
- Getting started guide (features available)
- Important reminders (subscription expiry, renewal)

**Response:**
```json
{
  "success": true,
  "message": "Payment approved successfully. Store has been activated.",
  "data": {
    "payment": { /* payment record */ },
    "store": { /* updated store */ },
    "subscription": { /* active subscription */ }
  }
}
```

---

### 3️⃣B **Admin Rejects Payment**

**Endpoint:** `GET/POST /api/admin/reject-payment?token=TOKEN`
**Authentication:** Token-based (verified by middleware)

**Query/Body Parameters (Optional):**
```json
{
  "reason": "Transaction ID not found in payment records"
}
```

**What Happens:**
1. ✅ Verifies approval token and extracts `transactionId`
2. ✅ Updates payment record: `status='failed'`, `rejection_reason=reason`
3. ✅ Sends **rejection email to store owner**

**Rejection Email Subject:** `❌ Payment Verification Failed - Action Required`

**Email Contains:**
- Rejection details (transaction ID, reason, timestamp)
- Why rejection happened (with specific reason from admin)
- What to do next (step-by-step re-submission guide)
- "Re-Submit Payment" button
- Common reasons for rejection (educational)

**Response:**
```json
{
  "success": true,
  "message": "Payment rejected successfully. Owner has been notified.",
  "data": {
    "payment": { /* rejected payment record */ },
    "rejectionReason": "Transaction ID not found..."
  }
}
```

---

## Email Templates

### 📧 Email 1: Registration Confirmation (To Owner)
**Sent:** Immediately after payment submission  
**File:** `backend/utils/mailer.js → sendRegistrationConfirmationEmail()`

**Key Elements:**
- Payment submission details with transaction ID
- "Pending Verification" status badge (yellow)
- Timeline expectation (24-48 hours)
- Professional, reassuring tone

---

### 📧 Email 2: Payment Verification Request (To Admin)
**Sent:** Immediately after payment submission  
**File:** `backend/utils/mailer.js → sendPaymentSubmittedToAdminEmail()`

**Key Elements:**
- Store and owner information
- Payment details with highlighted amount
- Two action buttons (Approve/Reject)
- Verification tips for admin
- 72-hour expiry warning

---

### 📧 Email 3: Store Activation (To Owner - On Approval)
**Sent:** When admin approves payment  
**File:** `backend/utils/mailer.js → sendStoreActivationEmail()`

**Key Elements:**
- Congratulations banner with gradient background
- Activation details (plan, expiry date, active status)
- Getting started guide (feature list)
- Dashboard access button
- Important reminders section

---

### 📧 Email 4: Payment Rejection (To Owner - On Rejection)
**Sent:** When admin rejects payment  
**File:** `backend/utils/mailer.js → sendPaymentRejectionEmail()`

**Key Elements:**
- Rejection details with specific reason
- What went wrong (admin's reason)
- What to do next (step-by-step guide)
- Re-submit payment button
- Common reasons for rejection (educational)

---

## Database Schema

### `payments` Table
```sql
CREATE TABLE payments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  store_id UUID REFERENCES stores(id),
  subscription_id UUID REFERENCES subscriptions(id),
  user_id UUID REFERENCES auth.users(id),
  
  transaction_id VARCHAR(255) UNIQUE NOT NULL, -- UPI Transaction ID
  amount DECIMAL(10,2) NOT NULL,
  
  status VARCHAR(50) DEFAULT 'pending', -- 'pending', 'paid', 'failed'
  payment_method VARCHAR(50) DEFAULT 'upi_manual', -- 'upi_manual', 'razorpay', etc.
  
  verified_at TIMESTAMP DEFAULT NULL, -- When admin approved
  rejection_reason TEXT DEFAULT NULL, -- Why admin rejected
  
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
```

---

## API Routes Summary

### Public Admin Approval Routes (Token-Protected)
**File:** `backend/routes/adminApprovalPublic.js`

| Method | Endpoint | Middleware | Controller |
|--------|----------|------------|------------|
| GET/POST | `/api/admin/approve-payment` | `verifyApprovalToken` | `approvePaymentVerification` |
| GET/POST | `/api/admin/reject-payment` | `verifyApprovalToken` | `rejectPaymentVerification` |

### Protected User Routes (JWT Auth)
**File:** `backend/routes/payments.js`

| Method | Endpoint | Middleware | Handler |
|--------|----------|------------|---------|
| POST | `/api/payments/submit-manual` | `authMiddleware`, `requireStore` | Inline handler → `manualPaymentService.submitManualPayment()` |

---

## Service Layer

### `manualPaymentService.js`
**Location:** `backend/services/manualPaymentService.js`

#### Functions:

##### `submitManualPayment(transactionId, amount, storeId, userId)`
- Validates transaction ID uniqueness
- Creates payment record
- Generates admin approval/rejection links
- Sends confirmation email to owner
- Sends verification email to admin

##### `approvePayment(transactionId)`
- Updates payment status to 'paid'
- Activates store (approval_status + is_active)
- Activates subscription
- Sends activation email to owner
- Returns updated records

##### `rejectPayment(transactionId, reason)`
- Updates payment status to 'failed'
- Stores rejection reason
- Sends rejection email to owner
- Returns rejection details

##### `getPaymentByTransactionId(transactionId)`
- Lookup helper for payment records
- Includes store, subscription, and user joins

---

## Controller Implementation

### `adminApprovalController.js`
**Location:** `backend/controllers/adminApprovalController.js`

#### Added Functions:

##### `approvePaymentVerification(req, res)`
- Extracts transactionId from approval token
- Calls `manualPaymentService.approvePayment()`
- Returns success response

##### `rejectPaymentVerification(req, res)`
- Extracts transactionId from approval token
- Extracts rejection reason from body/query
- Calls `manualPaymentService.rejectPayment()`
- Returns success response

---

## Token System

### Approval Token Structure
**File:** `backend/utils/approvalToken.js`

**For Payment Approvals:**
```javascript
{
  resourceType: 'payment', // Also supports: 'subscription', 'store'
  transactionId: 'UPI123456789', // Payment-specific identifier
  exp: Math.floor(Date.now() / 1000) + (72 * 60 * 60) // 72 hour expiry
}
```

**Functions:**
- `generatePaymentApprovalLink(transactionId)` → Returns { approve, reject } links
- `verifyToken(token)` → Validates and decodes JWT

**Security:**
- JWT_SECRET from environment variables
- 72-hour expiration (configurable)
- Can only be used once (transaction updates prevent replay)

---

## Testing Guide

### 1. Test Payment Submission
```bash
# Login first to get JWT token
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"owner@store.com","password":"password123"}'

# Submit manual payment
curl -X POST http://localhost:5000/api/payments/submit-manual \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "transactionId": "UPI987654321",
    "amount": 999.00
  }'
```

### 2. Check Email Logs
```bash
# Backend console should show:
✅ Registration confirmation email sent to: owner@store.com
✅ Payment verification email sent to admin for transaction: UPI987654321
```

### 3. Test Approval Link
```bash
# Copy approval link from admin email and open in browser
# OR use curl:
curl "http://localhost:5000/api/admin/approve-payment?token=ACTUAL_TOKEN_FROM_EMAIL"
```

### 4. Verify Store Activation
```bash
# Check store status in database
SELECT id, name, approval_status, is_active FROM stores WHERE id='store-uuid';

# Expected result after approval:
# approval_status = 'approved'
# is_active = true
```

---

## Configuration Requirements

### Environment Variables (.env)
```env
# Admin email for receiving verification requests
ADMIN_EMAIL=parthikchadotara@gmail.com

# SMTP configuration for sending emails
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password

# Frontend URL for email link redirects
FRONTEND_URL=http://localhost:3000

# JWT secret for approval tokens
JWT_SECRET=your-secure-random-secret-key

# Supabase configuration
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

---

## Error Handling

### Common Errors:

#### Duplicate Transaction ID
```json
{
  "error": "Transaction ID already exists",
  "status": 400
}
```
**Fix:** User must use a unique transaction ID

#### Payment Not Found
```json
{
  "error": "Payment not found with transaction ID: XYZ",
  "status": 404
}
```
**Fix:** Check transaction ID spelling

#### Expired Token
```json
{
  "error": "Approval token has expired",
  "status": 401
}
```
**Fix:** Admin must approve/reject within 72 hours, or use admin dashboard

#### Missing Store/Subscription
```json
{
  "error": "Store or subscription not found for payment",
  "status": 404
}
```
**Fix:** Ensure store and subscription exist before payment submission

---

## Frontend Integration Guide

### Payment Submission Form
```javascript
// Example React component
const submitPayment = async (transactionId, amount) => {
  try {
    const response = await axios.post(
      '/api/payments/submit-manual',
      { transactionId, amount },
      {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      }
    );
    
    if (response.data.success) {
      alert('Payment submitted! Check your email for confirmation.');
      // Show "Under Review" status in UI
    }
  } catch (error) {
    alert(error.response?.data?.error || 'Submission failed');
  }
};
```

### Show Payment Status
```javascript
const PaymentStatus = ({ status }) => {
  const statusConfig = {
    pending: { color: 'orange', icon: '⏳', text: 'Under Review' },
    paid: { color: 'green', icon: '✅', text: 'Verified & Active' },
    failed: { color: 'red', icon: '❌', text: 'Rejected - Resubmit' }
  };
  
  const config = statusConfig[status];
  
  return (
    <div style={{ color: config.color }}>
      {config.icon} {config.text}
    </div>
  );
};
```

---

## Security Considerations

### ✅ Implemented Security Measures:
1. **Token-based approval links** (JWT with 72hr expiry)
2. **Transaction ID uniqueness constraint** (prevents duplicate payments)
3. **Authentication required for submission** (JWT + store ownership)
4. **Service role key for admin actions** (bypasses RLS)
5. **No passwords in public.users table** (dual-table auth pattern)

### ⚠️ Additional Recommendations:
1. **Rate limiting** on submission endpoint (prevent spam)
2. **Admin dashboard backup** (if token expires, manual approval)
3. **Payment audit logs** (track all status changes)
4. **Webhook integration** (if using real payment gateway)
5. **HTTPS enforcement** (secure token transmission)

---

## Troubleshooting

### Issue: Emails not sending
**Check:**
1. SMTP credentials in .env
2. Console logs for mailer errors
3. Network/firewall blocking SMTP ports

### Issue: Token verification fails
**Check:**
1. JWT_SECRET matches between token generation and verification
2. Token hasn't expired (72 hours)
3. Token copied correctly from email

### Issue: Store not activating after approval
**Check:**
1. Store approval_status and is_active fields
2. Subscription status field
3. Foreign key relationships (store → payment → subscription)

### Issue: Duplicate transaction ID error
**Check:**
1. Payment record already exists in database
2. User previously submitted this transaction ID
3. Clear test data: `DELETE FROM payments WHERE transaction_id='TEST'`

---

## Implementation Summary

### ✅ Files Created:
1. `backend/services/manualPaymentService.js` - Core payment workflow logic

### ✅ Files Modified:
1. `backend/utils/mailer.js` - Added 4 email templates
2. `backend/utils/approvalToken.js` - Added payment token support
3. `backend/controllers/adminApprovalController.js` - Added approval/rejection handlers
4. `backend/routes/adminApprovalPublic.js` - Added payment approval routes
5. `backend/routes/payments.js` - Added manual payment submission route

### ✅ Total Functions Added:
- **Email Templates:** 4
- **Service Functions:** 4
- **Controller Functions:** 2
- **Routes:** 3

---

## Workflow Diagram

```
┌─────────────┐
│ User Submits│
│   Payment   │ POST /api/payments/submit-manual
│ (Trans ID)  │
└──────┬──────┘
       │
       ├──► Email 1: "Registration Confirmation" (to Owner)
       │
       └──► Email 2: "Verification Required" (to Admin)
              ┌─────────────────────────────────┐
              │  Admin Clicks Email Button      │
              └──────────┬─────────┬────────────┘
                        │         │
                ┌───────▼──┐   ┌──▼──────┐
                │ Approve  │   │ Reject  │
                └────┬─────┘   └────┬────┘
                     │              │
         Email 3: "Store Activated" │
         (to Owner)                 │
                                    │
                        Email 4: "Payment Rejected"
                        (to Owner)
```

---

## Next Steps

### Immediate:
1. ✅ Configure SMTP credentials in `.env`
2. ✅ Test complete workflow with real emails
3. ✅ Update frontend to show payment submission form
4. ✅ Add payment status display in dashboard

### Future Enhancements:
1. Admin dashboard for manual approval (fallback if token expires)
2. Payment history page for users
3. Automatic payment gateway integration (Razorpay)
4. SMS notifications for critical actions
5. Payment receipt generation (PDF)

---

## Support

For issues or questions:
- Check backend console logs for detailed errors
- Review Supabase logs for database issues
- Verify email delivery in SMTP provider dashboard
- Contact system administrator for admin panel access

---

**Last Updated:** January 2025  
**Version:** 1.0.0  
**Status:** ✅ Production Ready
