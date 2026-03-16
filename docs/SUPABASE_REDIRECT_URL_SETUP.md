# Supabase Redirect URL Configuration - Fix "No valid reset token found"

## Problem
When clicking the password reset link from email, the page opens at `/reset-password` without the `access_token` and `refresh_token` in the URL hash, showing: **"No valid reset token found in URL"**.

## Root Cause
The redirect URL `http://localhost:5173/reset-password` is **not whitelisted** in Supabase Dashboard. When a redirect URL isn't whitelisted, Supabase strips the authentication tokens for security reasons.

---

## Solution: Configure Supabase Redirect URLs

### Step 1: Access Supabase Dashboard

1. Go to: https://supabase.com/dashboard/project/xzqoldclcgltfevpvfxo
2. Navigate to: **Authentication** (in left sidebar)
3. Click on: **URL Configuration**

### Step 2: Configure Site URL

Set the **Site URL** to:
```
http://localhost:5173
```

This is the base URL of your frontend application.

### Step 3: Add Redirect URLs

In the **Redirect URLs** section, add these URLs (one per line):

```
http://localhost:5173/reset-password
http://localhost:5173/auth/callback
http://localhost:5173/*
```

**Important**: 
- Each URL must be on a separate line
- Click **Save** after adding all URLs
- The wildcard `http://localhost:5173/*` allows all routes under your domain

### Step 4: (Optional) Add Additional Ports

If you're using different ports during development, also add:
```
http://localhost:3000/reset-password
http://localhost:5174/reset-password
```

### Step 5: Save Configuration

Click the **Save** button at the bottom of the page.

---

## Verify Backend Configuration

Check that your backend has the correct frontend URL:

**File**: `backend/.env`
```env
FRONTEND_URL=http://localhost:5173
```

This should match the Site URL in Supabase.

---

## How Password Reset Flow Works

### 1. User Requests Reset
```
POST /api/auth/forgot-password
Body: { "email": "user@example.com" }
```

### 2. Backend Calls Supabase
```javascript
await supabase.auth.resetPasswordForEmail(email, {
  redirectTo: 'http://localhost:5173/reset-password'
});
```

### 3. Supabase Sends Email
Email contains a link like:
```
https://xzqoldclcgltfevpvfxo.supabase.co/auth/v1/verify?token=xxx&type=recovery&redirect_to=http://localhost:5173/reset-password
```

### 4. Supabase Redirects with Tokens
When user clicks the link, Supabase verifies the token and redirects to:
```
http://localhost:5173/reset-password#access_token=eyJ...&refresh_token=xxx&type=recovery
```

**If redirect URL is not whitelisted**: Tokens are stripped, and user sees:
```
http://localhost:5173/reset-password
```
(No hash fragment with tokens)

---

## Testing the Configuration

### 1. Request a Fresh Reset Link

```bash
curl -X POST http://localhost:5000/api/auth/forgot-password \
  -H "Content-Type: application/json" \
  -d '{"email": "your-email@example.com"}'
```

### 2. Check Your Email

Look for the password reset email from Supabase.

### 3. Inspect the Email Link

The link should look like:
```
https://xzqoldclcgltfevpvfxo.supabase.co/auth/v1/verify?token=...&redirect_to=http://localhost:5173/reset-password
```

Verify that `redirect_to` matches your whitelisted URL.

### 4. Click the Link

After clicking, the browser should be redirected to:
```
http://localhost:5173/reset-password#access_token=...&refresh_token=...&type=recovery
```

### 5. Check Browser Console

You should see:
```
🔍 Reset Password - Starting validation
Current URL: http://localhost:5173/reset-password#access_token=...&refresh_token=...&type=recovery
Hash: #access_token=...&refresh_token=...&type=recovery
Hash params: {
  hasAccessToken: true,
  hasRefreshToken: true,
  type: 'recovery'
}
✅ Found recovery tokens in hash, setting session...
✅ Session set successfully: your-email@example.com
```

---

## Common Issues & Solutions

### Issue 1: Email Link Goes to Wrong URL

**Symptom**: Link redirects to `http://localhost:3000` instead of `http://localhost:5173`

**Solution**: 
- Check `FRONTEND_URL` in `backend/.env` is `http://localhost:5173`
- Restart backend server after changing `.env`

### Issue 2: "URL not allowed" Error

**Symptom**: Error message saying redirect URL is not allowed

**Solution**:
- Add the exact URL to Supabase Dashboard → Authentication → URL Configuration → Redirect URLs
- Make sure to save after adding

### Issue 3: Tokens Still Missing After Whitelisting

**Solution**:
1. Clear browser cache and cookies
2. Request a **fresh** password reset (old links won't work)
3. Check that you saved the Supabase configuration
4. Wait 1-2 minutes for Supabase config to propagate

### Issue 4: Link Expires Quickly

**Symptom**: "Invalid or expired reset link" even though link is recent

**Solution**:
- Supabase reset links expire after 60 minutes (default)
- Request a new reset link
- To change expiration: Supabase Dashboard → Authentication → Email Templates → adjust token lifetime

---

## Production Configuration

For production deployment, add your production URLs:

### Site URL
```
https://yourdomain.com
```

### Redirect URLs
```
https://yourdomain.com/reset-password
https://yourdomain.com/auth/callback
https://yourdomain.com/*
```

### Backend .env
```env
FRONTEND_URL=https://yourdomain.com
```

---

## Email Template Verification (Optional)

To verify Supabase is using the correct template:

1. Go to: **Authentication → Email Templates**
2. Select: **Reset Password** template
3. Verify it contains: `{{ .ConfirmationURL }}`

Default template includes:
```html
<a href="{{ .ConfirmationURL }}">Reset Password</a>
```

This automatically includes your `redirectTo` URL.

---

## Quick Checklist

- [ ] Supabase Dashboard → Authentication → URL Configuration → Save
- [ ] Site URL set to: `http://localhost:5173`
- [ ] Redirect URLs include: `http://localhost:5173/reset-password`
- [ ] Backend `.env` has: `FRONTEND_URL=http://localhost:5173`
- [ ] Backend server restarted after `.env` changes
- [ ] Requested a fresh password reset (old links won't work)
- [ ] Clicked link and verified tokens in URL hash
- [ ] Browser console shows "✅ Found recovery tokens in hash"

---

## Still Not Working?

If tokens are still missing after completing all steps:

1. **Check Email Link Source**
   - Right-click the reset link in email
   - Copy link address
   - Paste in notepad and verify `redirect_to` parameter

2. **Test with Browser Dev Tools**
   - Open browser DevTools (F12)
   - Go to Network tab
   - Click reset link
   - Check the redirect chain - should see:
     - Request to Supabase `/auth/v1/verify`
     - 302 redirect to your frontend with hash fragment

3. **Contact Supabase Support**
   - If configuration is correct but still failing
   - May be a Supabase project configuration issue
   - Check Supabase status page: https://status.supabase.com/

---

## References

- [Supabase Password Reset Guide](https://supabase.com/docs/guides/auth/auth-password-reset)
- [Supabase Redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls)
- [Email Templates](https://supabase.com/docs/guides/auth/auth-email-templates)
