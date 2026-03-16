# Subscription Flow - Quick Start Guide

## 🚀 Quick Setup (5 Minutes)

### 1. Configure Email Settings
Edit `backend/.env`:
```env
# Required: Admin email to receive approval requests
ADMIN_EMAIL=your-email@gmail.com

# Required: Gmail SMTP settings
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password    # Generate from Google Account
FROM_EMAIL=your-email@gmail.com

# Required: For approval links in email
PUBLIC_API_BASE_URL=http://localhost:5000
```

### 2. Get Gmail App Password
1. Go to https://myaccount.google.com/apppasswords
2. Generate app password for "Mail"
3. Copy to `SMTP_PASS` in `.env`

### 3. Start Services
```bash
# Terminal 1: Start MongoDB
mongod

# Terminal 2: Start Backend
cd backend
npm start

# Terminal 3: Start Frontend
cd frontend
npm start
```

### 4. Test the Flow

#### Test Free Plan (Quick):
1. Open http://localhost:5173/register
2. Fill form, select "Free Trial"
3. Click Register → Should redirect to dashboard ✅

#### Test Paid Plan (Full Flow):
1. Open http://localhost:5173/register
2. Fill form, select "Medium" or "Pro"
3. Click Register → Redirects to payment page
4. Enter transaction ID (e.g., "TEST12345")
5. Click "Confirm Payment"
6. Check your admin email for approval request 📧
7. Click "✅ Approve Store" button in email
8. User can now login and access dashboard ✅

---

## 📧 What Admin Will Receive

**Subject:** 🔔 Store Approval Required - [Store Name] (Medium Plan)

**Contains:**
- Store details (name, owner, email)
- Payment details (amount, transaction ID)
- Two buttons:
  - ✅ **Approve Store** (green) - Activates the store
  - ❌ **Reject Store** (red) - Rejects the request

**Clicking approve:**
- Store status → `active`
- Subscription status → `approved` & `is_active: true`
- User can login and use the system

---

## 🔍 Verification Checklist

### Backend Running?
```bash
curl http://localhost:5000/api/health
# Should return: {"status":"ok"}
```

### MongoDB Running?
```bash
mongosh
# Should connect successfully
```

### Email Configured?
Check backend console for:
```
✅ Store approval email sent for subscription ID: xxx
```

If you see: `⚠️ sendStoreApprovalEmail skipped: SMTP not configured`
→ Fix email settings in .env

### Supabase Connected?
Check backend console on startup:
```
✅ Connected to MongoDB
```

---

## 🐛 Common Issues

### "Email not received"
- Check spam/junk folder
- Verify `ADMIN_EMAIL` is correct
- Check `SMTP_PASS` is app password (not regular password)
- Look for email errors in backend console

### "Approval link expired"
- Links expire in 72 hours
- Admin can manually approve at `/admin/stores`

### "Cannot access dashboard after approval"
- Clear browser cache/storage
- Check database: `subscription.is_active` should be `true`
- Check database: `store.status` should be `active`

---

## 📊 Database Records to Check

### After Registration (Paid Plan):
**Supabase → stores table:**
```sql
status: 'pending'  -- Not 'active' yet
```

**Supabase → subscriptions table:**
```sql
payment_status: 'paid'
approval_status: 'pending'  -- Waiting for admin
is_active: false            -- Not active yet
transaction_id: 'user-entered-id'
amount: 1 or 3
```

### After Admin Approval:
**Supabase → stores table:**
```sql
status: 'active'  -- ✅ Changed
```

**Supabase → subscriptions table:**
```sql
approval_status: 'approved'  -- ✅ Changed
is_active: true              -- ✅ Changed
approved_at: timestamp
approved_by: 'admin'
```

---

## 🎯 User Flow Summary

```
1. Register → Create user + store (pending) + subscription (paid, pending approval)
2. Pay → Submit transaction ID
3. Wait → Admin receives email
4. Admin Approves → Store activated
5. Login → Access dashboard
```

**Free Plan:** Steps 1 → Skip 2-4 → Go to 5 immediate

**Paid Plan:** Steps 1 → 2 → 3 → 4 → 5 complete

---

## 📞 Need Help?

See detailed guide: [SUBSCRIPTION_FLOW_GUIDE.md](./SUBSCRIPTION_FLOW_GUIDE.md)

---

**Ready to test!** 🚀
