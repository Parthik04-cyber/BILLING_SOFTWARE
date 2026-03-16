# Admin Login Fix - Quick Start Guide

## Problem
Admin user exists in Supabase Auth but returns 401 when trying to login because the profile doesn't exist in the `public.users` table.

## Solution Implemented

### 1. Automatic Profile Creation (Primary Solution)
The login flow now automatically creates missing user profiles during authentication.

**File Updated:** `backend/services/userService.js`
- When a user logs in successfully via Supabase Auth, the system checks if their profile exists in `public.users`
- If not found, it automatically creates the profile using metadata from Supabase Auth
- Role is taken from `user_metadata.role` (defaults to 'store' if not set)

### 2. Manual SQL Script (Backup Option)
If automatic creation fails, run the SQL script directly in Supabase Dashboard:

**File:** `backend/scripts/manual_create_admin_profile.sql`

**Steps:**
1. Open Supabase Dashboard → SQL Editor
2. Copy and paste the SQL from the file
3. Run the query to insert admin profile

### 3. Database Migration (Optional)
Update the users table schema to be fully compatible with Supabase Auth:

**File:** `supabase/migrations/20260309_000001_update_users_for_supabase_auth.sql`

This migration:
- Makes `password_hash` nullable (not needed with Supabase Auth)
- Adds `username` and `full_name` columns if missing
- Updates RLS policies to allow service role to create profiles

**To Apply:**
1. Open Supabase Dashboard → SQL Editor
2. Copy and paste the migration SQL
3. Run it

## Testing the Fix

### Option 1: Test via Frontend
1. Start backend: `cd backend && npm start`
2. Start frontend: `cd frontend && npm run dev`
3. Open http://localhost:5173
4. Try logging in with admin credentials:
   - Email: parthikchadotara@gmail.com
   - Password: Parth@1408
   - Select "Admin Login"
5. Should redirect to Admin Dashboard

### Option 2: Test via API directly
```bash
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"parthikchadotara@gmail.com","password":"Parth@1408"}'
```

**Expected Response:**
```json
{
  "token": "eyJ...",
  "user": {
    "id": "uuid-here",
    "username": "Parthik",
    "email": "parthikchadotara@gmail.com",
    "role": "admin"
  },
  "storeName": null,
  "subscription": null
}
```

## Verification Checklist

- [ ] Backend starts without errors
- [ ] Login request returns 200 (not 401)
- [ ] Response includes `"role": "admin"`
- [ ] Frontend redirects to `/admin/dashboard`
- [ ] Admin profile exists in `public.users` table (check via Supabase Dashboard)

## Troubleshooting

### Still getting 401 error
1. **Check if admin exists in Supabase Auth:**
   - Go to Supabase Dashboard → Authentication → Users
   - Search for: parthikchadotara@gmail.com
   - If not found, create the user manually

2. **Check user_metadata:**
   - In Supabase Dashboard, click on the admin user
   - Check "User Metadata" section
   - Should have: `{"role": "admin"}` or similar
   - If not, update it

3. **Check password:**
   - Make sure password in `.env` matches what's set in Supabase Auth
   - Try resetting password via Supabase Dashboard

4. **Run manual SQL script:**
   - Use the backup SQL script to force-create the profile
   - See: `backend/scripts/manual_create_admin_profile.sql`

### Network/connectivity issues
If you see "fetch failed" or timeout errors:
- Check if Supabase URL is correct in `.env`
- Verify service_role key is correct
- Check internet connection
- Try restarting the backend server

## Files Changed

1. `backend/services/userService.js` - Auto-create profiles during login
2. `backend/scripts/seedAdmin.js` - Updated to use correct table ('users' not 'profiles')
3. `backend/scripts/manual_create_admin_profile.sql` - Manual fallback SQL
4. `supabase/migrations/20260309_000001_update_users_for_supabase_auth.sql` - Schema update

## Next Steps

After confirming login works:
1. Test admin dashboard functionality
2. Verify role-based access control works
3. Test store owner login flow (should also work now)
