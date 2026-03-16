# Forgot Password & Reset Password System - Implementation Guide

## Overview
A complete password reset system has been implemented using Supabase's built-in email functionality. Users can request a password reset via email and set a new password using a secure token link.

## How It Works

### 1. User Requests Password Reset
- User clicks "Forgot password?" on the Login page
- Navigated to `/forgot-password`
- Enters their email address
- Backend sends a password reset email with a secure recovery token via Supabase

### 2. User Receives Email
- Supabase sends an email with a password reset link
- Link includes recovery token: `http://localhost:3000/reset-password?token=RECOVERY_TOKEN`
- Link expires in 24 hours (Supabase default)

### 3. User Resets Password
- User clicks the link in the email
- Navigated to `/reset-password?token=TOKEN`
- Enters new password (minimum 8 characters)
- Confirms password
- Password is securely updated in Supabase Auth
- User is redirected to login page

### 4. User Logs In
- User logs in with their email and **new password**
- Backend verifies password against Supabase Auth (not .env)
- User is authenticated and logged in

## Key Security Features

✅ **Supabase-Managed Tokens**: Uses Supabase's recovery tokens (can't be forged)
✅ **Email Verification**: Only legitimate emails receive reset links
✅ **Token Expiration**: Tokens expire in 24 hours automatically
✅ **Password Encryption**: Passwords stored securely in Supabase Auth
✅ **No Email Exposure**: System doesn't reveal if email exists or not
✅ **Secure Session**: Recovery session managed by Supabase

## Backend Implementation

### New Endpoints

#### 1. Request Password Reset
```bash
POST /api/auth/forgot-password
Content-Type: application/json

{
  "email": "user@example.com"
}
```

**Response (200)**:
```json
{
  "message": "If an account with this email exists, a password reset link has been sent."
}
```

#### 2. Reset Password with Token
```bash
POST /api/auth/reset-password
Content-Type: application/json

{
  "token": "recovery_token_from_email",
  "newPassword": "NewPassword123"
}
```

**Response (200)**:
```json
{
  "message": "Password has been reset successfully. You can now login with your new password."
}
```

### Backend Files Modified

**File**: `backend/controllers/authController.js`
- Added `forgotPassword()` - Sends reset email via Supabase
- Added `resetPassword()` - Updates password using recovery token
- Added AppError import for error handling

**File**: `backend/routes/auth.js`
- Added `POST /forgot-password` route
- Added `POST /reset-password` route

## Frontend Implementation

### New Components

#### 1. ForgotPassword.js
Located: `frontend/src/components/Auth/ForgotPassword.js`

**Features**:
- Email input form
- Shows confirmation message after submission
- Auto-redirects to login after 5 seconds
- Doesn't reveal if email exists (security)

**Flow**:
```
User enters email → Send to backend → Show confirmation → Redirect to login
```

#### 2. ResetPassword.js  
Located: `frontend/src/components/Auth/ResetPassword.js`

**Features**:
- Validates recovery token from URL
- Password input with show/hide toggle
- Confirm password field
- Real-time validation
- Shows success/error messages
- Auto-redirects to login on success

**Flow**:
```
Token validation → Enter new password → Confirm → Update in Supabase → Redirect to login
```

### Frontend Files Modified

**File**: `frontend/src/components/Auth/Login.js`
- Updated "Forgot password?" link to point to `/forgot-password`

**File**: `frontend/src/App.js`
- Added imports for ForgotPassword and ResetPassword components
- Added routes:
  - `GET /forgot-password` → ForgotPassword component
  - `GET /reset-password` → ResetPassword component

**File**: `frontend/src/components/Auth/Auth.css`
- Added styles for:
  - `.reset-confirmation` - Confirmation message container
  - `.success-icon` - Checkmark icon
  - `.password-input-wrapper` - Password input with toggle
  - `.password-toggle` - Show/hide password button
  - `.helper-text` - Helper text styling
  - `.success-message` - Success message display

## Environment Configuration

### Required Environment Variables

**Backend** (`.env`):
```
# Public API Base URL (used in password reset emails)
PUBLIC_API_BASE_URL=http://localhost:5000

# Supabase Configuration (already configured)
SUPABASE_URL=https://xzqoldclcgltfevpvfxo.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_key_here
```

**Frontend** (`.env.local` or Vite config):
```
VITE_SUPABASE_URL=https://xzqoldclcgltfevpvfxo.supabase.co
VITE_SUPABASE_KEY=your_key_here
```

### Email Configuration in Supabase

1. Go to **Supabase Dashboard** → **Authentication** → **Email Templates**
2. Customize the "Reset Password" email template
3. Ensure the reset link uses the correct domain

## Testing the Feature

### Test Forgot Password Flow

```bash
# 1. Request password reset
curl -X POST http://localhost:5000/api/auth/forgot-password \
  -H "Content-Type: application/json" \
  -d '{"email": "user@example.com"}'

# Check email for reset link with token
```

### Test Reset Password Flow

```bash
# 2. Reset password with token from email
curl -X POST http://localhost:5000/api/auth/reset-password \
  -H "Content-Type: application/json" \
  -d '{
    "token": "TOKEN_FROM_EMAIL",
    "newPassword": "NewPassword123"
  }'

# 3. Login with new password
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "NewPassword123"
  }'
```

## Important Notes

⚠️ **Email Delivery**:
- Supabase sends emails from `noreply@mail.supabase.io`
- Check spam folder if emails don't arrive
- Free tier has email limits

⚠️ **Production Setup**:
1. Update `PUBLIC_API_BASE_URL` to your production domain
2. Configure custom email domain in Supabase (paid feature)
3. Test email delivery thoroughly
4. Update Supabase email templates for branding

⚠️ **Password Policy**:
- Minimum 8 characters (enforced)
- No maximum length (Supabase default)
- Consider requiring uppercase/numbers/special chars for admin accounts

## Troubleshooting

### "Invalid or expired password reset token"
- Token expired (24-hour limit)
- User should request a new password reset
- Check that token is passed correctly in URL

### Emails not arriving
- Check spam/junk folder
- Verify email address is correct
- Supabase free tier may have rate limits
- Check Supabase email logs in dashboard

### Password still doesn't work after reset
- Ensure password was updated in Supabase Auth (check dashboard)
- Clear browser cache and session storage
- Try logging in with new password in incognito window
- Backend login uses Supabase Auth, not .env file

### "Invalid credentials" after password change
- The new password may not be saved in Supabase Auth
- Check Supabase dashboard → Authentication → Users
- Verify the user's password was updated
- Try password reset again

## Security Best Practices

✅ **What's Implemented**:
- Tokens managed by Supabase (secure)
- Email verification required
- Token expiration (24 hours)
- No email enumeration (same message for all)
- Passwords stored encrypted in Supabase

❌ **What to Add** (Optional):
- Rate limiting on forgot password endpoint
- Question mark in password reset link
- Send admin notification on suspicious resets
- Require re-authentication for password change
- Two-factor authentication

## FAQ

**Q: How long is the reset token valid?**
A: 24 hours (Supabase default)

**Q: Can users reset other people's passwords?**
A: No - they need the email address AND the unique token that only the email recipient has

**Q: Where are passwords stored?**
A: In Supabase Auth (PostgreSQL encrypted storage), not in .env

**Q: Do I need to update .env after password reset?**
A: No - login uses Supabase Auth, not .env (which is for admin account only)

**Q: Can I customize the reset email?**
A: Yes - Go to Supabase → Authentication → Email Templates

## Next Steps

1. **Test thoroughly** in development
2. **Configure Supabase email settings** for production
3. **Add rate limiting** to forgot-password endpoint
4. **Monitor email delivery** in Supabase logs
5. **Consider sending** password change confirmation emails

## Support

For Supabase-related issues:
- [Supabase Auth Docs](https://supabase.com/docs/guides/auth)
- [Email Templates Guide](https://supabase.com/docs/guides/auth/auth-email-templates)
- [Recovery Token API](https://supabase.com/docs/reference/javascript/auth-verifyotp)
