# Quick Test Guide: Free Trial Auto-Redirect

## Quick Test (For Development)

### Option 1: Reduce Trial Duration for Testing
To test without waiting 10 minutes, temporarily change the trial duration:

**Backend Files to Modify:**
1. `backend/controllers/authController.js` - Line 17
2. `backend/middleware/checkTrialExpiry.js` - Line 5
3. `backend/controllers/subscriptionController.js` - Line 6

Change from:
```javascript
const TRIAL_DURATION_MS = 10 * 60 * 1000; // 10 minutes
```

To (for 1-minute trial):
```javascript
const TRIAL_DURATION_MS = 1 * 60 * 1000; // 1 minute (TESTING ONLY)
```

**Remember to change back after testing!**

---

## Test Scenarios

### ✅ Test 1: Free Trial Works
1. Start backend: `cd backend && npm start`
2. Start frontend: `cd frontend && npm start`
3. Register a new account (will default to free plan)
4. Login and note the time
5. Browse the app (check customers, products, etc.)
6. ⏱️ After trial duration: Should auto-redirect to `/subscription`

**Expected Result:** User is redirected to pricing page after trial expires.

---

### ✅ Test 2: Backend Blocks Expired Trial
1. Login to free account
2. Wait for trial to expire
3. Try accessing: `http://localhost:5000/api/customers`
   (Use Postman/browser with auth token)
4. Should get: **402 PaymentRequired** error

**Expected Result:** Backend prevents API access after trial.

---

### ✅ Test 3: Trial Resets on Each Login
1. Login to free account
2. Wait 5 minutes (assuming 10-min trial)
3. Logout
4. Login again
5. Trial should reset to full 10 minutes

**Expected Result:** Each login gives fresh 10-minute trial.

---

### ✅ Test 4: Direct URL Blocked After Expiry
1. Login to free account
2. Wait for trial to expire
3. Try navigating directly to:
   - `http://localhost:3000/dashboard`
   - `http://localhost:3000/customers`
   - `http://localhost:3000/products`

**Expected Result:** All redirect to `/subscription` page.

---

### ✅ Test 5: Paid Users Have No Restrictions
1. Register/login as free user
2. Submit subscription request for Medium or Pro plan
3. Login as admin: `POST /api/auth/login`
   ```json
   {
     "email": "admin@example.com",
     "password": "admin123"
   }
   ```
4. Go to Admin Dashboard → Subscription Requests
5. Mark as Paid → Approve
6. Logout from admin, login as store user
7. Should have unlimited access, no redirects

**Expected Result:** No time restrictions for paid users.

---

## Using API Tests (Postman/Insomnia)

### 1. Register Free User
```
POST http://localhost:5000/api/auth/register
Content-Type: application/json

{
  "username": "testuser",
  "email": "test@example.com",
  "password": "password123",
  "storeName": "Test Store"
}
```

Save the `token` from response.

### 2. Check Subscription Status
```
GET http://localhost:5000/api/subscription/current
Authorization: Bearer <your-token>
```

Look for `endDate` in response.

### 3. Test After Expiry
Wait for trial to expire, then:

```
GET http://localhost:5000/api/customers
Authorization: Bearer <your-token>
```

Should return **402 PaymentRequired**.

---

## Automated Test Script

### Create Test Script: `test-trial.js`
```javascript
const axios = require('axios');

const API = 'http://localhost:5000/api';

async function testFreeTrial() {
  console.log('🧪 Testing Free Trial Auto-Redirect\n');

  // Step 1: Register
  console.log('1️⃣ Registering new user...');
  const registerRes = await axios.post(`${API}/auth/register`, {
    username: `testuser${Date.now()}`,
    email: `test${Date.now()}@example.com`,
    password: 'password123',
    storeName: 'Test Store'
  });
  
  const token = registerRes.data.token;
  console.log('✅ Registered successfully');
  console.log('📦 Subscription:', registerRes.data.subscription);

  // Step 2: Check Subscription
  console.log('\n2️⃣ Checking subscription...');
  const subRes = await axios.get(`${API}/subscription/current`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  
  const endDate = new Date(subRes.data.subscription.endDate);
  const now = new Date();
  const remainingMs = endDate - now;
  const remainingMin = Math.floor(remainingMs / 60000);
  const remainingSec = Math.floor((remainingMs % 60000) / 1000);
  
  console.log(`✅ Trial expires in: ${remainingMin}m ${remainingSec}s`);
  console.log(`⏰ End time: ${endDate.toLocaleTimeString()}`);

  // Step 3: Access Protected Resource
  console.log('\n3️⃣ Accessing protected resource...');
  try {
    await axios.get(`${API}/customers`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    console.log('✅ Access granted (trial still active)');
  } catch (err) {
    console.log('❌ Access denied:', err.response?.data?.message);
  }

  // Step 4: Wait and Test After Expiry
  console.log(`\n4️⃣ Waiting ${remainingMin}m ${remainingSec}s for trial to expire...`);
  console.log('(Press Ctrl+C to skip)\n');
  
  await new Promise(resolve => setTimeout(resolve, remainingMs + 2000));
  
  console.log('\n5️⃣ Testing after expiry...');
  try {
    await axios.get(`${API}/customers`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    console.log('❌ FAIL: Access should be denied');
  } catch (err) {
    if (err.response?.status === 402) {
      console.log('✅ PASS: Access correctly denied');
      console.log('💬 Message:', err.response?.data?.message);
    } else {
      console.log('❌ Unexpected error:', err.message);
    }
  }
}

testFreeTrial().catch(console.error);
```

Run with: `node test-trial.js`

---

## Browser Console Testing

Open browser console on any logged-in page:

```javascript
// Check subscription data
const subscription = JSON.parse(sessionStorage.getItem('subscription'));
console.log('Plan:', subscription.planType);
console.log('Expires:', new Date(subscription.endDate).toLocaleString());

// Calculate remaining time
const remaining = new Date(subscription.endDate) - Date.now();
const minutes = Math.floor(remaining / 60000);
const seconds = Math.floor((remaining % 60000) / 1000);
console.log(`Time left: ${minutes}m ${seconds}s`);

// Test API call
fetch('http://localhost:5000/api/customers', {
  headers: { Authorization: 'Bearer ' + sessionStorage.getItem('token') }
})
.then(r => r.json())
.then(console.log)
.catch(console.error);
```

---

## Expected Behavior Summary

| Scenario | Expected Result |
|----------|----------------|
| Free user logs in | Gets 10-minute trial |
| Free user within trial | Full access to all features |
| Free user after 10 min | Auto-redirect to `/subscription` |
| Free user refreshes after expiry | Immediate redirect to `/subscription` |
| Free user tries API after expiry | 402 error, redirect to `/subscription` |
| Free user logs out and in | Trial resets to 10 minutes |
| Paid user (medium/pro) | Unlimited access, no redirects |
| Admin user | No trial restrictions |

---

## Troubleshooting

### ❌ Trial not expiring
- Check backend is running and middleware is added to routes
- Verify `checkTrialExpiry.js` exists in `backend/middleware/`
- Check console for backend errors

### ❌ Frontend not redirecting
- Check browser console for errors
- Verify API interceptor in `services/api.js` handles 402 errors
- Check sessionStorage for subscription data

### ❌ Paid users getting blocked
- Check database: User's `trialStartTime` should be `null`
- Check subscription: `planType` should be 'medium' or 'pro'
- Verify `approveRequest` clears `trialStartTime`

---

## Quick Commands

```bash
# Start backend
cd backend && npm start

# Start frontend (new terminal)
cd frontend && npm start

# Check backend errors
cd backend && npm run dev

# View logs in real-time
# (Backend console will show middleware execution)

# Create test admin (if needed)
cd backend && node scripts/createAdmin.js
```

---

## Success Indicators

✅ Backend console shows: "Server running on port 5000"  
✅ Frontend shows: "Compiled successfully"  
✅ Can register and login  
✅ After trial expires: Redirected to `/subscription`  
✅ Backend returns 402 after trial expiry  
✅ Paid users have unlimited access  

---

## Next Steps After Testing

1. ✅ Verify all tests pass
2. ✅ Reset trial duration to 10 minutes (if changed)
3. ✅ Test with real payment flow
4. ✅ Deploy to production
5. ✅ Monitor user behavior

---

**Need Help?**
- Check `TRIAL_AUTO_REDIRECT.md` for detailed documentation
- Check backend console for middleware logs
- Check browser console for frontend errors
- Check database for user/subscription data
