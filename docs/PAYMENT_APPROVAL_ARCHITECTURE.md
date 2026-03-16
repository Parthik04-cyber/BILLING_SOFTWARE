# Payment Approval Workflow - Architecture & Integration Guide

## 🏗️ System Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         PAYMENT APPROVAL SYSTEM                              │
└─────────────────────────────────────────────────────────────────────────────┘

┌─ FRONTEND (React)
│  ├─ Payment Form
│  │  ├─ Select Plan (Medium/Pro)
│  │  ├─ Select Billing (Monthly/Yearly)
│  │  └─ Process Payment
│  │
│  ├─ Payment Completion Page
│  │  ├─ Show: "Payment Successful!"
│  │  ├─ Show: "Awaiting Admin Approval..."
│  │  ├─ Poll: GET /api/subscriptions/payment/status
│  │  └─ Redirect: When approvalStatus === 'approved'
│  │
│  └─ Dashboard Access Check
│     └─ 403 Block if approval_status !== 'approved'
│
├─ BACKEND APIs (Express/Node)
│  ├─ PUBLIC ENDPOINTS (No Auth)
│  │  └─ Approval Email Links (Token-Protected)
│  │     ├─ POST /approve?token=X
│  │     └─ POST /reject?token=X
│  │
│  ├─ PROTECTED ENDPOINTS (Auth Required)
│  │  ├─ POST /api/subscriptions/payment/complete
│  │  │  ├─ Input: UPI transaction details
│  │  │  ├─ Process: Create/Update subscription
│  │  │  ├─ Update: payment_status = 'paid'
│  │  │  ├─ Update: approval_status = 'pending'
│  │  │  ├─ Generate: Approval tokens
│  │  │  └─ Send: Admin email with links
│  │  │
│  │  ├─ GET /api/subscriptions/payment/status
│  │  │  └─ Return: approval_status, is_active
│  │  │
│  │  └─ ADMIN ENDPOINTS (Auth + Admin Role)
│  │     ├─ GET /api/admin/approval/subscriptions/pending
│  │     │  └─ List all pending approvals
│  │     │
│  │     └─ GET /api/admin/approval/subscriptions/:id/status
│  │        └─ Check specific approval details
│  │
│  ├─ MIDDLEWARE
│  │  ├─ authMiddleware: Extract & verify JWT token
│  │  ├─ requireRole('admin'): Check admin permission
│  │  ├─ verifyApprovalToken: Validate email link token
│  │  └─ checkStoreApproval: Block unapproved stores
│  │
│  ├─ CONTROLLERS
│  │  ├─ subscriptionsController
│  │  │  ├─ completePayment() → Process payment
│  │  │  └─ getPaymentStatus() → Check status
│  │  │
│  │  └─ adminApprovalController
│  │     ├─ approveSubscription() → Mark as approved
│  │     ├─ rejectSubscription() → Mark as rejected
│  │     ├─ getPendingSubscriptions() → Admin list
│  │     └─ getApprovalStatus() → Detail view
│  │
│  ├─ SERVICES
│  │  └─ subscriptionPaymentService
│  │     ├─ processSuccessfulPayment()
│  │     │  ├─ Get store details
│  │     │  ├─ Create/update subscription
│  │     │  ├─ Generate approval tokens
│  │     │  └─ Send approval email
│  │     │
│  │     ├─ getPaymentStatus()
│  │     └─ processFailedPayment()
│  │
│  ├─ UTILITIES
│  │  ├─ approvalToken.js
│  │  │  ├─ generateApprovalToken() → Create JWT
│  │  │  ├─ verifyApprovalToken() → Validate JWT
│  │  │  └─ generateApprovalLink() → Full URL
│  │  │
│  │  └─ mailer.js
│  │     ├─ sendStoreApprovalEmail() → Approval request
│  │     └─ sendApprovalConfirmationEmail() → Confirmation
│  │
│  └─ DATABASE (Supabase)
│     ├─ subscriptions table
│     │  ├─ payment_status: 'paid' | 'failed' | 'pending'
│     │  ├─ approval_status: 'pending' | 'approved' | 'rejected'
│     │  ├─ is_active: boolean
│     │  ├─ amount: decimal
│     │  ├─ transaction_id: string (unique)
│     │  └─ gateway_response: json
│     │
│     └─ stores table
│        ├─ approval_status: 'pending' | 'approved' | 'rejected'
│        └─ is_active: boolean
│
├─ EMAIL SERVICE (SMTP)
│  ├─ Nodemailer (SMTP client)
│  ├─ Gmail/SendGrid/Custom SMTP
│  └─ Email Templates
│     ├─ Approval Request (with links)
│     ├─ Approval Confirmation
│     └─ Rejection Notification
│
└─ TOKEN SECURITY
   ├─ JWT Library
   ├─ HS256 Algorithm
   ├─ 72-hour expiration
   ├─ Unique per subscription
   ├─ Action-specific (approve/reject)
   └─ Verified on each use
```

## 📊 Data Flow Diagram

```
STEP 1: PAYMENT SUBMISSION
┌──────────────────────────┐
│  Frontend Payment Form   │
│  (UPI Payment Success)   │
└──────────┬───────────────┘
           │
           ↓
┌──────────────────────────────────────────────────────────┐
│  POST /api/subscriptions/payment/complete                │
│  {                                                        │
│    planType: 'pro',                                      │
│    billingCycle: 'yearly',                               │
│    amount: 432,                                          │
│    transactionId: 'UPI123',                              │
│    paymentStatus: 'success'                              │
│  }                                                        │
└──────────┬───────────────────────────────────────────────┘
           │
           ↓

STEP 2: DATABASE UPDATE
┌───────────────────────────────────────────────────────┐
│  subscriptions table update:                          │
│  ├─ payment_status = 'paid'      ✅ SET             │
│  ├─ approval_status = 'pending'  ✅ SET             │
│  ├─ is_active = false            ✅ SET             │
│  ├─ amount = 432                 ✅ SET             │
│  ├─ transaction_id = 'UPI123'    ✅ SET             │
│  └─ gateway_response = {...}     ✅ SET             │
│                                                        │
│  stores table update:                                 │
│  └─ Store reference for linking                      │
└───────────┬─────────────────────────────────────────┘
            │
            ↓

STEP 3: TOKEN GENERATION
┌───────────────────────────────────────────────────────┐
│  approveToken = generateApprovalToken(subId, 'approve')  │
│  rejectToken = generateApprovalToken(subId, 'reject')    │
│                                                        │
│  Token = JWT.sign({                                   │
│    subscriptionId: 'uuid',                            │
│    action: 'approve|reject',                          │
│    type: 'admin-approval',                            │
│    timestamp: now                                     │
│  }, JWT_SECRET, { expiresIn: '72h' })                │
└───────────┬─────────────────────────────────────────┘
            │
            ↓

STEP 4: EMAIL COMPOSITION
┌───────────────────────────────────────────────────────┐
│  sendStoreApprovalEmail() compiles:                   │
│  ├─ approveLink =                                    │
│  │  /api/admin/approval/.../approve?token=TOKEN     │
│  ├─ rejectLink =                                    │
│  │  /api/admin/approval/.../reject?token=TOKEN     │
│  ├─ Store details (name, email, ID)                 │
│  ├─ Subscription details (plan, amount, ID)         │
│  └─ Payment confirmation (transaction ID)            │
└───────────┬─────────────────────────────────────────┘
            │
            ↓

STEP 5: EMAIL DELIVERY
┌───────────────────────────────────────────────────────┐
│  SMTP Transport (nodemailer):                         │
│  ├─ To: ADMIN_EMAIL                                 │
│  ├─ Subject: "Store Approval Required..."            │
│  ├─ HTML: Beautiful template with buttons            │
│  └─ Attachments: None (approval in link)             │
│                                                        │
│  Email contains:                                      │
│  • ✅ [APPROVE STORE] button → Click → Send to link │
│  • ❌ [REJECT STORE] button → Click → Send to link  │
└───────────┬─────────────────────────────────────────┘
            │
            ↓

STEP 6A: ADMIN CLICKS APPROVE
┌───────────────────────────────────────────────────────┐
│  Email Link Clicked:                                  │
│  POST /api/admin/approval/subscriptions/SUB_ID/      │
│  approve?token=JWT_TOKEN                            │
└───────────┬─────────────────────────────────────────┘
            │
            ↓

STEP 6B: TOKEN VERIFICATION
┌───────────────────────────────────────────────────────┐
│  verifyApprovalToken(token):                         │
│  ├─ JWT.verify(token, JWT_SECRET)                   │
│  ├─ Check: type === 'admin-approval'                │
│  ├─ Check: action === 'approve'                     │
│  ├─ Check: subscriptionId matches URL               │
│  ├─ Check: Not expired                              │
│  └─ Return: decoded token ✅                        │
└───────────┬─────────────────────────────────────────┘
            │
            ↓

STEP 7: UPDATE SUBSCRIPTION
┌───────────────────────────────────────────────────────┐
│  subscriptions.update():                              │
│  ├─ approval_status = 'approved'   ✅ SET           │
│  ├─ is_active = true               ✅ SET           │
│  ├─ subscription_start_date = now  ✅ SET           │
│  └─ subscription_end_date = end    ✅ SET           │
│                                                        │
│  stores.update():                                    │
│  ├─ approval_status = 'approved'   ✅ SET           │
│  └─ is_active = true               ✅ SET           │
└───────────┬─────────────────────────────────────────┘
            │
            ↓

STEP 8: CONFIRMATION EMAIL
┌───────────────────────────────────────────────────────┐
│  sendApprovalConfirmationEmail():                    │
│  ├─ To: ADMIN_EMAIL                                 │
│  ├─ Subject: "✅ Store Approved"                    │
│  └─ Content: Confirmation with store details        │
└───────────┬─────────────────────────────────────────┘
            │
            ↓

STEP 9: FRONTEND STATUS CHECK
┌───────────────────────────────────────────────────────┐
│  Frontend polls: GET /api/subscriptions/payment/status │
│  Response: { approvalStatus: 'approved', ... }        │
│  Action: Redirect to dashboard ✅                    │
└───────────┬─────────────────────────────────────────┘
            │
            ↓

STEP 10: DASHBOARD ACCESS
┌───────────────────────────────────────────────────────┐
│  checkStoreApproval middleware:                       │
│  ├─ Check: approval_status === 'approved'            │
│  ├─ Check: is_active === true                        │
│  └─ Allow: Dashboard access ✅                       │
└───────────────────────────────────────────────────────┘
```

## 🔄 State Transitions

```
SUBSCRIPTION STATE MACHINE:

    ┌──────────────┐
    │   Created    │
    │   (free)     │
    └────┬─────────┘
         │
    payment_status: pending
    approval_status: auto-approved (free)
    is_active: true
         │
         ↓
    ┌──────────────────┐
    │  Free Trial User │◄──────────Redirect to Dashboard
    │   (Dashboard OK) │
    └──────────────────┘


    ┌──────────────┐
    │   Created    │
    │   (paid)     │
    └────┬─────────┘
         │
    payment_status: pending
    approval_status: pending
    is_active: false
         │
         ├─ User pays ────────────────────────┐
         │                                     │
         ↓                                     ↓
    ┌──────────────────┐           ┌──────────────────┐
    │ Payment Failed   │           │ Payment Pending  │
    │ Auto-Reject      │           │ Awaiting Admin   │
    └──────────────────┘           └────┬─────────────┘
    payment_status: failed               │
    approval_status: rejected            │
    is_active: false                     ├─ Admin Approves
                                         │
                                         ↓
    ┌──────────────────────┐
    │ Subscription Active  │
    │ Dashboard Access OK  │
    └──────────────────────┘
    payment_status: paid
    approval_status: approved
    is_active: true
         │
         └─ Expires ────────────┐
                                 │
                                 ↓
                          ┌──────────────┐
                          │  Expired     │
                          │  Reactivate  │
                          └──────────────┘
                          is_active: false
```

## 📋 Request/Response Examples

### Successful Payment + Approval Flow

**Request 1: Submit Payment**
```bash
POST /api/subscriptions/payment/complete HTTP/1.1
Authorization: Bearer eyJhbGc...
Content-Type: application/json

{
  "planType": "pro",
  "billingCycle": "yearly",
  "amount": 432,
  "transactionId": "UPI20260224123456",
  "paymentStatus": "success",
  "gatewayResponse": {
    "gateway": "upi",
    "settled": true,
    "timestamp": "2026-02-24T10:30:00Z"
  }
}
```

**Response 1: Payment Accepted**
```json
HTTP/1.1 201 Created

{
  "success": true,
  "subscription": {
    "id": "sub_550e8400-e29b-41d4-a716-446655440000",
    "store_id": "store_550e8400-e29b-41d4-a716-446655440001",
    "plan_type": "pro",
    "billing_cycle": "yearly",
    "amount": 432,
    "payment_status": "paid",
    "approval_status": "pending",
    "is_active": false
  },
  "message": "Payment successful! Store approval is pending from admin...",
  "emailSent": true
}
```

**Event: Email Sent to Admin**
```
From: noreply@example.com
To: admin@example.com
Subject: 🔔 Store Approval Required - MyStore (Pro Plan)

Content:
- Store Name: MyStore
- Owner Email: owner@example.com
- Plan: Pro
- Amount: ₹432
- Transaction: UPI20260224123456
- [✅ APPROVE] button
- [❌ REJECT] button
```

**Request 2: Admin Clicks Approve**
```html
<!-- Email link clicked -->
<a href="http://localhost:5000/api/admin/approval/subscriptions/sub_550e8400.../approve?token=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...">
  ✅ Approve Store
</a>

<!-- Browser makes POST request -->
POST /api/admin/approval/subscriptions/sub_550e8400.../approve?token=eyJhbGc...
```

**Response 2: Approval Confirmed**
```json
HTTP/1.1 200 OK

{
  "message": "Subscription approved successfully",
  "subscription": {
    "id": "sub_550e8400...",
    "approval_status": "approved",
    "is_active": true,
    "subscription_start_date": "2026-02-24T10:35:00Z",
    "subscription_end_date": "2027-02-24T10:35:00Z"
  },
  "store": {
    "id": "store_550e8400...",
    "name": "MyStore",
    "is_active": true
  }
}
```

**Request 3: Check Status**
```bash
GET /api/subscriptions/payment/status HTTP/1.1
Authorization: Bearer eyJhbGc...
```

**Response 3: Status Updated**
```json
HTTP/1.1 200 OK

{
  "subscriptionId": "sub_550e8400...",
  "paymentStatus": "paid",
  "approvalStatus": "approved",
  "isActive": true,
  "planType": "pro"
}
```

**Request 4: Access Dashboard**
```bash
GET /api/dashboard/stats HTTP/1.1
Authorization: Bearer eyJhbGc...
```

**Response 4: Access Granted**
```json
HTTP/1.1 200 OK

{
  "stats": { ... }
}
```

## 🚨 Error Scenarios

**Scenario 1: Unapproved Store Tries to Access Dashboard**
```
GET /api/dashboard/stats
Authorization: Bearer eyJhbGc...
approval_status: pending
```
```json
HTTP/1.1 403 Forbidden

{
  "error": "ForbiddenError",
  "message": "Your store subscription is pending approval. Status: pending..."
}
```

**Scenario 2: Invalid Approval Token**
```
POST /api/admin/approval/subscriptions/sub_xxx/approve?token=invalid_token
```
```json
HTTP/1.1 401 Unauthorized

{
  "error": "AuthError",
  "message": "Invalid or malformed approval token"
}
```

**Scenario 3: Expired Approval Token**
```
POST /api/admin/approval/subscriptions/sub_xxx/approve?token=expired_token
(72 hours have passed)
```
```json
HTTP/1.1 401 Unauthorized

{
  "error": "AuthError",
  "message": "Approval link has expired. Please request a new one."
}
```

## 🎯 Integration Checklist

- [ ] Database schema: Add payment_status, approval_status, is_active columns
- [ ] Environment setup: SMTP, ADMIN_EMAIL, PUBLIC_API_BASE_URL
- [ ] Backend deployment: New routes, controllers, services
- [ ] Frontend payment form: Call /api/subscriptions/payment/complete
- [ ] Frontend status polling: Check /api/subscriptions/payment/status
- [ ] Frontend dashboard protection: Handle 403 Forbidden
- [ ] Test email delivery: Verify admin receives approval email
- [ ] Test token validation: Click approval link from email
- [ ] Test dashboard access: Verify approved stores can access
- [ ] Test access blocking: Verify unapproved stores are blocked

---

**Last Updated**: February 24, 2026  
**Implementation Status**: ✅ Complete and Ready for Integration
