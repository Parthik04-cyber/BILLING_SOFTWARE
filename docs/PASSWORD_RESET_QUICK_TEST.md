# Password Reset Flow - Quick Testing Reference

## 🚀 Quick Start

### 1. Start Backend & Frontend
```bash
# Terminal 1: Backend
cd backend
npm start

# Terminal 2: Frontend
cd frontend
npm run dev
```

### 2. Test the Flow
```bash
# Terminal 3: Run test script
cd backend
node test-password-reset.js parthikchadotara@gmail.com
```

This will:
- ✅ Check Supabase configuration
- ✅ Send test reset email
- ✅ Show what the email link should look like
- ✅ Highlight any configuration issues

### 3. In Browser

1. **Go to Forgot Password Page**
   - URL: http://localhost:5173/forgot-password
   
2. **Enter Your Email**
   - Email: (registered account email)
   - Click "Send Reset Link"

3. **Follow Instructions**
   - You'll see detailed step-by-step instructions
   - Check email for reset link
   - Click the link in the email

4. **Reset Your Password**
   - Browser automatically navigates to reset page
   - Enter new password (min 8 characters)
   - Click "Reset Password"
   - See success message

5. **Login**
   - Go to http://localhost:5173/login
   - Email: (your email)
   - Password: (your new password)
   - Login should succeed

---

## ✅ What to Expect

### Forgot Password Page
- ✅ Clean form with email input
- ✅ Clear "Send Reset Link" button
- ✅ After submission: shows success message with step-by-step instructions

### Success Message Shows:
```
✓ Check Your Email

If an account with email@example.com exists, 
we've sent a password reset link.

What happens next:
1. Look for an email from noreply@mail.supabase.io
2. Subject: Confirm your email or Reset Password
3. Click the reset link in the email
4. You'll be taken to a page to set your new password
5. Enter your new password and click Reset Password
6. You can now log in with your new password

💡 Tips:
• Check your spam/junk folder if you don't see the email
• Emails may take 1-2 minutes to arrive
• The reset link expires in 24 hours
• If you don't receive an email, your email may not be registered with us
```

### Reset Password Page
- ✅ Form appears after clicking email link
- ✅ Password input with show/hide toggle
- ✅ Confirm password input
- ✅ Clear submit button
- ✅ Success message after reset
- ✅ Auto-redirect to login

---

## 🐛 Troubleshooting Checklist

### Email Not Arriving?
- [ ] Check spam/junk folder
- [ ] Wait 1-2 minutes (emails delayed)
- [ ] Check you entered correct email
- [ ] Run test script: `node test-password-reset.js email@example.com`

### "No valid reset token found" Error?
1. [ ] Stop frontend: `Ctrl+C`
2. [ ] Clear browser cache: `Ctrl+Shift+Delete`
3. [ ] Restart frontend: `npm run dev`
4. [ ] Request fresh reset link
5. [ ] Check Supabase redirect URL configuration

### Reset Link Won't Load?
- [ ] Browser cache: `Ctrl+Shift+Delete` and restart
- [ ] Try incognito mode
- [ ] Request fresh reset link (old links expire in 24 hours)
- [ ] Check browser console: `F12 → Console`

### Password Changed But Can't Login?
- [ ] Wait 10-15 seconds (session propagation)
- [ ] Clear browser cookies
- [ ] Check you're using **new password**, not old one
- [ ] Try incognito mode
- [ ] Request fresh reset link

---

## 🔍 Debugging Commands

```bash
# Test Supabase configuration
cd backend
node test-password-reset.js your@email.com

# View backend logs (while running)
npm start

# Clear frontend build cache
rm -rf dist node_modules/.vite

# Hard refresh browser (clear all cache)
Ctrl+Shift+R (Windows)
Cmd+Shift+R (Mac)
```

---

## 📋 Expected Files

After updates, these files should exist:

```
frontend/
  src/
    components/
      Auth/
        ForgotPassword.js   ✅ Updated with clear instructions
        ResetPassword.js    ✅ Updated with error help
        Auth.css           ✅ Updated with styling

backend/
  test-password-reset.js    ✅ New test script
  controllers/
    authController.js       ✅ (unchanged, already working)

docs/
  PASSWORD_RESET_COMPLETE_GUIDE.md  ✅ New detailed guide
```

---

## 🎯 Key Improvements Made

1. **Better UX**: Forgot password page now shows clear step-by-step instructions
2. **Error Handling**: Reset password page shows troubleshooting tips when link fails
3. **Test Script**: Easy way to verify Supabase configuration
4. **Clear Instructions**: Users know exactly what to expect at each step
5. **Production Ready**: Complete guide for production deployment

---

**Status**: ✅ Ready for testing
**Test Date**: March 10, 2026
