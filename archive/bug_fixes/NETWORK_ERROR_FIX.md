# 🔧 Network Error - SOLUTION

## Problem
Login page shows: **"Network Error"**
Backend terminal shows: `MongoDB connection error: connect ECONNREFUSED`

## Root Cause
✅ **IDENTIFIED**: MongoDB is not installed or not running on your computer

---

## ✅ QUICK FIX (Choose One)

### Option A: Auto-Start MongoDB (Easiest - Windows)
1. Double-click: `start-mongodb.bat`
2. Keep the window open
3. Then start backend normally
4. Should work! ✅

### Option B: Install MongoDB (Recommended)
1. Read: [MONGODB_SETUP.md](MONGODB_SETUP.md)
2. Follow the installation steps
3. Start MongoDB
4. Restart backend

### Option C: Use Cloud MongoDB (Fastest)
1. Go to: https://www.mongodb.com/cloud/atlas
2. Sign up (free tier available)
3. Create cluster and get connection string
4. Update `backend/.env` with your connection string
5. Restart backend

---

## 🚀 Quick Setup Steps

### Step 1: Start MongoDB (Windows)
```powershell
# Terminal 1 - Keep open
mkdir C:\data\db
mongod --dbpath C:\data\db
```

### Step 2: Start Backend
```powershell
# Terminal 2
cd "D:\Bill Website\backend"
npm start
```

Wait for: `✅ MongoDB connected successfully`

### Step 3: Start Frontend
```powershell
# Terminal 3
cd "D:\Bill Website\frontend"
npm start
```

Should open http://localhost:3000

---

## ✓ Verify It's Fixed

### Check 1: Backend Status
```bash
curl http://localhost:5000/api/health
```

Look for:
```json
{
  "status": "ok",
  "mongodb": "connected"
}
```

### Check 2: Login Page
- Open http://localhost:3000
- Should see login form (no Network Error)
- Try register → should work
- Try login → should work

---

## 🎯 What Changed

### Backend Improvements
✅ Auto-retry MongoDB connection
✅ Clear error messages
✅ Health check shows MongoDB status
✅ Works without MongoDB (returns server status)

### New Files
✅ `MONGODB_SETUP.md` - Complete MongoDB setup guide
✅ `start-mongodb.bat` - Windows quick start script

---

## 🛠 Troubleshooting

### Still Getting Network Error?

**Step 1**: Check if MongoDB is running
```powershell
Get-Process mongod -ErrorAction SilentlyContinue
```

Should show a process. If empty, MongoDB not running.

**Step 2**: Check backend is running
```powershell
curl http://localhost:5000/api/health
```

Should return JSON. If connection error, backend not running.

**Step 3**: Check frontend is on correct backend URL
```
frontend/.env should have:
REACT_APP_API_URL=http://localhost:5000/api
```

**Step 4**: Restart all terminals
- Kill MongoDB
- Kill backend  
- Kill frontend
- Start MongoDB
- Start backend
- Start frontend

---

## 📋 MongoDB Setup Checklist

- [ ] Downloaded MongoDB Community Edition
- [ ] Installed MongoDB (or using Atlas)
- [ ] Terminal 1: Running `mongod`
- [ ] Backend terminal shows: "MongoDB connected successfully"
- [ ] Terminal 2: Running backend (`npm start`)
- [ ] Terminal 3: Running frontend (`npm start`)
- [ ] Login page loads without "Network Error"
- [ ] Can register new account
- [ ] Can login with registered account

---

## 🎉 Expected Result After Fix

✅ Login page loads
✅ Can register account
✅ Can login
✅ Dashboard shows statistics
✅ Can add customers
✅ Can add products
✅ Can create invoices
✅ Can download PDFs

---

## 📞 Still Having Issues?

1. **Read**: [MONGODB_SETUP.md](MONGODB_SETUP.md) - Full setup guide
2. **Read**: [SETUP.md](SETUP.md) - Troubleshooting section
3. **Check**: Browser console (F12) - any frontend errors?
4. **Check**: Terminal output - any error messages?

---

**Next**: Start MongoDB and restart the application!
