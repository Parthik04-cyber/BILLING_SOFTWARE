# Payment Approval Flow - Quick Start Guide

## What Was Implemented

A complete payment approval workflow for subscription upgrades:

- ✅ Users complete UPI payment and enter transaction ID
- ✅ Payment status saved (success/failed/pending)
- ✅ SubscriptionRequest entry created with PAID status but Approval = Pending
- ✅ Email notification sent to admin (parthikchadoata@gmail.com)
- ✅ Admin can review and approve/reject in dashboard
- ✅ Subscription activates only after admin approval

## 5-Minute Setup

### 1. Verify Backend Routes

The payment completion endpoint is available at:
```
POST /api/auth/subscription-payment/complete
```

No configuration needed - it's already integrated!

### 2. Required .env Variables (Backend)

For email notifications to work, ensure these are set:

```sh
# SMTP Configuration (for sending emails)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-specific-password
FROM_EMAIL=your-email@gmail.com

# Admin email is hard-coded to: parthikchadoata@gmail.com
# (Update in backend/utils/mailer.js if needed)
```

### 3. Start the Application

```bash
# Terminal 1 - Backend
cd backend
npm start

# Terminal 2 - Frontend  
cd frontend
npm start

# Visit http://localhost:3000
```

## User Flow - Step by Step

### Step 1: Register with Paid Plan

1. Go to http://localhost:3000/register
2. Fill registration form
3. Select "Medium" or "Pro" plan during registration
4. Click "Register"
5. Redirected to Payment page

### Step 2: Complete Payment

At the Payment page:

1. See UPI QR code with plan details
2. Scan QR with any UPI app (GPay, PhonePe, Paytm, BHIM)
3. Complete the payment (₹1 for Medium, ₹3 for Pro)
4. Copy the transaction ID from UPI app
5. Enter Transaction ID in the form
6. Click "Confirm Payment"
7. See "✓ Payment successful!" confirmation
8. Automatically redirected to login

### Step 3: Login and Check Status

1. Login with the credentials used in registration
2. Go to Subscription page
3. See alert: "⏳ Your subscription is under review. Please wait for payment confirmation."

## Admin Flow - Step by Step

### Step 1: Login as Admin

1. Go to http://localhost:3000/login
2. Use admin credentials:
   - Username: admin
   - Password: (whatever is set in your database)

### Step 2: View Subscription Requests

1. Go to Admin Dashboard
2. Click "Subscription Requests" in sidebar
3. See list of all payment requests with:
   - User name/email
   - Plan type (medium/pro)
   - Amount paid
   - Payment status (pending/paid)
   - Approval status (pending/approved/rejected)

### Step 3: Approve Payment

For each request:

1. Click payment status to mark as "Paid" if pending
2. Click "Approve" button
3. Subscription becomes active immediately
4. User gains access to paid plan features

### Step 4: Alternative - Reject Payment

1. Click "Reject" button to decline payment
2. User will see "❌ Your subscription request was rejected"
3. User can submit new request and try again

## Key Endpoints

### For Users (Authenticated, No Store Required)

**Submit Payment:**
```
POST /api/auth/subscription-payment/complete
Body: {
  transactionId: "UTR123456",
  paymentStatus: "success",
  planType: "medium",
  billingCycle: "monthly",
  amount: 1
}
```

**Get Current Subscription:**
```
GET /api/subscription/current
```

**Get Pending Request:**
```
GET /api/subscription/request
```

### For Admin (Admin Role Required)

**List All Requests:**
```
GET /api/admin/subscription-requests
```

**Approve Request:**
```
PATCH /api/admin/subscription-requests/:id/approve
```

**Reject Request:**
```
PATCH /api/admin/subscription-requests/:id/reject
```

**Mark as Paid:**
```
PATCH /api/admin/subscription-requests/:id/mark-paid
```

## Email Notifications

### When Admin Receives Email

Admin receives email at `parthikchadoata@gmail.com` with:

**Subject:** "New Subscription Payment - Pending Approval [Medium Plan]"

**Email Content Includes:**
- User ID
- Plan type (Medium/Pro)
- Amount (₹1 or ₹3)
- Transaction ID (what user entered)
- Payment Status (Success/Failed/Pending)
- Link to admin dashboard to approve

### Email Types

1. **Success Email** - New payment received, needs review
2. **Failed Email** - Payment failed, user needs to retry
3. **Pending Email** - Payment status unclear, needs manual verification

## Database Records

### Payment Record Created
```
{
  user: userId,
  subscriptionRequest: requestId,
  amount: 1,
  method: "upi",
  status: "paid",
  paymentType: "subscription",
  transactionId: "UTR123456",
  paymentDate: <timestamp>
}
```

### SubscriptionRequest Updated
```
{
  userId: userId,
  planType: "medium",
  billingCycle: "monthly",
  amount: 1,
  paymentStatus: "paid",           ← Changed from 'pending'
  approvalStatus: "pending",       ← Waiting for admin
  paymentConfirmedAt: <timestamp>  ← Set to now
}
```

### Subscription Record Created (After Admin Approval)
```
{
  userId: userId,
  planType: "medium",
  billingCycle: "monthly",
  startDate: <now>,
  endDate: <30 days from now>,
  status: "active"
}
```

## Testing Scenarios

### Scenario 1: Successful Payment → Approved

1. Register as new user with Medium plan
2. Scan QR code, complete payment (₹1)
3. Enter transaction ID (e.g., "TEST123")
4. See success message
5. Login as admin
6. Find request in Subscription Requests
7. Click "Approve"
8. Login back as user
9. Verify subscription is "active"
10. ✅ Can use paid features

### Scenario 2: Payment Pending → Manual Review

1. Register with Pro plan (₹3)
2. Enter transaction ID for a "pending" status payment
3. Admin receives email: "Payment Pending Review"
4. Admin clicks "Mark as Paid" when bank confirms
5. Admin clicks "Approve"
6. Subscription activates
7. ✅ User is notified

### Scenario 3: Payment Failed → Retry

1. Register, enter invalid transaction ID
2. Backend prevents (but can simulate with pending status)
3. Admin sees "Failed" payment in dashboard
4. Admin rejects (or user tries again)
5. User can submit new payment request
6. Process repeats
7. ✅ On success, approval happens

## Frontend Components

### Payment.js - Registration Payment Page
**Path:** `frontend/src/components/Auth/Payment.js`

**Features:**
- Displays UPI QR code
- Shows plan details
- Form to enter transaction ID
- Submits to backend
- Shows success/error messages

### Subscription.js - User Subscription Page
**Path:** `frontend/src/components/Subscription/Subscription.js`

**Features:**
- Plan selection cards
- Multi-step payment modal (confirm → payment → success)
- Shows subscription status
- "Payment Pending" alert if waiting for admin
- "Approved" alert when subscription active

### AdminSubscriptionRequests.js - Admin Dashboard
**Path:** `frontend/src/components/Admin/AdminSubscriptionRequests.js`

**Features:**
- List all subscription requests
- Filter by status
- Search by name/email
- Approve/Reject buttons
- Mark as paid button
- Summary statistics

## Backend Services

### Payment Service
**Path:** `backend/services/paymentService.js`

**New Function:** `handleSubscriptionPaymentCompletion()`
- Creates Payment record
- Creates/Updates SubscriptionRequest
- Sends admin notification
- Returns structured response

### Mailer Service
**Path:** `backend/utils/mailer.js`

**New Function:** `sendSubscriptionPaymentNotification()`
- Sends HTML emails to admin
- Different templates for success/failed/pending
- Includes transaction details
- Professional formatting

## Configuration Options

### Change Admin Email
Edit `backend/utils/mailer.js`:
```javascript
const adminEmail = 'parthikchadoata@gmail.com'; // ← Change here
```

### Change Plan Amounts
Edit `frontend/src/config/upiConfig.js`:
```javascript
export const PLAN_AMOUNTS = {
  medium: 1,  // ← Change amount
  pro: 3      // ← Change amount
};
```

### Change UPI Details
Edit `frontend/src/config/upiConfig.js`:
```javascript
export const UPI_CONFIG = {
  upiId: 'parthikchadotara-1@okicici',  // ← Change to your UPI ID
  merchantName: 'Your Store Name',       // ← Change to your name
  currency: 'INR'
};
```

## Common Issues & Solutions

### Issue: Email Not Sending
**Solution:**
- Verify SMTP settings in .env
- Use App-Specific Password for Gmail (not regular password)
- Check spam folder
- Verify email address is correct

### Issue: Transaction ID Not Accepted
**Solution:**
- Refresh page
- Ensure you're entering correct transaction ID from UPI app
- Check for extra spaces/typos
- Contact admin if still failing

### Issue: Can't Find Payment Request in Admin Dashboard
**Solution:**
- Ensure you're logged in as admin
- Refresh the page
- Check if pagination moved it to next page
- Search by user email in search box

### Issue: Subscription Not Activating After Approval
**Solution:**
- Verify you're logged in as same user
- Refresh the Subscription page
- Check browser console for errors
- Verify admin actually clicked "Approve" (not just "Mark as Paid")

## Support

If you encounter issues:

1. **Check Backend Logs** - Look for errors in terminal running `npm start`
2. **Check Frontend Console** - Open DevTools (F12) → Console tab
3. **Database Check** - Verify records exist:
   - Payment collection
   - SubscriptionRequest collection
   - Subscription collection
4. **Email Check** - Verify SMTP is configured correctly
5. **Auth Check** - Ensure user is authenticated (JWT token valid)

## What's Different from Before

**Before:**
- Users registered with plan but no payment
- No subscription approval flow
- Subscriptions created immediately
- No admin oversight

**After:**
- Users pay via UPI with transaction ID
- Payment saved with status (success/failed/pending)
- SubscriptionRequest created with PAID but Approval=Pending
- Admin must review and approve
- Subscription only activates after admin approval
- Email notifications keep admin informed

## Next Steps

1. ✅ Implement payment gateway webhooks (Razorpay, PhonePe)
2. ✅ Add auto-renewal on subscription expiry
3. ✅ Add SMS notifications
4. ✅ Add payment reconciliation
5. ✅ Add subscription analytics

---

**Ready to test?** Start with the 5-minute setup and run through the user flow!
