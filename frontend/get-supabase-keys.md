# How to Get Your Supabase Anon Key

## Current Issue
Your frontend is configured with a placeholder API key, causing "401 Invalid API key" errors.

## Solution

### Step 1: Access Supabase Dashboard
Go to: https://supabase.com/dashboard/project/xzqoldclcgltfevpvfxo

### Step 2: Navigate to API Settings
- Click **Settings** (gear icon) in the left sidebar
- Select **API**

### Step 3: Copy the Anon Key
Look for the section labeled **"Project API keys"**

You'll see two keys:
1. **anon / public** - ✅ This is what you need for frontend
2. **service_role** - ❌ Do NOT use this in frontend (backend only)

Copy the **anon** key (it's a long JWT token starting with `eyJ...`)

### Step 4: Update frontend/.env

Open `d:\Billing Software\frontend\.env` and replace:
```env
VITE_SUPABASE_KEY=YOUR_ACTUAL_ANON_KEY_FROM_SUPABASE_DASHBOARD
```

With your actual key:
```env
VITE_SUPABASE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ...your-actual-key-here
```

### Step 5: Restart Frontend Dev Server

```powershell
# Stop the current server (Ctrl+C)
cd "d:\Billing Software\frontend"
npm run dev
```

### Step 6: Test

1. Request password reset from `/forgot-password`
2. Click the link in email
3. Check browser console - should see:
   ```
   ✅ Found recovery tokens in hash, setting session...
   ✅ Session set successfully: your-email@example.com
   ```

## Notes

- The **anon key** is safe to expose in frontend code
- It's protected by Supabase Row Level Security (RLS) policies
- Different from the **service_role key** (which is secret and backend-only)
- The anon key format: JWT starting with `eyJ...` (not `sb_publishable`)

## If You Don't Have Dashboard Access

If you don't have access to the Supabase dashboard, ask your project admin to provide the anon/public key from the API settings page.
