# Quick Setup Guide - Store Subscription & Activation Flow

## Summary of Changes

This implementation adds a complete **subscription and store activation workflow** with:
- ✅ **Free Trial**: 10-minute read-only demo
- ✅ **Paid Plans**: Month/year billing for Medium & Pro tiers  
- ✅ **Admin Approval**: Require admin approval before paid stores activate
- ✅ **Auto Expiry**: Automatic redirects when subscriptions expire

### What's New

**Backend**:
- `config/supabase.js` - Supabase client configuration
- `services/subscriptionService.js` - Core subscription business logic
- `controllers/subscriptionController.js` - User subscription endpoints
- `controllers/adminSubscriptionController.js` - Admin approval/rejection
- `middleware/subscriptionMiddleware.js` - Subscription validation
- `routes/subscriptions.js` - Subscription API routes
- Dependency: `@supabase/supabase-js`

**Frontend**:
- `WaitingForApproval.js` - Pending approval page
- `ApprovalRejected.js` - Rejection notification page
- `TrialExpired.js` - Trial expiry page
- `AdminSubscriptions.js` - Admin approval panel
- CSS files for styling all new pages

**Database**:
- `supabase/migrations/20260223_001_store_subscription_approval_flow.sql`
- New tables: subscriptions
- New columns: stores (payment_status, approval_status, is_active)
- Helper functions: is_subscription_expired, can_access_store, get_subscription_status

---

## Step-by-Step Setup

### 1. Create Supabase Project
- Go to https://supabase.com
- Create new project
- Wait for project to be ready
- Copy project URL and keys

### 2. Update Environment Variables

**Backend** - Create/update `backend/.env`:
```env
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_KEY=your-service-role-key
```

**Frontend** - Create/update `frontend/.env`:
```env
REACT_APP_SUPABASE_URL=https://your-project.supabase.co
REACT_APP_SUPABASE_ANON_KEY=your-anon-key
```

### 3. Apply Database Migration

**Option A**: Using Supabase Studio
1. Go to SQL Editor in Supabase dashboard
2. Create new query
3. Copy entire contents of `supabase/migrations/20260223_001_store_subscription_approval_flow.sql`
4. Paste and execute

**Option B**: Using CLI
```bash
cd supabase
supabase db push
```

### 4. Install Backend Dependencies
```bash
cd backend
npm install
npm start
```

Should see:
```
✅ Supabase connected
🚀 Server running on port 5000
```

### 5. Install Frontend Dependencies
```bash
cd frontend
npm install
npm start
```

Should open at `http://localhost:3000`

### 6. Test the Flow

**Free Trial Test**:
1. Register new account: `test@example.com` / password
2. See dashboard (read-only)
3. Wait 10 minutes OR go to console: `sessionStorage.clear(); location.href='/trial-expired/:storeId'`
4. Should redirect to trial expired page

**Paid Plan Test**:
1. Register new account: `paid@example.com` / password
2. Click "Upgrade" → select Pro plan
3. Complete payment flow
4. Should redirect to `/waiting-for-approval/:storeId`

**Admin Approval Test**:
1. Login to admin account (role: admin)
2. Go to Admin Panel → Subscriptions
3. See pending subscription request
4. Click "Approve" to activate store
5. User can now access dashboard

---

## Key Endpoints

### Public
- `GET /subscriptions/pricing` - Get pricing info

### User Subscriptions
- `GET /subscriptions/:storeId` - Get store subscription
- `GET /subscriptions/:storeId/status` - Get detailed status
- `POST /subscriptions/:storeId/create-free-trial` - Create trial
- `POST /subscriptions/:storeId/request-paid-plan` - Request paid plan
- `POST /subscriptions/:subscriptionId/confirm-payment` - Confirm payment

### Admin
- `GET /admin/subscriptions/pending` - List pending approvals
- `POST /admin/subscriptions/:id/approve` - Approve subscription
- `POST /admin/subscriptions/:id/reject` - Reject with reason

---

## Subscription States

| State | Trial/Paid | Status | Access |
|-------|-----------|--------|--------|
| Active | Both | ✅ Approved | ✅ YES |
| Awaiting Approval | Paid | 🕐 Pending | ❌ NO |
| Rejected | Paid | ❌ Rejected | ❌ NO |
| Expired | Both | ⏰ Expired | ❌ NO |

---

## Workflow Diagram

```
┌─────────────────────────────────────────────────────────┐
│                    USER REGISTRATION                     │
└────────────────────────┬────────────────────────────────┘
                         │
                  ┌──────▼──────┐
                  │ Free Trial?  │
                  └──┬────────┬──┘
              YES  │        │  NO
                   │        │
         ┌─────────▼──┐   ┌─▼──────────────┐
         │ Auto       │   │ Request Paid   │
         │ Approve &  │   │ Plan + Payment │
         │ Activate   │   └────┬───────┬───┘
         └────┬───────┘       │       │
         YES  │               │       │
         ┌────▼───────────────▼──┐    │
         │ Payment Status: Paid   │    │
         └────┬────────────────────┘   │
              │                        │
         ┌────▼──────────────────┐    │ PAYMENT
         │ Awaiting Approval     │    │ FAILED
         │ (Redirect to waiting) │    │
         └────┬──────────────────┘    │
              │                       │
        ┌─────┴────┬────────┐        │
        │           │        │       │
    ┌───▼──┐   ┌───▼──┐   ┌─▼──┐    │
    │APPROVE│   │REJECT│   │Wait│    │
    └───┬──┘   └───┬──┘   └─┬──┘    │
        │          │        │ (Pause)
        │          │        │
    ┌───▼────────┐ │    ┌────┴────────────┐
    │ Activated  │ │    │ Subscription    │
    │ Dashboard  │ │    │ Request Pending │
    │ Access     │ │    └────────────────┘
    └────────────┘ │
                   │
              ┌────▼──────────────┐
              │ Rejected Status   │
              │ Redirect to       │
              │ Rejection Page    │
              └───────────────────┘
```

---

## File Checklist

Run these commands to verify all files are in place:

```bash
# Backend services
ls backend/services/subscriptionService.js
ls backend/controllers/subscriptionController.js
ls backend/controllers/adminSubscriptionController.js
ls backend/middleware/subscriptionMiddleware.js
ls backend/routes/subscriptions.js
ls backend/config/supabase.js

# Frontend components
ls frontend/src/components/Auth/WaitingForApproval.js
ls frontend/src/components/Auth/ApprovalRejected.js
ls frontend/src/components/Auth/TrialExpired.js
ls frontend/src/components/Admin/AdminSubscriptions.js

# Database
ls supabase/migrations/20260223_001_store_subscription_approval_flow.sql

# Documentation
ls SUBSCRIPTION_IMPLEMENTATION_GUIDE.md
ls .env.example
```

---

## Troubleshooting

### Backend won't start: "Cannot find module @supabase"
**Fix**: Run `npm install` in backend directory

### Supabase error: "RLS policy violation"
**Fix**: Ensure RLS policies are enabled - check migration ran correctly

### Frontend showing "Cannot GET /waiting-for-approval"
**Fix**: Check App.js has new routes imported and configured

### Admin can't see pending subscriptions
**Fix**: Verify user has admin role and payment_status='paid' exists in DB

### Trial not expiring after 10 minutes
**Fix**: Check middleware is applied to protected routes

---

## Production Deployment

Before going live:

1. **Supabase**:
   - Enable RLS on all tables
   - Set up backups
   - Configure custom domain
   - Set strong JWT secret

2. **Backend**:
   - Set `NODE_ENV=production`
   - Use SUPABASE_SERVICE_KEY (not anon key)
   - Configure production CORS origins
   - Enable rate limiting

3. **Frontend**:
   - Build: `npm run build`
   - Deploy to hosting (Vercel, Netlify, etc.)
   - Update API_URL to production backend

4. **Database**:
   - Run migration on production Supabase
   - Test all subscription flows
   - Monitor error logs

---

## Support & Documentation

- **Supabase Docs**: https://supabase.com/docs
- **Full Implementation Guide**: `SUBSCRIPTION_IMPLEMENTATION_GUIDE.md`
- **Migration SQL**: `supabase/migrations/20260223_001_store_subscription_approval_flow.sql`

---

**Implementation Complete!** 🎉

Your subscription and store activation system is ready to use. Follow the setup steps above to get started.
