# OTP Password Reset - Quick Test Guide

## Quick Start Testing

### Prerequisites
1. Frontend: `npm run build` ✅ Successful
2. Backend: Running on `http://localhost:5000`
3. Frontend: Running on `http://localhost:3000`
4. Supabase: Connected and configured

---

## Test Scenario 1: Successful Password Reset

**Step 1: Go to Forgot Password**
```
URL: http://localhost:3000/forgot-password
```

**Step 2: Enter Email**
- Email: `testuser@example.com` (or any registered email)
- Click "Send Code"
- Should see confirmation message: "Code Sent!"

**Step 3: Check for OTP**
- If SMTP configured: Check email inbox/spam
- If local testing: Check browser console or server logs for OTP code
- Example OTP: "123456" (6 digits)

**Step 4: Verify OTP**
```
URL: http://localhost:3000/verify-otp
```
- Should auto-redirect after 2 seconds
- Or navigate manually to the URL
- Countdown timer: 10:00 → counting down
- Input field: "000000" placeholder
- Enter 6-digit code
- Click "Verify Code"

**Step 5: Reset Password**
```
URL: http://localhost:3000/reset-password
```
- Should auto-redirect on OTP verification
- Or navigate manually with state (won't work - needs OTP state)
- New Password: Must meet requirements:
  - ✓ At least 8 characters
  - ✓ Uppercase letter (A-Z)
  - ✓ Lowercase letter (a-z)
  - ✓ Number (0-9)
- Example: `NewPass123`
- Confirm Password: Repeat `NewPass123`
- Click "Reset Password"

**Step 6: Login with New Password**
```
URL: http://localhost:3000/login
```
- Email: `testuser@example.com`
- Password: `NewPass123`
- Click "Login"
- Should successfully login

**Expected Result:** ✅ Successfully logged in

---

## Test Scenario 2: Invalid OTP Code

**At: http://localhost:3000/verify-otp**

1. **First Attempt (Wrong Code):**
   - Enter: `000000` (wrong code)
   - Click "Verify Code"
   - Error: "Failed to verify OTP"
   - Attempt counter: 1/3 remaining

2. **Second Attempt (Wrong Code):**
   - Enter: `111111` (wrong code)
   - Click "Verify Code"
   - Error: "Failed to verify OTP"
   - Attempt counter: 2/3 remaining

3. **Third Attempt (Wrong Code):**
   - Enter: `222222` (wrong code)
   - Click "Verify Code"
   - Error: "Failed to verify OTP"
   - Attempt counter: 0/3 remaining

4. **After Max Attempts:**
   - Error: "Too many attempts. Try again in 30 minutes."
   - Input field: Disabled
   - "Verify Code" button: Disabled
   - "Resend Code" button: Still enabled (will ask for new OTP)

**Expected Result:** ✅ Blocked after 3 attempts

---

## Test Scenario 3: Expired OTP

**Setup:**
1. Get OTP from step 1
2. Wait 10 minutes (or manually manipulate time for faster testing)

**At: http://localhost:3000/verify-otp**

1. **After 10 Minutes:**
   - Timer: "0:00" (expired)
   - Background: Changes to red/expired color
   - Input field: Disabled (greyed out)
   - "Verify Code" button: Disabled
   - Error message: "OTP has expired. Please request a new one."

2. **Request New Code:**
   - "Request new code" button: Enabled
   - Click "Request new code"
   - New OTP sent to email
   - Timer reset: "10:00" (counting down again)
   - Input field: Re-enabled

**Expected Result:** ✅ Code properly expires and resend works

---

## Test Scenario 4: Weak Password

**At: http://localhost:3000/reset-password** (after OTP verification)

1. **Too Short:**
   - Password: `Pass1` (5 chars)
   - Error: "Password must be at least 8 characters long"

2. **No Uppercase:**
   - Password: `newpass123` (no A-Z)
   - Error: "Password should contain uppercase, lowercase, and numbers"

3. **No Lowercase:**
   - Password: `NEWPASS123` (no a-z)
   - Error: "Password should contain uppercase, lowercase, and numbers"

4. **No Numbers:**
   - Password: `NewPassword` (no 0-9)
   - Error: "Password should contain uppercase, lowercase, and numbers"

5. **Passwords Don't Match:**
   - Password: `NewPass123`
   - Confirm: `NewPass456`
   - Error: "Passwords do not match"

6. **Valid Password:**
   - Password: `NewPass123` ✅
   - Confirm: `NewPass123` ✅
   - Click "Reset Password"
   - Success message: "Password has been reset successfully!"

**Expected Result:** ✅ Validation works correctly for all cases

---

## Test Scenario 5: User Journey for New User

**If user hasn't been created yet:**

1. **Register First:**
   - Go to `/register`
   - Fill in store details
   - Create account
   - Login with new credentials

2. **Then Test Password Reset:**
   - Logout
   - Go to `/forgot-password`
   - Follow Test Scenario 1

**Expected Result:** ✅ Complete flow works for new users

---

## Test Scenario 6: Admin vs Store User Reset

**For Admin Login:**
1. Use admin email (e.g., `admin@billing.com`)
2. Follow Test Scenario 1
3. Should work normally

**For Store Manager Login:**
1. Use store manager email (e.g., `store@example.com`)
2. Follow Test Scenario 1
3. Should work normally

**Expected Result:** ✅ Both user types can reset password

---

## Debugging Checklist

### Backend Debugging

**Check OTP Generation:**
```bash
# In authController.js → forgotPassword()
console.log('Generated OTP:', otp);
console.log('OTP Store:', otpStore.otpData);
```

**Check Email Sending:**
```javascript
// In mailer.js → sendPasswordResetOTP()
console.log('Sending email to:', email);
console.log('OTP:', otp);
```

**Check OTP Verification:**
```javascript
// In authController.js → verifyOTP()
console.log('Verifying OTP for:', email);
console.log('Stored data:', otpStore.otpData[email]);
```

### Frontend Debugging

**Browser Console:**
```javascript
// Check API calls
// Network tab should show:
// POST /auth/forgot-password
// POST /auth/verify-otp
// POST /auth/reset-password-with-otp

// Check component state
console.log('OTP:', otp);
console.log('Email:', email);
console.log('Timer:', timeLeft);
```

**Check localstorage:**
```javascript
localStorage.getItem('token') // Should exist after reset login
```

---

## Common Issues & Solutions

### Issue: OTP Not Being Sent
**Solution:**
- Check SMTP configuration in environment variables
- Verify email service is running
- Check server logs for email errors
- Look for OTP in console if SMTP not configured

### Issue: OTP Expires Too Fast
**Solution:**
- Check backend `otpStore.js` expiration time (should be 600 seconds = 10 minutes)
- Don't wait 10 minutes in test - use resend feature instead

### Issue: Can't Reach /verify-otp
**Solution:**
- Must come from /forgot-password flow
- State is passed via React Router navigation
- Can't navigate directly - will redirect to /forgot-password
- This is intentional security feature

### Issue: Password Reset Fails
**Solution:**
- Check password meets all requirements (8+ chars, upper, lower, number)
- Check Supabase Auth is connected
- Check server logs for Supabase errors
- Verify JWT token is valid

### Issue: Frontend Shows Blank Page
**Solution:**
- Clear browser cache: Ctrl+Shift+Delete
- Check browser console for JS errors
- Verify build was successful: `npm run build`
- Restart frontend: `npm start`

---

## Manual Testing Checklist

### Basic Flow
- [ ] Forgot Password form loads
- [ ] Can enter email
- [ ] "Send Code" button works
- [ ] Confirmation message shows
- [ ] Auto-redirects to /verify-otp
- [ ] OTP input field appears
- [ ] Countdown timer starts
- [ ] Can enter 6-digit code
- [ ] "Verify Code" button works
- [ ] Auto-redirects to /reset-password
- [ ] Password requirements visible
- [ ] Can enter new password
- [ ] "Reset Password" button works
- [ ] Success message shows
- [ ] Auto-redirects to login
- [ ] Can login with new password

### Edge Cases
- [ ] Wrong OTP code rejected
- [ ] Attempt counter decreases
- [ ] After 3 attempts, blocked
- [ ] "Resend Code" button unblocks
- [ ] Timer properly counts down
- [ ] Code properly expires at 0:00
- [ ] Expired code shows disabled state
- [ ] Weak password rejected with correct message
- [ ] Mismatched passwords show error
- [ ] Valid password properly accepted

### Visual/UX
- [ ] All inputs have proper styling
- [ ] Error messages are clear
- [ ] Success messages show
- [ ] Timer is readable
- [ ] Buttons disable when appropriate
- [ ] Mobile responsive design works
- [ ] No console errors

---

## Test Data

### Valid Test Credentials
```
Email: testuser@example.com (or any registered email)
New Password: TestPass123 (requires 8+ chars, upper, lower, number)
```

### Sample OTP Codes (if generating manually)
```
Valid OTP: 123456 (any 6 digits)
Invalid OTP: Any 6 digits except the generated one
```

---

## Performance Testing

### Expected Response Times
- Forgot Password submit: < 1 second
- Verify OTP submit: < 1 second
- Reset Password submit: < 2 seconds
- Total flow time: < 5 minutes (including email wait)

### Load Testing
- Simultaneous requests: Should handle without issues
- OTP cleanup should not block requests

---

## Security Testing

### Test Cases
- [ ] Can't bypass OTP verification
- [ ] Can't reuse expired OTP
- [ ] Can't brute force (max 3 attempts)
- [ ] Can't access reset without OTP state
- [ ] Passwords are updated in Supabase
- [ ] Old password can't be used after reset
- [ ] Session invalid after logout

---

## Success Criteria

✅ **Test is Successful When:**
1. Can complete full password reset flow
2. New password works on login
3. Old password doesn't work anymore
4. OTP properly expires and blocks
5. Invalid codes properly rejected
6. Weak passwords properly validated
7. No console errors or warnings
8. Responsive on mobile devices
9. All buttons and forms functional
10. Database properly updated

---

**Testing Time:** Approximately 10-15 minutes for full scenario  
**Recommendation:** Run all scenarios before marking as complete  
**Last Updated:** Current Session  
**Status:** Ready for Testing
