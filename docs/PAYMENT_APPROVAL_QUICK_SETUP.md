# Payment Approval Workflow - Quick Setup Guide

## 🚀 Quick Start (5 minutes)

### Step 1: Install Dependencies
All dependencies are already in your `package.json`. If you haven't installed them yet:

```bash
cd backend
npm install
```

### Step 2: Update Environment Variables

Add these to your `backend/.env`:

```env
# Payment Approval Workflow
PUBLIC_API_BASE_URL=http://localhost:5000

# Email Configuration (required for approval emails)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
FROM_EMAIL=your-email@gmail.com

# Admin Email (receives approval requests)
ADMIN_EMAIL=admin@example.com
```

### Step 3: Update Supabase Schema

Run these SQL commands in your Supabase dashboard (SQL Editor):

```sql
-- Add approval workflow columns to stores table
ALTER TABLE stores ADD COLUMN IF NOT EXISTS approval_status VARCHAR(50) DEFAULT 'pending';
ALTER TABLE stores ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT false;

-- Update subscriptions table for approval workflow
ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS payment_status VARCHAR(50) DEFAULT 'pending';
ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS approval_status VARCHAR(50) DEFAULT 'pending';
ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT false;
ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS amount DECIMAL(10,2);
ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS transaction_id VARCHAR(255) UNIQUE;
ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS gateway_response JSONB;
```

### Step 4: Start Server

```bash
cd backend
npm start
```

You should see:
```
✅ Server running on port 5000
📝 Visit http://localhost:5000/api/health
```

## 📋 Testing the Workflow

### Test 1: Complete a Payment

```bash
curl -X POST http://localhost:5000/api/subscriptions/payment/complete \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "planType": "pro",
    "billingCycle": "yearly",
    "amount": 432,
    "transactionId": "TEST123456",
    "paymentStatus": "success"
  }'
```

**Expected Response** (201):
```json
{
  "success": true,
  "subscription": {
    "approval_status": "pending",
    "is_active": false
  },
  "message": "Payment successful! Store approval is pending from admin...",
  "emailSent": true
}
```

### Test 2: Check Admin Email

Check your admin email inbox (configured in ADMIN_EMAIL). You should see an email with:
- Store details
- Plan type & amount paid
- ✅ Approve button
- ❌ Reject button

Click the **Approve** button in the email to approve the store.

### Test 3: Verify Store is Now Active

```bash
curl http://localhost:5000/api/subscriptions/payment/status \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**Expected Response**:
```json
{
  "approvalStatus": "approved",
  "isActive": true
}
```

Now the store can access the dashboard!

## 🔍 Workflow Verification Checklist

After setup, verify each step:

- [ ] **Payment API** works: `POST /api/subscriptions/payment/complete` returns 201
- [ ] **Email sent**: Admin email configured and SMTP working
- [ ] **Approval link**: Email contains clickable approve/reject buttons
- [ ] **Token verification**: Approval link validates and updates status
- [ ] **Dashboard access**: Approved stores can access dashboard
- [ ] **Blocked access**: Unapproved stores get 403 error

## 🛠️ Troubleshooting

### Email Not Sending?

1. Check SMTP configuration in `.env`:
   ```bash
   # Gmail: Use App Password, not regular password
   # See: https://support.google.com/accounts/answer/185833
   ```

2. Verify ADMIN_EMAIL is set:
   ```env
   ADMIN_EMAIL=your-admin@example.com
   ```

3. Check logs for SMTP errors:
   ```bash
   npm start  # Look for "sendStoreApprovalEmail" messages
   ```

### Approval Link Not Working?

1. Check token hasn't expired (72 hours):
   ```bash
   # Time can be adjusted in backend/utils/approvalToken.js
   # expiresIn = 72 * 60 * 60 (in seconds)
   ```

2. Verify PUBLIC_API_BASE_URL in `.env`:
   ```env
   PUBLIC_API_BASE_URL=http://localhost:5000  # Development
   PUBLIC_API_BASE_URL=https://api.example.com  # Production
   ```

3. Check browser console for CORS errors

### Payment Not Being Tracked?

1. Verify Supabase connection:
   ```bash
   curl http://localhost:5000/api/health
   ```

2. Check subscriptions table has payment_status column:
   ```sql
   SELECT column_name FROM information_schema.columns 
   WHERE table_name = 'subscriptions';
   ```

## 📚 API Overview

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/subscriptions/payment/complete` | POST | Submit payment completion |
| `/api/subscriptions/payment/status` | GET | Check payment & approval status |
| `/api/admin/approval/subscriptions/:id/approve` | POST | Approve via email link (token auth) |
| `/api/admin/approval/subscriptions/:id/reject` | POST | Reject via email link (token auth) |
| `/api/admin/approval/subscriptions/pending` | GET | List pending approvals (admin only) |
| `/api/admin/approval/subscriptions/:id/status` | GET | Check specific approval status (admin only) |

## 🔐 Security Details

```javascript
// Approval tokens are:
- Cryptographically signed with JWT_SECRET
- Valid for 72 hours only
- Unique per subscription
- Contains action (approve/reject)
- Can only be used once
```

## 📱 Frontend Integration

```javascript
// 1. After payment, send completion request
POST /api/subscriptions/payment/complete

// 2. Response will have approval_status = 'pending'
// 3. Poll for status every 5 seconds
GET /api/subscriptions/payment/status

// 4. When approvalStatus === 'approved', redirect to dashboard
// 5. If still 'pending', show "Awaiting admin approval..."
```

## 🎯 Key Features

✅ **Secure Approval Links** - Email-based approval with JWT tokens
✅ **Automatic Email** - Admin notified immediately after payment
✅ **Dashboard Blocking** - Non-approved stores can't access dashboard
✅ **Free Trial Auto-Approved** - Free plans bypass approval
✅ **Expiration Handling** - Tokens expire after 72 hours
✅ **Status Tracking** - Stores can check approval status anytime
✅ **Admin Dashboard** - View all pending approvals and approve/reject

## 📖 Full Documentation

See `docs/PAYMENT_APPROVAL_WORKFLOW.md` for:
- Complete API documentation
- Workflow diagrams
- Database schema
- Email template samples
- Advanced troubleshooting
- Production deployment checklist

## ⚡ Next Steps

1. **Frontend Integration**: Update payment form to call `/api/subscriptions/payment/complete`
2. **Email Template Customization**: Edit email templates in `backend/utils/mailer.js`
3. **Admin Dashboard**: Create UI for viewing pending approvals
4. **Status Polling**: Implement frontend status checking on payment completion page
5. **Approval Notifications**: Send email to store owner when approved/rejected

## 📞 Support

For issues or questions:
1. Check `docs/PAYMENT_APPROVAL_WORKFLOW.md` troubleshooting section
2. Review API responses for error messages
3. Check server logs: `npm start`
4. Verify environment variables are set correctly
