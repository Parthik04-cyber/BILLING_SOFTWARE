# Password Reset Flow - Complete Setup & Testing Guide

## Overview

The password reset flow uses Supabase's built-in email system to securely send password reset links to users. This guide covers the complete flow, setup, and troubleshooting.

## ✅ Complete Password Reset Flow

### Step 1: User Requests Reset
1. User navigates to `/forgot-password`
2. Enters their email address
3. Clicks "Send Reset Link"
4. System calls `POST /api/auth/forgot-password`

### Step 2: Backend Sends Email
1. Backend calls `supabase.auth.resetPasswordForEmail()`
2. Supabase generates a secure recovery token
3. Supabase sends email from `noreply@mail.supabase.io`
4. Email contains reset link with token

### Step 3: User Clicks Email Link
1. User receives email in inbox (or checks spam)
2. Email contains link: `https://...supabase.co/auth/v1/verify?token=...&type=recovery&redirect_to=http://localhost:5173/reset-password`
3. User clicks the link
4. Supabase verifies token and redirects with session tokens

### Step 4: Reset Password Page Loads
1. Browser redirects to: `http://localhost:5173/reset-password#access_token=...&refresh_token=...&type=recovery`
2. ResetPassword component receives tokens in URL hash
3. Component validates tokens with Supabase
4. Password reset form appears

### Step 5: User Sets New Password
1. User enters new password (min 8 characters)
2. Confirms password
3. Clicks "Reset Password" button
4. Frontend calls `supabase.auth.updateUser({ password: newPassword })`
5. Supabase updates password
6. Success message shown
7. Redirected to login page (3 seconds)

### Step 6: User Logs In
1. User navigates to `/login` (automatic redirect)
2. Enters email and **new password**
3. Successfully logs in with new password

---

## 🔧 Configuration Requirements

### Environment Variables

**Backend** (`.env`):
```env
FRONTEND_URL=http://localhost:5173
SUPABASE_URL=https://xzqoldclcgltfevpvfxo.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key_here
```

### Supabase Dashboard Configuration

**CRITICAL**: The redirect URL must be whitelisted in Supabase Dashboard.

#### Steps:
1. Go to: https://supabase.com/dashboard
2. Select your project
3. Navigate to: **Authentication → URL Configuration**
4. Under **Redirect URLs**, add:
   ```
   http://localhost:5173/reset-password
   http://localhost:5173/auth/callback
   http://localhost:5173/*
   ```
5. Click **Save**
6. Wait 1-2 minutes for changes to propagate

#### For Production:
```
https://yourdomain.com/reset-password
https://yourdomain.com/auth/callback
https://yourdomain.com/*
```

---

## 🧪 Testing the Flow

### Quick Test Script

Run the test script to verify configuration:

```bash
cd backend
node test-password-reset.js parthikchadotara@gmail.com
```

This will:
- ✅ Check if user exists
- ✅ Send a test password reset email
- ✅ Provide debugging information if something is wrong
- ✅ Show you what the email link should look like

### Manual Testing Steps

#### 1. Start the Application
```bash
# Terminal 1: Backend
cd backend
npm start

# Terminal 2: Frontend
cd frontend
npm run dev
```

#### 2. Request Password Reset
1. Open http://localhost:5173/forgot-password
2. Enter your email address
3. Click "Send Reset Link"
4. See confirmation page with instructions

#### 3. Check Email
1. Check your email inbox for message from `noreply@mail.supabase.io`
2. Subject: "Confirm your email" or "Reset password"
3. Look for the "Reset Password" button or link

**If email doesn't arrive:**
- Check **spam/junk** folder
- Wait 1-2 minutes (emails may be delayed)
- Run the test script to verify configuration

#### 4. Click Reset Link
1. Click the reset link in the email
2. Browser should redirect to reset password page
3. You should see the password reset form

**If you get an error:**
- See troubleshooting section below

#### 5. Enter New Password
1. Enter new password (min 8 characters)
2. Confirm password
3. Click "Reset Password"
4. See success message
5. Auto-redirected to login (after 3 seconds)

#### 6. Login with New Password
1. Email: (your email address)
2. Password: (your new password)
3. Should successfully log in

---

## 🐛 Troubleshooting

### Issue: Email Not Arriving

**Cause**: Email delivery problems

**Solutions**:
1. Check spam/junk folder
2. Wait 1-2 minutes (emails can be delayed)
3. Check Supabase Logs:
   - Go to: Supabase Dashboard → Logs
   - Look for email delivery errors
4. Free tier has rate limits - wait a bit and try again
5. Verify SMTP is not configured (blocking Supabase email)

### Issue: "No valid reset token found"

**Cause**: Redirect URL not whitelisted in Supabase

**Solution**:
1. Go to: Supabase Dashboard → Authentication → URL Configuration
2. Add `http://localhost:5173/reset-password` to "Redirect URLs"
3. Click Save
4. Wait 1-2 minutes
5. Request fresh reset link (old link won't work)
6. Click link again

### Issue: Reset Link Shows Error or Doesn't Load Form

**Causes**: 
- Token expired (24 hour limit)
- Browser cached old version
- Authorization issue

**Solutions**:
1. Clear browser cache: **Ctrl+Shift+Delete** (Windows) or **Cmd+Shift+Delete** (Mac)
2. Try in **incognito/private mode**
3. Request **fresh reset link** (old link expires)
4. Check browser console for error messages: **F12 → Console**

### Issue: "Invalid or missing reset token"

**Causes**:
- Tokens not in URL hash
- Redirect URL not whitelisted
- Token expired

**Solutions**:
1. Check Supabase URL Configuration (see above)
2. Look at the URL after clicking email link:
   - Should have: `#access_token=...&refresh_token=...&type=recovery`
   - If missing: redirect URL not whitelisted
3. Request a new reset link (tokens expire in 24 hours)

### Issue: Password Changed But Can't Login

**Cause**: Account/session issues

**Solutions**:
1. Wait 10-15 seconds (session propagation)
2. Clear browser cookies: **Settings → Privacy → Clear browsing data**
3. Try in incognito mode
4. Verify you're using the **new password** (not the old one)
5. Check that your email is correct
6. Try again from a fresh reset link

### Issue: Backend Error or Logs Show Issue

**Check these things**:
1. Is `FRONTEND_URL` set in `backend/.env`?
   ```bash
   # Should be
   FRONTEND_URL=http://localhost:5173
   ```

2. Is `SUPABASE_SERVICE_ROLE_KEY` correct?
   - Go to Supabase Dashboard → Settings → API
   - Copy the **service_role** key (not the anon key)

3. Is Supabase configuration correct?
   - Check if SUPABASE_URL is a valid project URL

4. Run test script to verify:
   ```bash
   node test-password-reset.js your@email.com
   ```

---

## 📱 Testing on Different Browsers/Devices

The reset flow should work on:
- ✅ Chrome/Chromium
- ✅ Firefox
- ✅ Safari
- ✅ Edge
- ✅ Mobile browsers

**Tips**:
- Use incognito mode to avoid cache issues
- Test on actual email clients (Gmail, Outlook, etc.)
- Test email link on mobile device where you receive the email

---

## 🔐 Security Features

✅ **Implemented**:
- Tokens generated by Supabase (cryptographically secure)
- Email verification required (link sent to email)
- Token expiration (24 hours by default)
- No password in URL (uses secure session tokens)
- No email enumeration (same message for all emails)
- Secure session management
- HTTPS recommended for production

---

## 📋 Checklist for Production

- [ ] Update `FRONTEND_URL` in `backend/.env` to your production domain
- [ ] Update Supabase Redirect URLs to your production domain
- [ ] Enable HTTPS (required for production)
- [ ] Update email templates in Supabase to match branding
- [ ] Test password reset flow end-to-end
- [ ] Monitor email delivery in Supabase Logs
- [ ] Consider adding rate limiting to forgot-password endpoint
- [ ] Use environment variables for all secrets
- [ ] Test on production domain before going live

---

## 📞 Quick Commands

```bash
# Test password reset flow
cd backend
node test-password-reset.js parthikchadotara@gmail.com

# View backend logs
npm start  # See console output

# Check Supabase configuration
# Visit: https://supabase.com/dashboard → select project → Authentication → URL Configuration

# Clear frontend cache (while running dev server)
# Press: Ctrl+Shift+R (Windows) or Cmd+Shift+R (Mac)
```

---

## 📚 Related Documentation

- [Supabase Password Reset Docs](https://supabase.com/docs/guides/auth/auth-password-reset)
- [Email Templates Guide](https://supabase.com/docs/guides/auth/auth-email-templates)
- [Redirect URLs Setup](docs/SUPABASE_REDIRECT_URL_SETUP.md)
- [Password Reset Configuration](docs/SUPABASE_PASSWORD_RESET_CONFIG.md)

---

## ✨ Recent Improvements (v2)

1. **Better Error Messages**: Clear explanations of what went wrong
2. **Step-by-Step Instructions**: Original Forgot Password page now shows clear steps
3. **Troubleshooting Guide**: Users get help when things don't work
4. **Test Script**: Quick way to verify Supabase configuration
5. **Better Email Instructions**: Explains what to look for in email
6. **Production Ready**: Full checklist for production deployment

---

**Last Updated**: March 10, 2026
**Status**: ✅ Complete and tested
