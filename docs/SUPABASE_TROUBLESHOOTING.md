# Supabase Connection Troubleshooting Guide

## Current Issues

### ❌ Network Connection Timeout
```
TypeError: fetch failed
ConnectTimeoutError: timeout: 10000ms
```

### ❌ Invalid API Key Format
- Current key starts with: `sb_secret_`
- Expected format: JWT token starting with `eyJ...`

---

## Solution 1: Get Correct Service Role Key

### Steps:
1. **Go to Supabase Dashboard:**
   https://supabase.com/dashboard/project/xzqoldclcgltfevpvfxo

2. **Navigate to:** Settings → API

3. **Find "Project API keys" section** - you'll see two keys:
   - **anon / public** (for frontend) ✅ Already configured correctly
   - **service_role** (for backend) ❌ Needs update

4. **Copy the service_role key** - it should look like:
   ```
   eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inh6cW9sZGNsY2dsdGZldnB2ZnhvIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3MTc0MjgyOSwiZXhwIjoyMDg3MzE4ODI5fQ.XXXXXXXXXX
   ```
   **Note**: It's a long JWT token (200+ characters)

5. **Update backend/.env:**
   ```env
   SUPABASE_SERVICE_ROLE_KEY=eyJhbGci...paste-full-key-here
   ```

---

## Solution 2: Fix Network Connectivity

### Option A: Disable IPv6 (Recommended)

Since the connection times out on both IPv6 and IPv4, try forcing IPv4 only:

**Update backend/.env:**
```env
# Force Node.js to use IPv4 for DNS resolution
NODE_OPTIONS=--dns-result-order=ipv4first --max-http-header-size=32768
```

Then restart Node.js.

### Option B: Check Firewall/Antivirus

1. **Windows Firewall:**
   - Open Windows Security
   - Firewall & network protection
   - Allow an app through firewall
   - Ensure Node.js has network access

2. **Antivirus:**
   - Temporarily disable antivirus
   - Test if connection works
   - If yes, add Node.js as exception

### Option C: Check VPN/Proxy

If you're using a VPN:
1. Disconnect VPN temporarily
2. Test connection
3. If it works, configure VPN to allow Supabase domain

### Option D: Test Connectivity Manually

**PowerShell:**
```powershell
# Test basic connectivity
Test-NetConnection xzqoldclcgltfevpvfxo.supabase.co -Port 443

# Test DNS resolution
Resolve-DnsName xzqoldclcgltfevpvfxo.supabase.co

# Test with curl
curl https://xzqoldclcgltfevpvfxo.supabase.co
```

**Expected results:**
- TcpTestSucceeded: True
- DNS should return IP addresses
- Curl should return a response (even if 404)

### Option E: Configure Proxy (if behind corporate proxy)

If you're behind a corporate proxy, configure:

**backend/config/supabase.js** - add global agent:
```javascript
const https = require('https');
const HttpsProxyAgent = require('https-proxy-agent');

const agent = process.env.HTTP_PROXY 
  ? new HttpsProxyAgent(process.env.HTTP_PROXY)
  : undefined;

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  {
    global: {
      fetch: (url, options = {}) => {
        return fetch(url, {
          ...options,
          agent
        });
      }
    }
  }
);
```

**backend/.env:**
```env
HTTP_PROXY=http://your-proxy:port
HTTPS_PROXY=http://your-proxy:port
```

---

## Solution 3: Increase Timeout

The default timeout might be too short for your network.

**Already applied in backend/config/supabase.js** - timeout increased to 30 seconds.

---

## Verification Steps

After applying fixes:

### 1. Restart Backend
```powershell
cd "d:\Billing Software\backend"
npm start
```

### 2. Test Connection
```powershell
node test_supabase.js
```

**Expected output:**
```
Testing Supabase Client...
URL: https://xzqoldclcgltfevpvfxo.supabase.co
KEY starts with: eyJhbGci
Client created. Testing auth...
Auth Error (expected): Invalid login credentials
```

### 3. Test Password Reset
```powershell
node debug-reset-password.js your-email@example.com
```

**Expected output:**
```
✅ Reset email sent successfully!
```

### 4. Check Backend Server Logs

When starting the backend, you should see:
```
✅ Supabase client initialized
   URL: https://xzqoldclcgltfevpvfxo.supabase.co
   Key format: ✅ JWT
```

If you see:
```
⚠️  WARNING: Supabase service_role key should be a JWT token
```
Then the API key still needs to be updated.

---

## Common Error Messages

### "supabaseKey is required"
- **Cause:** Empty or missing `SUPABASE_SERVICE_ROLE_KEY` in .env
- **Fix:** Add the correct service_role key

### "Invalid API key"
- **Cause:** Wrong key format or using anon key instead of service_role
- **Fix:** Get service_role key from Supabase Dashboard

### "TypeError: fetch failed" / "Connect Timeout"
- **Cause:** Network connectivity issue
- **Fix:** Check firewall, VPN, DNS, proxy settings

### "Invalid login credentials" (in test script)
- **Status:** ✅ This is expected! It means connection is working
- The test script tries to auth with fake credentials to verify connectivity

---

## Still Not Working?

### Check Supabase Status
Visit: https://status.supabase.com/
- Ensure there are no ongoing incidents
- Check if your region is affected

### Regional Issues
If Supabase is hosted in a region with poor connectivity from your location:
- Consider using a different DNS server (e.g., Google 8.8.8.8)
- Try connecting from a different network
- Contact Supabase support about regional latency

### Contact Support
If all else fails:
1. Document the exact error messages
2. Run network diagnostics:
   ```powershell
   Test-NetConnection xzqoldclcgltfevpvfxo.supabase.co -Port 443 -InformationLevel Detailed
   tracert xzqoldclcgltfevpvfxo.supabase.co
   ```
3. Contact Supabase support with diagnostics

---

## Quick Checklist

- [ ] Get correct service_role JWT key from Supabase Dashboard
- [ ] Update SUPABASE_SERVICE_ROLE_KEY in backend/.env
- [ ] Key starts with `eyJ...` (not `sb_secret_`)
- [ ] Test network connectivity: `Test-NetConnection xzqoldclcgltfevpvfxo.supabase.co -Port 443`
- [ ] Check firewall allows Node.js network access
- [ ] Disable VPN temporarily for testing
- [ ] Restart backend server after .env changes
- [ ] Run `node test_supabase.js` to verify
- [ ] Run `node debug-reset-password.js email@example.com`
- [ ] Whitelist redirect URLs in Supabase Dashboard

---

## Priority Actions

**High Priority (Block password reset):**
1. ✅ Get correct JWT service_role key
2. ✅ Fix network connectivity
3. ✅ Whitelist redirect URLs in Supabase Dashboard

**Medium Priority:**
4. ✅ Verify redirect URL configuration
5. ✅ Test complete flow end-to-end

**Low Priority:**
6. Configure production keys
7. Set up monitoring
