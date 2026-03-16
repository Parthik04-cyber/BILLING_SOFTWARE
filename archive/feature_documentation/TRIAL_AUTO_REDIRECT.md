# Free Trial Auto-Redirect Implementation

## Overview
This document describes the automatic redirection logic for Free trial users that was implemented to enforce a 10-minute trial period with backend validation.

## Requirements Met

### ✅ Free Plan (Trial) Users
- **Access Duration**: 10 minutes after login
- **Auto-Redirect**: After 10 minutes, users are automatically redirected to "Choose Your Plan" page (`/subscription`)
- **Enforcement**: Backend enforcement prevents any API access after trial expiry

### ✅ Medium or Pro Plan Users
- **No Restrictions**: Full access without time limits
- **No Redirects**: Will never be redirected to the pricing page

### ✅ Technical Implementation
- **Plan Type Storage**: Stored in `Subscription` model (free/medium/pro)
- **Login Timestamp**: Stored in `User.trialStartTime` field
- **Trial Check Logic**: Implemented in `checkTrialExpiry` middleware
- **Backend Enforcement**: All protected routes check trial status
- **Frontend Sync**: Frontend timer syncs with backend expiry time

### ✅ Upgrade Flow
- After successful payment approval:
  - Trial restriction is removed (`trialStartTime` set to null)
  - Plan updated in database
  - User gets full access without redirects

---

## Implementation Details

### Backend Changes

#### 1. User Model (`models/User.js`)
Added `trialStartTime` field to track when free trial started:
```javascript
trialStartTime: {
  type: Date,
  default: null
}
```

#### 2. Trial Check Middleware (`middleware/checkTrialExpiry.js`)
New middleware that runs on every protected request:
- Checks if user is on free plan
- Calculates elapsed time since `trialStartTime`
- If ≥ 10 minutes, expires the subscription and returns 402 error
- Updates subscription `endDate` to match calculated expiry time

#### 3. Auth Controller Updates (`controllers/authController.js`)
**Modified `ensureFreeSubscription` function:**
- Accepts `updateTrialTime` parameter
- On login, sets fresh `trialStartTime` and resets trial period
- Calculates `endDate` as `trialStartTime + 10 minutes`

**Modified `login` function:**
- Calls `ensureFreeSubscription(userId, true)` to refresh trial on each login
- Returns updated subscription with new `endDate`

#### 4. Subscription Controller (`controllers/subscriptionController.js`)
**Modified `approveRequest` function:**
- When approving paid plan (medium/pro):
  - Clears `user.trialStartTime` (removes trial restriction)
  - Activates subscription with proper end date
  - User now has full access

#### 5. Routes Updated
Added `checkTrialExpiry` middleware to all protected routes:
- `/api/customers`
- `/api/products`
- `/api/invoices`
- `/api/payments`
- `/api/sales`
- `/api/settings`
- `/api/stores`

**Middleware Order:**
```javascript
router.use(authMiddleware, requireStore, checkTrialExpiry, checkSubscription);
```

### Frontend Changes

#### 1. API Interceptor (`services/api.js`)
- Already handles 402 errors (PaymentRequired)
- Redirects to `/subscription` page
- Cleans up session storage
- Shows appropriate error message

#### 2. Auth Context (`context/AuthContext.js`)
**Already Implemented:**
- `scheduleTrialExpiration` - Sets timeout based on subscription `endDate`
- `handleSubscriptionExpired` - Logs out and redirects to `/subscription`
- `applySubscription` - Syncs subscription data and schedules timer

**No changes needed** - existing implementation works perfectly with backend changes.

---

## How It Works

### Scenario 1: Free User Logs In

1. **Login Request** → `POST /api/auth/login`
2. Backend calls `ensureFreeSubscription(userId, true)`
   - Sets `user.trialStartTime = now`
   - Sets `subscription.endDate = now + 10 minutes`
   - Returns subscription data
3. Frontend receives subscription with `endDate`
4. Frontend schedules timeout for trial expiry
5. **User browses application** (within 10 minutes)

### Scenario 2: Trial Expires (10 Minutes Passed)

#### Frontend Timer Expiry:
1. Timeout fires in `AuthContext`
2. Calls `handleSubscriptionExpired()`
3. Logs out user and redirects to `/subscription`

#### Backend Enforcement:
1. User makes API request (e.g., GET /api/customers)
2. Request passes through `checkTrialExpiry` middleware
3. Middleware checks: `now - trialStartTime >= 10 minutes`
4. Returns **402 PaymentRequired** error
5. Frontend API interceptor catches 402
6. Redirects to `/subscription` page

### Scenario 3: User Refreshes Page During Trial

1. Page reloads
2. `AuthContext` reads subscription from sessionStorage
3. Checks if trial already expired
4. If expired: immediately redirects to `/subscription`
5. If still valid: schedules new timeout for remaining time

### Scenario 4: User Tries Direct URL After Trial

1. User navigates to `/dashboard` directly
2. Frontend makes API request (e.g., GET /api/products)
3. Backend `checkTrialExpiry` middleware runs
4. Detects trial has expired
5. Returns **402 PaymentRequired**
6. Frontend redirects to `/subscription`

**Result:** Backend enforcement prevents access even with direct URLs or page refreshes.

### Scenario 5: User Upgrades to Paid Plan

1. User submits subscription request with payment
2. Admin approves subscription
3. `approveRequest` controller function runs:
   - Sets `user.trialStartTime = null`
   - Updates `subscription.planType = 'medium'` or `'pro'`
   - Sets new `endDate` (30 days or 365 days)
4. User's next login or API request:
   - `checkTrialExpiry` sees `planType !== 'free'`
   - Skips trial check
   - User has full access

---

## Testing Guide

### Test 1: Free Trial Timer
1. Register new account (defaults to free plan)
2. Login and note the time
3. Browse the application
4. After 10 minutes, verify automatic redirect to `/subscription`

### Test 2: Backend Enforcement
1. Login to free account
2. Open browser DevTools → Application → Storage
3. Note the `token` in sessionStorage
4. Wait 10 minutes (or modify `TRIAL_DURATION_MS` in backend for testing)
5. Try to make API request manually or refresh page
6. Verify 402 error and redirect

### Test 3: Trial Reset on Login
1. Register free account
2. Wait 5 minutes
3. Logout and login again
4. Verify trial timer resets to 10 minutes from new login time

### Test 4: Paid Plan Access
1. Create subscription request for medium/pro plan
2. Admin approves and activates subscription
3. User should have unlimited access
4. No redirects should occur
5. Verify `checkTrialExpiry` skips check for paid users

### Test 5: Direct URL Access After Expiry
1. Login to free account
2. Wait for trial to expire
3. Try accessing `/dashboard`, `/customers`, `/products` directly
4. All should redirect to `/subscription`

---

## Configuration

### Trial Duration
Located in multiple files (keep in sync):

**Backend:**
- `backend/controllers/authController.js`: `TRIAL_DURATION_MS = 10 * 60 * 1000`
- `backend/middleware/checkTrialExpiry.js`: `TRIAL_DURATION_MS = 10 * 60 * 1000`
- `backend/controllers/subscriptionController.js`: `TRIAL_DURATION_MS = 10 * 60 * 1000`

**To Change Trial Duration:**
Update all occurrences of `TRIAL_DURATION_MS` to desired value (in milliseconds).

Example: 5 minutes = `5 * 60 * 1000`

---

## API Endpoints

### Trial-Relevant Endpoints

#### GET /api/subscription/current
Returns current subscription including:
```json
{
  "subscription": {
    "id": "...",
    "planType": "free",
    "status": "active",
    "startDate": "2026-02-17T10:00:00.000Z",
    "endDate": "2026-02-17T10:10:00.000Z"
  }
}
```

#### POST /api/auth/login
Returns subscription data on successful login:
```json
{
  "token": "...",
  "user": {...},
  "subscription": {
    "planType": "free",
    "endDate": "2026-02-17T10:10:00.000Z"
  }
}
```

#### Protected Routes (with trial check)
All return **402 PaymentRequired** if trial expired:
- GET /api/customers
- GET /api/products
- GET /api/invoices
- GET /api/payments
- GET /api/sales
- GET /api/settings
- GET /api/stores

---

## Database Schema

### User Model
```javascript
{
  username: String,
  email: String,
  password: String,
  role: String,
  trialStartTime: Date,  // NEW: null for paid users
  createdAt: Date,
  updatedAt: Date
}
```

### Subscription Model
```javascript
{
  userId: ObjectId,
  planType: String,  // 'free' | 'medium' | 'pro'
  billingCycle: String,  // 'monthly' | 'yearly'
  startDate: Date,
  endDate: Date,  // Calculated based on planType
  status: String,  // 'active' | 'expired' | 'canceled'
  createdAt: Date,
  updatedAt: Date
}
```

---

## Error Handling

### 402 PaymentRequired Error
Returned when:
- Free trial has expired
- Subscription has expired (any plan)
- No active subscription found

**Response Format:**
```json
{
  "message": "Your free trial has expired. Please upgrade to continue.",
  "error": "PaymentRequiredError"
}
```

**Frontend Handling:**
1. Catches in API interceptor
2. Saves message to sessionStorage
3. Clears authentication data
4. Redirects to `/subscription` page
5. Displays saved message to user

---

## Security Considerations

### ✅ Backend Enforcement
- Trial check runs on EVERY protected API request
- Cannot be bypassed by modifying frontend code
- Cannot be bypassed by direct URL access
- Cannot be bypassed by page refresh

### ✅ Token-Based
- JWT token contains userId and role
- Backend validates token before checking trial
- Trial check happens after authentication

### ✅ Database-Driven
- Trial start time stored in database
- Cannot be manipulated from client
- Survives server restarts

### ⚠️ Potential Improvements
1. **Add IP/Device Tracking**: Prevent creating multiple accounts
2. **Rate Limiting on Registration**: Prevent trial abuse
3. **Email Verification**: Require email confirmation before trial starts
4. **Grace Period**: Optional 1-minute grace period before hard cutoff

---

## Troubleshooting

### Issue: Trial doesn't reset on login
**Solution:** Check that `ensureFreeSubscription` is called with `updateTrialTime = true` in login function.

### Issue: Backend check not working
**Solution:** Verify that `checkTrialExpiry` middleware is added to route before `checkSubscription`.

### Issue: Frontend timer not working
**Solution:** Check that subscription data includes valid `endDate` and frontend is calling `applySubscription`.

### Issue: User bypassed trial restriction
**Solution:** Ensure `checkTrialExpiry` middleware is present on ALL protected routes.

### Issue: Paid users getting restricted
**Solution:** Verify that `trialStartTime` is set to `null` when subscription is approved.

---

## Files Modified

### Backend
- ✅ `models/User.js` - Added `trialStartTime` field
- ✅ `middleware/checkTrialExpiry.js` - New middleware (created)
- ✅ `controllers/authController.js` - Updated login and trial logic
- ✅ `controllers/subscriptionController.js` - Clear trial on upgrade
- ✅ `routes/customers.js` - Added middleware
- ✅ `routes/products.js` - Added middleware
- ✅ `routes/invoices.js` - Added middleware
- ✅ `routes/payments.js` - Added middleware
- ✅ `routes/sales.js` - Added middleware
- ✅ `routes/settings.js` - Added middleware
- ✅ `routes/stores.js` - Added middleware

### Frontend
- ✅ `services/api.js` - Cleaned up duplicate 402 handling
- ℹ️ `context/AuthContext.js` - No changes (already working)
- ℹ️ `components/Subscription/Subscription.js` - No changes (already exists)

---

## Summary

The free trial auto-redirect system is now fully implemented with:

1. **10-minute trial** for free users starting from login time
2. **Automatic redirect** to pricing page after expiry
3. **Backend enforcement** on all protected routes
4. **Frontend timer** for smooth UX
5. **Trial reset** on each login for free users
6. **Trial removal** upon upgrade to paid plan
7. **No restrictions** for medium/pro users
8. **Secure implementation** that cannot be bypassed

The system ensures that free trial users cannot access the application after their 10-minute trial expires, while paid users enjoy unrestricted access.
