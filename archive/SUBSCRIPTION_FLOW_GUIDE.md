# Subscription Flow Guide

## Complete Registration → Payment → Admin Approval → Store Activation Flow

This document explains the complete subscription workflow from user registration to store activation.

---

## 📋 Flow Overview

```
User Registration
    ↓
Select Plan (Free/Medium/Pro)
    ↓
[IF FREE] → Auto-approved → Dashboard Access
[IF PAID] → Payment Page
    ↓
Complete UPI Payment
    ↓
Submit Transaction ID
    ↓
Admin Receives Email
    ↓
Admin Approves/Rejects
    ↓
Store Activated/Rejected
    ↓
User Notified
    ↓
[IF APPROVED] → Dashboard Access
```

---

## 🔄 Detailed Step-by-Step Flow

### Step 1: User Registration
**Frontend:** `/register` (Register.js)
**Backend:** `POST /api/auth/register`

**What happens:**
1. User fills in:
   - Store name
   - Full name
   - Email
   - Password
   - Selects plan (Free/Medium/Pro)

2. Backend creates:
   - MongoDB user (for authentication)
   - Supabase user record
   - Supabase store record
   - If FREE plan: Auto-approved subscription

3. Response includes:
   - JWT token
   - User details
   - **storeId** (important for payment)
   - Store details
   - `needsPayment: true/false`

**Code Location:**
- Frontend: `frontend/src/components/Auth/Register.js`
- Backend: `backend/controllers/authController.js` → `register()`

---

### Step 2A: Free Plan Path
**If user selects FREE plan:**
1. Subscription auto-created with:
   - `plan_type: 'free'`
   - `approval_status: 'approved'`
   - `is_active: true`
   - 10-minute trial period

2. User immediately redirected to dashboard
3. ✅ **Flow complete for free users**

---

### Step 2B: Paid Plan Path
**If user selects MEDIUM or PRO plan:**

#### Navigate to Payment Page
**Frontend:** `/payment` (Payment.js)

**State passed:**
```javascript
{
  plan: 'medium' or 'pro',
  amount: '₹1' or '₹3',
  storeId: 'uuid-from-registration',
  storeName: 'User Store Name',
  billingCycle: 'monthly' or 'yearly'
}
```

**What happens:**
1. Payment page displays:
   - Selected plan details
   - Store name
   - Amount to pay
   - UPI QR code

2. User scans QR code with UPI app
3. User completes payment
4. User receives transaction ID/UTR from UPI app
5. User enters transaction ID in form
6. User clicks "Confirm Payment"

**Code Location:**
- Frontend: `frontend/src/components/Auth/Payment.js`

---

### Step 3: Payment Submission
**Backend:** `POST /api/auth/subscription-payment/complete`

**Request Body:**
```json
{
  "storeId": "uuid",
  "planType": "medium",
  "billingCycle": "monthly",
  "amount": 1,
  "transactionId": "user-entered-id",
  "paymentStatus": "success"
}
```

**What happens:**
1. Creates subscription record in Supabase:
   ```javascript
   {
     store_id: storeId,
     plan_type: planType,
     billing_cycle: billingCycle,
     payment_status: 'paid',
     approval_status: 'pending',  // ⚠️ Waiting for admin
     is_active: false,            // ⚠️ Not active yet
     amount: amount,
     transaction_id: transactionId
   }
   ```

2. Calls `subscriptionPaymentService.processSuccessfulPayment()`

3. Sends admin approval email with:
   - Store details
   - Payment details
   - Transaction ID
   - **Approve link** (with secure token)
   - **Reject link** (with secure token)

4. Returns success message to user

**Code Location:**
- Backend: `backend/controllers/authController.js` → `completeSubscriptionPayment()`
- Service: `backend/services/subscriptionPaymentService.js` → `processSuccessfulPayment()`

---

### Step 4: Admin Receives Email
**Email:** Sent to `ADMIN_EMAIL` from `.env`

**Email Contains:**
- 🏪 Store Information
  - Store Name
  - Store ID
  - Owner Email
  
- 💳 Payment Details
  - Plan Type
  - Billing Cycle
  - Amount Paid
  - Transaction ID
  - Payment Status: Verified ✓
  
- 📋 Action Buttons
  - ✅ **Approve Store** (green button with secure link)
  - ❌ **Reject Store** (red button with secure link)

**Security:**
- Links contain JWT tokens that expire in 72 hours
- Tokens include subscription ID and action
- Cannot be reused or tampered with

**Code Location:**
- Email Template: `backend/utils/mailer.js` → `sendStoreApprovalEmail()`
- Token Generation: `backend/utils/approvalToken.js` → `generateApprovalToken()`

---

### Step 5: Admin Approval Action

#### Option A: Admin Clicks "Approve"
**Endpoint:** `POST /api/admin/approval/subscriptions/:id/approve?token=TOKEN`

**What happens:**
1. Token verified by middleware
2. Subscription updated:
   ```javascript
   {
     approval_status: 'approved',
     is_active: true,  // ✅ Store now active
     approved_at: NOW,
     approved_by: 'admin'
   }
   ```

3. Store status updated to 'active'

4. Confirmation email sent to admin

5. User can now login and access dashboard

**Code Location:**
- Backend: `backend/controllers/adminApprovalController.js` → `approveSubscription()`
- Routes: `backend/routes/adminApproval.js`

---

#### Option B: Admin Clicks "Reject"
**Endpoint:** `POST /api/admin/approval/subscriptions/:id/reject?token=TOKEN`

**What happens:**
1. Token verified by middleware
2. Subscription updated:
   ```javascript
   {
     approval_status: 'rejected',
     is_active: false,  // ❌ Store remains inactive
     rejected_at: NOW,
     rejected_by: 'admin',
     rejection_reason: 'optional reason'
   }
   ```

3. Store status remains 'pending'

4. Rejection email sent to admin

5. User cannot access dashboard (approval required)

**Code Location:**
- Backend: `backend/controllers/adminApprovalController.js` → `rejectSubscription()`

---

### Step 6: User Login
**Frontend:** `/login` (Login.js)
**Backend:** `POST /api/auth/login`

**What happens:**
1. User enters email & password
2. Backend checks:
   - User credentials (MongoDB)
   - Store approval status (Supabase)
   - Subscription status (Supabase)

3. If approved: User gets access token and redirected to dashboard
4. If pending: User sees "Pending approval" message
5. If rejected: User sees "Rejected" message

**Middleware Check:**
- `checkStoreApproval` middleware blocks access if not approved
- Located in: `backend/middleware/checkStoreApproval.js`

---

## 🔧 Configuration Required

### Backend .env File

```env
# Admin Email (receives approval requests)
ADMIN_EMAIL=your-admin@gmail.com

# SMTP Configuration (for sending emails)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password  # Get from Google App Passwords
FROM_EMAIL=your-email@gmail.com

# Public API Base URL (for approval links in email)
PUBLIC_API_BASE_URL=http://localhost:5000

# JWT Secret (for tokens)
JWT_SECRET=your-secure-secret-key

# Supabase
SUPABASE_URL=your-supabase-url
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# MongoDB (for authentication)
MONGODB_URI=mongodb://127.0.0.1:27017/billing_app
```

### Gmail App Password Setup
1. Go to Google Account Settings
2. Security → 2-Step Verification
3. App passwords → Generate new
4. Copy password to `SMTP_PASS`

---

## 📊 Database Schema

### Supabase Tables

#### stores
```sql
{
  id: UUID (PK),
  name: TEXT,
  owner: UUID (FK → users),
  owner_email: TEXT,
  status: 'active' | 'pending' | 'suspended',
  created_at: TIMESTAMP
}
```

#### subscriptions
```sql
{
  id: UUID (PK),
  store_id: UUID (FK → stores),
  plan_type: 'free' | 'medium' | 'pro',
  billing_cycle: 'monthly' | 'yearly' | NULL,
  payment_status: 'pending' | 'paid' | 'failed',
  approval_status: 'pending' | 'approved' | 'rejected',
  is_active: BOOLEAN,
  amount: DECIMAL,
  transaction_id: TEXT,
  trial_start_time: TIMESTAMP,
  trial_end_time: TIMESTAMP,
  approved_at: TIMESTAMP,
  approved_by: TEXT,
  created_at: TIMESTAMP
}
```

---

## 🧪 Testing the Flow

### 1. Test Free Plan (Quick Test)
```bash
1. Open http://localhost:5173/register
2. Fill in details
3. Select "Free Trial"
4. Click Register
5. Should redirect to dashboard immediately ✅
```

### 2. Test Paid Plan (Full Flow)
```bash
1. Open http://localhost:5173/register
2. Fill in details
3. Select "Medium" or "Pro"
4. Click Register
5. Should redirect to /payment
6. See QR code and payment details
7. Enter transaction ID (e.g., "TEST123")
8. Click "Confirm Payment"
9. Check admin email for approval request ✅
10. Click "Approve Store" in email
11. Login at /login
12. Should access dashboard ✅
```

### 3. Check Admin Email
- Make sure MongoDB is running
- Make sure backend is running
- Check spam folder if email doesn't arrive
- Verify SMTP settings in .env

---

## 🐛 Troubleshooting

### Issue: No email received
**Solution:**
1. Check SMTP configuration in .env
2. Verify ADMIN_EMAIL is correct
3. Check backend logs for email errors
4. Test SMTP credentials with online tool
5. Check spam/junk folder

### Issue: Approval link expired
**Solution:**
- Links expire in 72 hours
- User can request re-approval
- Admin can manually approve in dashboard at `/admin/stores`

### Issue: Payment but no subscription created
**Solution:**
1. Check storeId is passed from Register to Payment
2. Check backend logs for errors
3. Verify Supabase connection
4. Check subscriptions table in Supabase

### Issue: User can't login after approval
**Solution:**
1. Clear browser localStorage/sessionStorage
2. Check subscription.is_active = true in database
3. Check store.status = 'active' in database
4. Verify checkStoreApproval middleware

---

## 📁 Key Files Reference

### Frontend
- `frontend/src/components/Auth/Register.js` - Registration form
- `frontend/src/components/Auth/Payment.js` - Payment page
- `frontend/src/components/Auth/Login.js` - Login page
- `frontend/src/components/Subscription/Subscription.js` - Plan upgrade (existing users)

### Backend Controllers
- `backend/controllers/authController.js` - register, login, completeSubscriptionPayment
- `backend/controllers/subscriptionsController.js` - payment status
- `backend/controllers/adminApprovalController.js` - approve/reject actions

### Backend Services
- `backend/services/subscriptionService.js` - subscription CRUD
- `backend/services/subscriptionPaymentService.js` - payment processing
- `backend/services/adminService.js` - admin dashboard data

### Backend Routes
- `backend/routes/auth.js` - /api/auth/*
- `backend/routes/subscriptions.js` - /api/subscriptions/*
- `backend/routes/adminApproval.js` - /api/admin/approval/*
- `backend/routes/admin.js` - /api/admin/*

### Backend Middleware
- `backend/middleware/checkStoreApproval.js` - blocks unapproved stores
- `backend/middleware/verifyApprovalToken.js` - validates email link tokens
- `backend/middleware/auth.js` - JWT authentication

### Backend Utilities
- `backend/utils/mailer.js` - email sending functions
- `backend/utils/approvalToken.js` - token generation/verification

---

## ✅ Success Criteria

A working subscription flow should have:

1. ✅ User can register with any plan
2. ✅ Free plan users get immediate access
3. ✅ Paid plan users see payment page with QR
4. ✅ Payment submission creates pending subscription
5. ✅ Admin receives email with approve/reject links
6. ✅ Email links work and update subscription
7. ✅ Approved users can login and access dashboard
8. ✅ Unapproved users see pending message
9. ✅ All data correctly stored in Supabase
10. ✅ Error handling for each step

---

## 🚀 Deployment Notes

### Production Environment Variables
```env
PUBLIC_API_BASE_URL=https://your-domain.com
SMTP_HOST=your-production-smtp
ADMIN_EMAIL=admin@your-domain.com
JWT_SECRET=use-strong-random-secret
NODE_ENV=production
```

### Security Checklist
- [ ] Use strong JWT_SECRET
- [ ] Enable HTTPS
- [ ] Secure email credentials
- [ ] Rate limit API endpoints
- [ ] Monitor failed payment attempts
- [ ] Log approval actions
- [ ] Backup Supabase database regularly

---

## 📞 Support

For issues or questions about the subscription flow:
1. Check this documentation
2. Review backend logs
3. Check Supabase database records
4. Verify email configuration

---

**Last Updated:** March 1, 2026
**Version:** 1.0
