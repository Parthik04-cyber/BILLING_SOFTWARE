# Supabase Password Reset Configuration Guide

## Overview
This guide explains how to properly configure Supabase for password reset functionality.

## Common Issues Fixed

### ❌ "Invalid or missing reset token" Error
This error occurs when:
1. Frontend Supabase client is using the wrong API key
2. Supabase redirect URLs are not whitelisted
3. Token extraction from URL fails

---

## Configuration Checklist

### 1. Frontend Environment Variables (`frontend/.env`)

```env
VITE_SUPABASE_URL=https://xzqoldclcgltfevpvfxo.supabase.co
VITE_SUPABASE_KEY=eyJhbG...your-anon-key-here
```

**Important**: 
- Use your **anon/public key** (starts with `eyJ...`), NOT the service role key
- Find it in: **Supabase Dashboard → Project Settings → API → "anon public" key**

### 2. Backend Environment Variables (`backend/.env`)

```env
SUPABASE_URL=https://xzqoldclcgltfevpvfxo.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJhbG...your-service-role-key-here
```

**Important**:
- Use your **service_role key** (starts with `eyJ...`)
- Find it in: **Supabase Dashboard → Project Settings → API → "service_role" key**
- ⚠️ Keep this secret! Never expose in frontend code

---

## Supabase Dashboard Configuration

### Step 1: Configure Redirect URLs

1. Go to **Supabase Dashboard**
2. Select your project: `https://xzqoldclcgltfevpvfxo.supabase.co`
3. Navigate to: **Authentication → URL Configuration**
4. Add the following URLs:

#### Site URL
```
http://localhost:5173
```

#### Redirect URLs (Add all of these)
```
http://localhost:5173/reset-password
http://localhost:5173/auth/callback
http://localhost:3000/reset-password
```

For production, also add:
```
https://your-production-domain.com/reset-password
https://your-production-domain.com/auth/callback
```

### Step 2: Email Templates (Optional Customization)

1. Go to **Authentication → Email Templates**
2. Select **"Reset Password"** template
3. Ensure the template includes: `{{ .ConfirmationURL }}`
4. Default template works fine for most cases

---

## Password Reset Flow

### Backend Flow (`/api/auth/forgot-password`)

```javascript
// backend/controllers/authController.js
const { error } = await supabase.auth.resetPasswordForEmail(email, {
  redirectTo: `${frontendBaseUrl}/reset-password`
});
```

**What happens:**
1. Supabase sends email with magic link
2. Link format: `http://localhost:5173/reset-password#access_token=...&refresh_token=...&type=recovery`
3. Tokens are in the **hash fragment** (after `#`), not query params

### Frontend Flow (`ResetPassword.js`)

```javascript
// Extract tokens from URL hash
const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
const accessToken = hashParams.get('access_token');
const refreshToken = hashParams.get('refresh_token');
const type = hashParams.get('type'); // Should be 'recovery'

// Set session with tokens
const { error } = await supabase.auth.setSession({
  access_token: accessToken,
  refresh_token: refreshToken
});

// Update password
const { error } = await supabase.auth.updateUser({
  password: newPassword
});
```

---

## Testing the Flow

### 1. Request Password Reset

```bash
curl -X POST http://localhost:5000/api/auth/forgot-password \
  -H "Content-Type: application/json" \
  -d '{"email": "user@example.com"}'
```

### 2. Check Email

- Open the email sent by Supabase
- Click the reset link
- Should redirect to: `http://localhost:5173/reset-password#access_token=...`

### 3. Verify Token Extraction

Open browser console on reset password page:
```
🔍 Reset Password - Starting validation
Current URL: http://localhost:5173/reset-password#access_token=...&refresh_token=...&type=recovery
Hash params: {
  hasAccessToken: true,
  hasRefreshToken: true,
  type: 'recovery'
}
✅ Found recovery tokens in hash, setting session...
✅ Session set successfully: user@example.com
```

### 4. Reset Password

- Enter new password (min 8 characters)
- Submit form
- Should see: "Password has been reset successfully"

---

## Troubleshooting

### Issue: "Invalid or missing reset token"

**Causes:**
1. ❌ Wrong Supabase API key in frontend
2. ❌ Redirect URL not whitelisted in Supabase
3. ❌ Email link expired (default: 60 minutes)
4. ❌ Supabase client not properly initialized

**Solutions:**
1. ✅ Verify `VITE_SUPABASE_KEY` is the **anon key** (not service role)
2. ✅ Add redirect URL to Supabase dashboard
3. ✅ Request a fresh reset link
4. ✅ Check browser console for detailed error logs

### Issue: "Error: Invalid Refresh Token: Refresh Token Not Found"

**Cause:** Old/expired session tokens

**Solution:**
```javascript
// Clear all stored sessions
await supabase.auth.signOut();
localStorage.clear();
sessionStorage.clear();
```

### Issue: Reset link redirects to wrong URL

**Cause:** `FRONTEND_URL` in `backend/.env` is incorrect

**Solution:**
```env
# backend/.env
FRONTEND_URL=http://localhost:5173
```

---

## Email Link Format Reference

### Supabase Default Format
```
http://localhost:5173/reset-password#access_token=eyJhbG...&refresh_token=xxx&type=recovery
```

### Alternative Format (PKCE flow)
```
http://localhost:5173/reset-password?token_hash=xxx&type=recovery
```

Both formats are handled by the `ResetPassword.js` component.

---

## Security Best Practices

1. ✅ Always use HTTPS in production
2. ✅ Keep `SUPABASE_SERVICE_ROLE_KEY` secret (backend only)
3. ✅ Use `SUPABASE_ANON_KEY` in frontend (safe to expose)
4. ✅ Implement rate limiting on password reset requests
5. ✅ Token expiry: Default 60 minutes (configurable in Supabase)
6. ✅ Don't reveal if email exists (security best practice)

---

## Quick Reference

| Component | Key Type | Prefix | Location |
|-----------|----------|--------|----------|
| Frontend | Anon/Public | `eyJ...` | `.env` → `VITE_SUPABASE_KEY` |
| Backend | Service Role | `eyJ...` | `.env` → `SUPABASE_SERVICE_ROLE_KEY` |

**Where to find keys:**
Supabase Dashboard → Project Settings → API

---

## Production Deployment

Before deploying to production:

1. Update redirect URLs in Supabase:
   ```
   https://yourdomain.com/reset-password
   https://yourdomain.com/auth/callback
   ```

2. Update environment variables:
   ```env
   FRONTEND_URL=https://yourdomain.com
   ```

3. Enable email confirmations (optional):
   - Authentication → Email Auth → "Enable email confirmations"

4. Customize email template branding:
   - Authentication → Email Templates → Customize templates

---

## Additional Resources

- [Supabase Auth Documentation](https://supabase.com/docs/guides/auth)
- [Password Reset Guide](https://supabase.com/docs/guides/auth/auth-password-reset)
- [Email Templates](https://supabase.com/docs/guides/auth/auth-email-templates)
