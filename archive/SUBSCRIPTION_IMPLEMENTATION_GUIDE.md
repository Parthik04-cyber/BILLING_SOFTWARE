# Subscription & Store Activation Flow - Implementation Guide

## Overview

This implementation provides a complete subscription and store activation workflow with:
- **Free Trial**: 10-minute demo access (read-only)
- **Paid Plans**: Medium & Pro with monthly/yearly billing
- **Admin Approval**: Stores requiring approval before activation
- **Expiry Handling**: Automatic redirect when subscriptions expire

---

## Architecture Overview

### Database Schema (Supabase PostgreSQL)

#### Tables
- **stores**: Updated with `payment_status`, `approval_status`, `is_active`
- **subscriptions**: One per store with trial/paid plan details
- **payments**: Payment records with transaction information

#### Key Functions
- `is_subscription_expired()`: Checks trial or paid plan expiry
- `can_access_store()`: Validates user can access store
- `get_subscription_status()`: Returns detailed subscription state

**Migration File**: `supabase/migrations/20260223_001_store_subscription_approval_flow.sql`

---

## Backend Implementation

### Configuration

Add to `.env`:
```env
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_KEY=your-service-key  # For admin operations
```

### Services

#### `backend/services/subscriptionService.js`
Core subscription logic:
- Create free trial subscriptions
- Create paid plan requests
- Manage approval/rejection workflow
- Check expiry and status

**Key Methods:**
```javascript
createFreeTrialSubscription(storeId)
createPaidSubscriptionRequest(storeId, planType, billingCycle)
approveSubscription(subscriptionId)
rejectSubscription(subscriptionId, reason)
getSubscriptionStatus(storeId)
isSubscriptionExpired(subscriptionId)
```

### Controllers

#### `backend/controllers/subscriptionController.js`
User-facing endpoints:
- `GET /subscriptions/:storeId` - Get subscription
- `GET /subscriptions/:storeId/status` - Get detailed status
- `POST /subscriptions/:storeId/create-free-trial` - Create trial
- `POST /subscriptions/:storeId/request-paid-plan` - Request paid plan
- `POST /subscriptions/:subscriptionId/confirm-payment` - Confirm payment

#### `backend/controllers/adminSubscriptionController.js`
Admin operations:
- `GET /admin/subscriptions/pending` - List pending approvals
- `POST /admin/subscriptions/:id/approve` - Approve subscription
- `POST /admin/subscriptions/:id/reject` - Reject subscription

### Middleware

#### `backend/middleware/subscriptionMiddleware.js`
Validation middleware:
- `checkSubscriptionValidity()` - Blocks access if subscription invalid
- `checkTrialExpiry()` - Checks trial expiration
- `checkPaidPlanExpiry()` - Checks paid plan expiration

**Usage:**
```javascript
router.get('/dashboard', 
  authMiddleware,
  checkSubscriptionValidity,
  (req, res) => { /* route handler */ }
);
```

### Routes

#### `backend/routes/subscriptions.js`
```
GET    /subscriptions/pricing
GET    /subscriptions/:storeId
GET    /subscriptions/:storeId/status
POST   /subscriptions/:storeId/create-free-trial
POST   /subscriptions/:storeId/request-paid-plan
POST   /subscriptions/:subscriptionId/confirm-payment
GET    /admin/subscriptions/pending
POST   /admin/subscriptions/:id/approve
POST   /admin/subscriptions/:id/reject
```

---

## Frontend Implementation

### Pages

#### 1. Waiting for Approval
**Path**: `/waiting-for-approval/:storeId`
**Component**: `frontend/src/components/Auth/WaitingForApproval.js`
**Shows**: User waiting for admin to approve paid plan subscription
**Features**:
- Displays subscription details
- Auto-checks status every 10 seconds
- Redirects to dashboard when approved
- Redirects to rejection page if rejected

#### 2. Approval Rejected
**Path**: `/approval-rejected/:storeId`
**Component**: `frontend/src/components/Auth/ApprovalRejected.js`
**Shows**: Rejection message from admin
**Features**:
- Displays rejection reason
- Option to try different plan
- Support contact info

#### 3. Trial Expired
**Path**: `/trial-expired/:storeId`
**Component**: `frontend/src/components/Auth/TrialExpired.js`
**Shows**: After 10-minute trial expires
**Features**:
- Shows feature highlights
- Quick pricing preview
- Upgrade prompt

#### 4. Admin Subscriptions Panel
**Path**: `/admin/subscriptions`
**Component**: `frontend/src/components/Admin/AdminSubscriptions.js`
**Shows**: Admin panel for managing pending subscriptions
**Features**:
- Table of pending approvals
- Approve button
- Reject button with reason modal
- Auto-refresh every 30 seconds

### Auth Context Updates

**File**: `frontend/src/context/AuthContext.js`

**New Methods**:
```javascript
getSubscriptionRedirectPath(status, storeId)
  // Returns redirect path if user can't access dashboard, null if OK

fetchSubscriptionStatus(storeId)
  // Fetches current subscription status from server
```

**Usage in Components**:
```javascript
const { getSubscriptionRedirectPath, fetchSubscriptionStatus } = useAuth();

// On dashboard access:
const status = await fetchSubscriptionStatus(storeId);
const redirectPath = getSubscriptionRedirectPath(status, storeId);
if (redirectPath) {
  navigate(redirectPath);
}
```

### Routing

**File**: `frontend/src/App.js`

New routes added:
```jsx
<Route path="/waiting-for-approval/:storeId" element={<WaitingForApproval />} />
<Route path="/approval-rejected/:storeId" element={<ApprovalRejected />} />
<Route path="/trial-expired/:storeId" element={<TrialExpired />} />
```

---

## Subscription Status Flow

### Free Trial (10 minutes)
```
User Registers
    ↓
Auto-create Free Subscription
├─ plan_type: 'free'
├─ trial_start_time: NOW
├─ trial_end_time: NOW + 10 minutes
├─ is_active: true (auto-approved)
└─ approval_status: 'approved'
    ↓
User can access dashboard (READ-ONLY)
    ↓
[After 10 minutes]
    ↓
Auto-redirect to /trial-expired/:storeId
    ↓
Prompt to upgrade
```

### Paid Plan Request
```
User selects Medium/Pro plan
    ↓
User completes payment
    ↓
POST /subscriptions/:storeId/request-paid-plan
    ↓
Create Subscription
├─ plan_type: 'medium' | 'pro'
├─ billing_cycle: 'monthly' | 'yearly'
├─ payment_status: 'paid'
├─ approval_status: 'pending'
└─ is_active: false
    ↓
POST /subscriptions/:subscriptionId/confirm-payment
    ↓
Redirect to /waiting-for-approval/:storeId
```

### Admin Approval
```
Admin sees pending subscription
    ↓
Clicks "Approve" button
    ↓
POST /admin/subscriptions/:id/approve
    ↓
Update Subscription
├─ approval_status: 'approved'
├─ is_active: true
├─ subscription_start_date: NOW
└─ subscription_end_date: NOW + 1 month/year (based on cycle)
    ↓
Update Store
├─ approval_status: 'approved'
└─ is_active: true
    ↓
User can access dashboard
```

### Admin Rejection
```
Admin sees pending subscription
    ↓
Clicks "Reject" button
    ↓
Admin enters rejection reason (optional)
    ↓
POST /admin/subscriptions/:id/reject
    ↓
Update Subscription
├─ approval_status: 'rejected'
├─ is_active: false
└─ rejection_reason: '...'
    ↓
User redirected to /approval-rejected/:storeId
```

---

## Integration Checklist

### Backend Setup
- [ ] Install `@supabase/supabase-js` package
- [ ] Configure Supabase credentials in `.env`
- [ ] Run migration: `20260223_001_store_subscription_approval_flow.sql`
- [ ] Verify Supabase client in `backend/config/supabase.js`
- [ ] Test subscription service endpoints

### Database
- [ ] Create Supabase project
- [ ] Run migration to create tables and functions
- [ ] Enable Row Level Security (RLS) policies
- [ ] Test helper functions

### Frontend Setup
- [ ] Update `App.js` with new routes
- [ ] Update `AuthContext.js` with status checks
- [ ] Copy all new component files
- [ ] Test navigation on each status

### Testing
- [ ] Test free trial flow (10 minutes)
- [ ] Test paid plan request
- [ ] Test admin approval/rejection
- [ ] Test expiry redirects
- [ ] Test permission checks on protected routes

---

## API Response Examples

### Get Subscription Status
**Request**: `GET /subscriptions/:storeId/status`

**Active Subscription**:
```json
{
  "success": true,
  "data": {
    "status": "active",
    "reason": "pro plan is active and accessible",
    "canAccess": true,
    "isExpired": false
  }
}
```

**Trial Expired**:
```json
{
  "success": true,
  "data": {
    "status": "expired",
    "reason": "Trial period has expired",
    "canAccess": false,
    "isExpired": true
  }
}
```

**Awaiting Approval**:
```json
{
  "success": true,
  "data": {
    "status": "awaiting_approval",
    "reason": "Your subscription is awaiting admin approval",
    "canAccess": false,
    "isExpired": false
  }
}
```

### List Pending Subscriptions (Admin)
**Request**: `GET /admin/subscriptions/pending`

**Response**:
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "store_id": "uuid",
      "store": {
        "id": "uuid",
        "name": "John's Store",
        "owner_id": "uuid"
      },
      "plan_type": "pro",
      "billing_cycle": "monthly",
      "payment_status": "paid",
      "approval_status": "pending",
      "payment": {
        "id": "uuid",
        "amount": 3,
        "created_at": "2026-02-23T10:00:00Z"
      }
    }
  ],
  "count": 1
}
```

---

## Common Issues & Troubleshooting

### Issue: Subscriptions not loading
**Solution**: Check Supabase credentials in `.env` and RLS policies

### Issue: Trial not expiring
**Solution**: Verify `trial_end_time` is set correctly and middleware is applied

### Issue: Admin can't see pending subscriptions
**Solution**: Ensure admin route is protected and data exists in database

### Issue: Payment confirmation fails
**Solution**: Check payment_id is valid and subscription exists

---

## Environment Variables

**.env** for Backend:
```env
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_KEY=your-service-key
```

**.env** for Frontend (if using Supabase client):
```env
REACT_APP_SUPABASE_URL=https://your-project.supabase.co
REACT_APP_SUPABASE_ANON_KEY=your-anon-key
```

---

## File Structure

```
backend/
├── config/
│   └── supabase.js (NEW)
├── services/
│   └── subscriptionService.js (NEW)
├── controllers/
│   ├── subscriptionController.js (NEW)
│   └── adminSubscriptionController.js (NEW)
├── middleware/
│   └── subscriptionMiddleware.js (NEW)
├── routes/
│   └── subscriptions.js (NEW)
└── server.js (UPDATED)

frontend/
├── src/
│   ├── components/
│   │   ├── Auth/
│   │   │   ├── WaitingForApproval.js (NEW)
│   │   │   ├── ApprovalRejected.js (NEW)
│   │   │   ├── TrialExpired.js (NEW)
│   │   │   ├── ApprovalStatus.css (NEW)
│   │   │   └── TrialExpired.css (NEW)
│   │   └── Admin/
│   │       ├── AdminSubscriptions.js (UPDATED)
│   │       └── AdminSubscriptions.css (NEW)
│   ├── context/
│   │   └── AuthContext.js (UPDATED)
│   └── App.js (UPDATED)

supabase/
└── migrations/
    └── 20260223_001_store_subscription_approval_flow.sql (NEW)
```

---

## Next Steps

1. **Deploy Supabase Schema**: Run the migration file
2. **Install Dependencies**: Run `npm install` in backend
3. **Test Backend**: Verify endpoints with Postman/curl
4. **Test Frontend**: Navigate through subscription flows
5. **Admin Testing**: Approve/reject subscriptions as admin
6. **Production Setup**: Configure Supabase in production environment

---

## Support

For issues or questions:
- Check Supabase documentation: https://supabase.com/docs
- Review error logs in browser console or server logs
- Verify RLS policies are correctly configured
- Test directly with Supabase Studio

