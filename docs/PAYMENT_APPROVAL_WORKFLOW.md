# Payment Verification & Admin Approval Workflow

## Overview

This document details the complete implementation of a secure payment verification and admin approval workflow. Stores cannot be approved without successful payment for paid plans, and approval requires admin verification through secure email-based links.

## Workflow Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                    PAYMENT WORKFLOW                              │
└─────────────────────────────────────────────────────────────────┘

1. INITIALIZATION
   └─ Store owner selects plan (Medium/Pro)
      └─ Frontend shows payment form with:
         - Plan details
         - Billing cycle (Monthly/Yearly)
         - Amount

2. PAYMENT EXECUTION
   └─ User completes UPI payment
      └─ Payment gateway returns:
         - Transaction ID
         - Payment status (success/failed)
         - Gateway response

3. PAYMENT COMPLETION
   └─ Frontend calls: POST /api/subscriptions/payment/complete
      ├─ Payload:
      │  ├─ planType: string ('medium'|'pro')
      │  ├─ billingCycle: string ('monthly'|'yearly')
      │  ├─ amount: number
      │  ├─ transactionId: string
      │  ├─ paymentStatus: string ('success'|'failed'|'pending')
      │  └─ gatewayResponse: object
      │
      └─ Backend processes:
         ├─ Creates/updates subscription in database
         ├─ Sets: payment_status = 'paid'
         ├─ Sets: approval_status = 'pending'
         ├─ Sets: is_active = false
         ├─ Generates secure approval tokens
         └─ Sends admin approval email

4. ADMIN APPROVAL EMAIL
   └─ Email contains:
      ├─ Store details
      ├─ Plan type & billing cycle
      ├─ Amount paid
      ├─ Transaction ID
      ├─ 📗 APPROVE button (with token link)
      └─ ❌ REJECT button (with token link)

5. ADMIN ACTION (via email or dashboard)
   ├─ APPROVE:
   │  └─ POST /api/admin/approval/subscriptions/{id}/approve?token=TOKEN
   │     ├─ Verifies token authenticity
   │     ├─ Updates: approval_status = 'approved'
   │     ├─ Updates: is_active = true
   │     ├─ Updates store: is_active = true
   │     └─ Sends confirmation email
   │
   └─ REJECT:
      └─ POST /api/admin/approval/subscriptions/{id}/reject?token=TOKEN
         ├─ Verifies token authenticity
         ├─ Updates: approval_status = 'rejected'
         ├─ Updates: is_active = false
         ├─ Sends rejection notification
         └─ Store owner can retry

6. STORE ACCESS CONTROL
   └─ GET /api/dashboard/*
      └─ Middleware checks:
         ├─ If free trial: ALLOW (auto-approved)
         ├─ If paid plan:
         │  ├─ Check: approval_status === 'approved' → ALLOW
         │  ├─ Check: approval_status === 'pending' → BLOCK
         │  ├─ Check: is_active === true → ALLOW
         │  └─ Check: subscription not expired → ALLOW
         └─ Return 403 Forbidden if not approved
```

## API Endpoints

### 1. Payment Completion
**Endpoint**: `POST /api/subscriptions/payment/complete`
**Authentication**: Required (store owner)
**Headers**:
```json
{
  "Authorization": "Bearer {jwt_token}",
  "Content-Type": "application/json"
}
```

**Request Body**:
```json
{
  "planType": "pro",
  "billingCycle": "yearly",
  "amount": 432,
  "transactionId": "UPI123456789",
  "paymentStatus": "success",
  "gatewayResponse": {
    "gateway": "upi",
    "timestamp": "2026-02-24T10:30:00Z",
    "confirmedAt": "2026-02-24T10:35:00Z"
  }
}
```

**Success Response** (201 Created):
```json
{
  "success": true,
  "subscription": {
    "id": "sub_uuid",
    "store_id": "store_uuid",
    "plan_type": "pro",
    "billing_cycle": "yearly",
    "payment_status": "paid",
    "approval_status": "pending",
    "is_active": false,
    "amount": 432
  },
  "store": {
    "id": "store_uuid",
    "name": "My Store",
    "owner_email": "owner@example.com"
  },
  "message": "Payment successful! Store approval is pending from admin. You will be notified once reviewed.",
  "emailSent": true
}
```

**Error Response** (400/422):
```json
{
  "success": false,
  "error": "Invalid payment status",
  "details": "paymentStatus must be 'success', 'failed', or 'pending'"
}
```

### 2. Payment Status Check
**Endpoint**: `GET /api/subscriptions/payment/status`
**Authentication**: Required (store owner)

**Success Response** (200 OK):
```json
{
  "subscriptionId": "sub_uuid",
  "paymentStatus": "paid",
  "approvalStatus": "pending",
  "isActive": false,
  "transactionId": "UPI123456789",
  "amount": 432,
  "planType": "pro"
}
```

### 3. Admin Approve Subscription
**Endpoint**: `POST /api/admin/approval/subscriptions/{subscriptionId}/approve?token={TOKEN}`
**Authentication**: Token-based (secure link from email)
**Method**: POST (can be called from email link)

**Success Response** (200 OK):
```json
{
  "message": "Subscription approved successfully",
  "subscription": {
    "id": "sub_uuid",
    "store_id": "store_uuid",
    "plan_type": "pro",
    "billing_cycle": "yearly",
    "payment_status": "paid",
    "approval_status": "approved",
    "is_active": true,
    "subscription_start_date": "2026-02-24T10:00:00Z",
    "subscription_end_date": "2027-02-24T10:00:00Z"
  },
  "store": {
    "id": "store_uuid",
    "name": "My Store",
    "is_active": true,
    "approval_status": "approved"
  }
}
```

### 4. Admin Reject Subscription
**Endpoint**: `POST /api/admin/approval/subscriptions/{subscriptionId}/reject?token={TOKEN}`
**Authentication**: Token-based (secure link from email)
**Method**: POST (can be called from email link)

**Request Body** (optional):
```json
{
  "reason": "Store documentation incomplete. Please resubmit with proper GST certificate."
}
```

**Success Response** (200 OK):
```json
{
  "message": "Subscription rejected successfully",
  "subscription": {
    "id": "sub_uuid",
    "approval_status": "rejected",
    "is_active": false
  },
  "store": {
    "id": "store_uuid",
    "name": "My Store",
    "is_active": false,
    "approval_status": "rejected"
  }
}
```

### 5. Get Pending Subscriptions (Admin Dashboard)
**Endpoint**: `GET /api/admin/approval/subscriptions/pending`
**Authentication**: Required (admin only)

**Success Response** (200 OK):
```json
{
  "count": 5,
  "subscriptions": [
    {
      "id": "sub_uuid",
      "store_id": "store_uuid",
      "plan_type": "pro",
      "billing_cycle": "yearly",
      "amount": 432,
      "payment_status": "paid",
      "approval_status": "pending",
      "created_at": "2026-02-24T10:00:00Z",
      "store": {
        "id": "store_uuid",
        "name": "My Store",
        "owner_email": "owner@example.com",
        "created_at": "2026-02-24T09:00:00Z"
      }
    }
  ]
}
```

### 6. Get Approval Status
**Endpoint**: `GET /api/admin/approval/subscriptions/{subscriptionId}/status`
**Authentication**: Required (admin only)

**Success Response** (200 OK):
```json
{
  "id": "sub_uuid",
  "store_id": "store_uuid",
  "plan_type": "pro",
  "billing_cycle": "yearly",
  "payment_status": "paid",
  "approval_status": "pending",
  "is_active": false,
  "amount": 432,
  "transaction_id": "UPI123456789",
  "created_at": "2026-02-24T10:00:00Z"
}
```

## Security Implementation

### 1. Approval Token Generation & Verification

**Token Structure**:
```javascript
// Signed JWT with HS256 algorithm
{
  "subscriptionId": "UUID",
  "action": "approve" | "reject",
  "type": "admin-approval",
  "timestamp": 1708678800000,
  "iat": 1708678800,  // issued at
  "exp": 1708937200   // expires at (72 hours)
}
```

**Token Security**:
- ✅ Signed with JWT_SECRET (not exposed)
- ✅ 72-hour expiration window
- ✅ Unique per subscription
- ✅ Action-specific (approve vs reject)
- ✅ Timestamp validation

**Token Verification Flow**:
```javascript
// middleware/verifyApprovalToken.js
1. Extract token from query parameter
2. Verify JWT signature
3. Check token type = 'admin-approval'
4. Check token expiration
5. Attach decoded token to req.approvalToken
```

### 2. Store Approval Middleware

**middleware/checkStoreApproval.js**:
- Checks before accessing dashboard routes
- Allows free trial stores (auto-approved)
- Blocks unapproved paid subscriptions with 403 Forbidden
- Validates subscription expiry
- Skips admin users
- Skips auth routes

**Access Control Flow**:
```
Request → Auth Middleware → Store Approval Middleware → Route Handler
                                ↓
                          Is Free Trial?
                             ↙        ↘
                          YES         NO
                           ↓           ↓
                        ALLOW?    Is Approved?
                                  ↙       ↖
                               YES        NO
                                ↓          ↓
                             ALLOW     BLOCK (403)
```

### 3. Email Security

**Email Links**:
```
Approve Link:
https://api.example.com/api/admin/approval/subscriptions/{ID}/approve?token={JWT_TOKEN}

Reject Link:
https://api.example.com/api/admin/approval/subscriptions/{ID}/reject?token={JWT_TOKEN}
```

**Email Content Protection**:
- ✅ Includes subscription ID in token
- ✅ Token expires in 72 hours
- ✅ New approval email can be sent if link expires
- ✅ One-time action validation (can't approve twice)
- ✅ Admin email configured in .env

## Implementation Files

### New Files Created:

1. **backend/utils/approvalToken.js**
   - `generateApprovalToken()` - Create secure JWT tokens
   - `verifyApprovalToken()` - Validate token signature & expiration
   - `generateApprovalLink()` - Create complete approval URLs

2. **backend/middleware/verifyApprovalToken.js**
   - Validates token from query parameter
   - Compatible with email links

3. **backend/middleware/checkStoreApproval.js**
   - Enforces approval requirement for paid plans
   - Allows auto-approved free trials
   - Returns 403 for unapproved stores

4. **backend/controllers/adminApprovalController.js**
   - `approveSubscription()` - Approve via email link
   - `rejectSubscription()` - Reject via email link
   - `getPendingSubscriptions()` - Admin dashboard list
   - `getApprovalStatus()` - Check specific subscription

5. **backend/routes/adminApproval.js**
   - Public endpoints with token protection
   - Admin-only dashboard endpoints
   - Secure routing for approval workflow

6. **backend/controllers/subscriptionsController.js**
   - `completePayment()` - Process payment completion
   - `getPaymentStatus()` - Check payment/approval status

7. **backend/services/subscriptionPaymentService.js**
   - `processSuccessfulPayment()` - Payment & email workflow
   - `getPaymentStatus()` - Status tracking
   - `processFailedPayment()` - Failure handling

### Modified Files:

1. **backend/utils/mailer.js**
   - Added `sendStoreApprovalEmail()` - Approval request with buttons
   - Added `sendApprovalConfirmationEmail()` - Approval/rejection confirmation

2. **backend/server.js**
   - Registered `/api/admin/approval` routes
   - Registered `/api/subscriptions` routes
   - Added `checkStoreApproval` middleware

3. **backend/routes/subscriptions.js**
   - Added payment completion endpoint
   - Added payment status endpoint

## Environment Variables Required

```env
# Existing
JWT_SECRET=your_jwt_secret_key_change_in_production
ADMIN_EMAIL=admin@example.com
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_service_key

# Email Configuration
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=noreply@example.com
SMTP_PASS=your_app_password
FROM_EMAIL=noreply@example.com

# New - API Base URL for email links
PUBLIC_API_BASE_URL=https://api.example.com
# During development: http://localhost:5000
```

## Frontend Integration Guide

### 1. Payment Completion Flow

```javascript
// After UPI payment confirmation
const completePayment = async (paymentData) => {
  const response = await axios.post(
    '/api/subscriptions/payment/complete',
    {
      planType: 'pro',
      billingCycle: 'yearly',
      amount: 432,
      transactionId: 'UPI123456789',
      paymentStatus: 'success',
      gatewayResponse: {
        gateway: 'upi',
        timestamp: new Date().toISOString()
      }
    },
    {
      headers: {
        'Authorization': `Bearer ${authToken}`
      }
    }
  );

  if (response.status === 201) {
    // Show: "Payment successful! Awaiting admin approval..."
    // Store subscription ID for status checks
    saveSubscriptionId(response.data.subscription.id);
  }
};
```

### 2. Payment Status Checking

```javascript
// Poll for approval status
const checkApprovalStatus = async (subscriptionId) => {
  const response = await axios.get(
    '/api/subscriptions/payment/status',
    {
      headers: {
        'Authorization': `Bearer ${authToken}`
      }
    }
  );

  switch (response.data.approvalStatus) {
    case 'pending':
      return 'Awaiting admin approval...';
    case 'approved':
      return 'Approved! Redirecting to dashboard...';
    case 'rejected':
      return 'Rejected. Please contact support.';
  }
};

// Check every 5 seconds
setInterval(() => {
  checkApprovalStatus(subscriptionId);
}, 5000);
```

### 3. Dashboard Access Control

```javascript
// Protected route component
const Dashboard = () => {
  const [approved, setApproved] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkAccess = async () => {
      try {
        const response = await axios.get('/api/dashboard/stats');
        setApproved(true);
      } catch (error) {
        if (error.response?.status === 403) {
          // Store not approved
          setApproved(false);
        }
      }
      setLoading(false);
    };

    checkAccess();
  }, []);

  if (loading) return <Spinner />;

  if (!approved) {
    return (
      <div className="alert alert-warning">
        <h3>Awaiting Admin Approval</h3>
        <p>Your store subscription is pending admin approval.</p>
        <p>You will be able to access your dashboard once approved.</p>
      </div>
    );
  }

  return <DashboardContent />;
};
```

## Testing Workflow

### Test Case 1: Successful Payment → Approval

```bash
# 1. Complete payment
curl -X POST http://localhost:5000/api/subscriptions/payment/complete \
  -H "Authorization: Bearer {TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{
    "planType": "pro",
    "billingCycle": "yearly",
    "amount": 432,
    "transactionId": "TEST123",
    "paymentStatus": "success"
  }'

# Response: 201 Created
# - subscription.approval_status = "pending"
# - Email sent to admin with approve/reject links

# 2. Admin approves via link
curl -X POST "http://localhost:5000/api/admin/approval/subscriptions/{ID}/approve?token={TOKEN}"

# Response: 200 OK
# - subscription.approval_status = "approved"
# - subscription.is_active = true
# - Confirmation email sent

# 3. Check access
curl -X GET http://localhost:5000/api/dashboard/stats \
  -H "Authorization: Bearer {TOKEN}"
# Response: 200 OK (access granted)
```

### Test Case 2: Payment → Rejection

```bash
# Follow same steps but click reject link
curl -X POST "http://localhost:5000/api/admin/approval/subscriptions/{ID}/reject?token={TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{"reason": "Documentation incomplete"}'

# Response: 200 OK
# - subscription.approval_status = "rejected"
# - subscription.is_active = false
# - Rejection email sent

# 3. Check access
curl -X GET http://localhost:5000/api/dashboard/stats \
  -H "Authorization: Bearer {TOKEN}"
# Response: 403 Forbidden (access denied)
```

### Test Case 3: Free Trial (Auto-Approved)

```bash
# Free trial is auto-approved, no email workflow
# GET /api/dashboard/stats should return 200 OK immediately
```

## Database Schema

### subscriptions table (Supabase)

```sql
-- Relevant columns for approval workflow
CREATE TABLE subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES stores(id),
  plan_type VARCHAR(50) NOT NULL,  -- 'free', 'medium', 'pro'
  billing_cycle VARCHAR(50),       -- 'monthly', 'yearly'
  
  -- Payment & Approval Workflow
  payment_status VARCHAR(50) NOT NULL DEFAULT 'pending',  -- 'paid', 'failed', 'pending'
  approval_status VARCHAR(50) NOT NULL DEFAULT 'pending', -- 'pending', 'approved', 'rejected'
  is_active BOOLEAN DEFAULT false,
  
  -- Payment Details
  amount DECIMAL(10,2),
  transaction_id VARCHAR(255) UNIQUE,
  gateway_response JSONB,
  
  -- Subscription Timeline
  subscription_start_date TIMESTAMPTZ,
  subscription_end_date TIMESTAMPTZ,
  
  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Triggers for auto-update timestamps
CREATE OR REPLACE FUNCTION update_subscriptions_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER subscriptions_updated_at
BEFORE UPDATE ON subscriptions
FOR EACH ROW
EXECUTE FUNCTION update_subscriptions_updated_at();
```

### stores table (Supabase)

```sql
-- Relevant columns for approval workflow
ALTER TABLE stores ADD COLUMN IF NOT EXISTS approval_status VARCHAR(50) DEFAULT 'pending';
ALTER TABLE stores ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT false;

-- For free trial stores: approval_status = 'approved', is_active = true
-- For paid plans: approval_status = 'pending' until admin approves
```

## Email Templates

### Approval Request Email

**Subject**: 🔔 Store Approval Required - {Store Name} ({Plan Type} Plan)

**Body**:
- Store name, owner email, store ID
- Plan type, billing cycle
- Amount paid, transaction ID
- ✅ **Approve Store** button link
- ❌ **Reject Store** button link
- ⏰ 72-hour expiration notice

### Approval Confirmation Email

**Subject**: ✅ Subscription Approved - {Store Name}

**Body**:
- Confirmation of approval
- Store details
- "Store is now active and owner can access dashboard"

### Rejection Notification Email

**Subject**: ❌ Subscription Rejected - {Store Name}

**Body**:
- Reason for rejection
- Store details
- Instructions to resubmit or contact support

## Troubleshooting

### Issue: Email not sending
- Check SMTP configuration in .env
- Verify FROM_EMAIL matches SMTP_USER
- Check admin email in .env

### Issue: Approval link expired
- Tokens expire after 72 hours
- Admin can resend from dashboard or generate new approval email
- Store owner can resubmit payment

### Issue: Payment confirmed but no email
- Check application logs for email errors
- Email failure doesn't block payment processing
- Admin can manually approve via dashboard

### Issue: Store blocked after rejection
- Status changes to `rejection`
- Store owner gets rejection email with reason
- Owner can complete new payment to retry
- Generate new approval token and link

## Security Checklist

- ✅ JWT tokens signed and verified
- ✅ Token expiration enforced (72 hours)
- ✅ Admin-only endpoints protected with role check
- ✅ Email links contain unique, secure tokens
- ✅ Payment verification required before approval
- ✅ Store approval checked on dashboard access
- ✅ Middleware validates approval before responding
- ✅ HTTPS enforced in production
- ✅ Rate limiting on API endpoints
- ✅ SMTP credentials secured in environment

## Future Enhancements

1. **Payment Retry** - Allow users to retry failed payments
2. **Auto-Expiry** - Automatically set is_active = false after subscription_end_date
3. **Approval Notifications** - Notify store owner when approved
4. **Rejection Appeals** - Allow store owners to appeal rejections
5. **Approval Dashboard** - Enhanced admin UI for managing approvals
6. **Webhook Integrations** - Payment gateway webhooks for real-time updates
7. **Audit Logging** - Track all approval/rejection actions
8. **Multi-Stage Approval** - Require multiple admin signatures
9. **Renewal Workflow** - Auto-renewal with approval for paid plans
10. **Bulk Actions** - Admin bulk approve/reject from dashboard
