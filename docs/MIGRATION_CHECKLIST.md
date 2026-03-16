# 📋 MongoDB to Supabase Migration Checklist

## Pre-Migration

- [ ] Backup MongoDB database
  ```bash
  mongodump --uri="mongodb://127.0.0.1:27017/billing_app" --out=./backup
  ```

- [ ] Verify Supabase project is configured
- [ ] Note down MongoDB connection details
- [ ] Test Supabase connection
  ```bash
  node backend/test_supabase.js
  ```

---

## Database Setup

- [ ] **Run Migration 1**: AI Logs Table
  ```sql
  -- Execute: supabase/migrations/20260302_000001_create_ai_logs.sql
  ```

- [ ] **Run Migration 2**: Business Tables
  ```sql
  -- Execute: supabase/migrations/20260302_000002_create_business_tables.sql
  ```

- [ ] **Run Migration 3**: Users Table
  ```sql
  -- Execute: supabase/migrations/20260302_000003_create_users_table.sql
  ```

- [ ] Verify all tables created
  ```sql
  SELECT table_name FROM information_schema.tables 
  WHERE table_schema = 'public';
  ```

- [ ] Verify RLS policies enabled
  ```sql
  SELECT tablename, rowsecurity 
  FROM pg_tables 
  WHERE schemaname = 'public';
  ```

---

## Data Migration

- [ ] **Run migration script**
  ```bash
  cd backend
  node scripts/migrateMongoToSupabase.js
  ```

- [ ] Verify user count matches
  ```sql
  SELECT COUNT(*) FROM public.users;
  ```

- [ ] Check store ownership links
  ```sql
  SELECT u.email, s.name 
  FROM users u 
  LEFT JOIN stores s ON s.owner_id = u.id;
  ```

- [ ] Test login with migrated user
  ```bash
  curl -X POST http://localhost:5000/api/auth/login \
    -H "Content-Type: application/json" \
    -d '{"email":"test@example.com","password":"password123"}'
  ```

---

## Configuration Updates

- [ ] Update `.env` - Add OpenAI configuration
  ```bash
  OPENAI_API_KEY=your_key_here
  OPENAI_MODEL=gpt-3.5-turbo
  AI_RATE_LIMIT_WINDOW_MS=900000
  AI_RATE_LIMIT_MAX=20
  ```

- [ ] Install dependencies
  ```bash
  cd backend
  npm install
  ```

- [ ] Verify no MongoDB references in code
  ```bash
  grep -r "mongo" backend/ --exclude-dir=node_modules
  ```

- [ ] Remove MongoDB from `.env` (after verification)
  ```bash
  # Comment out or remove:
  # MONGODB_URI=...
  ```

---

## Testing

- [ ] **Test Health Endpoint**
  ```bash
  curl http://localhost:5000/api/health
  ```
  Expected: `"database": "Supabase (PostgreSQL)"`

- [ ] **Test Registration** (new user)
  ```bash
  curl -X POST http://localhost:5000/api/auth/register \
    -H "Content-Type: application/json" \
    -d '{
      "email":"newuser@example.com",
      "password":"password123",
      "username":"New User",
      "storeName":"New Store",
      "plan":"free"
    }'
  ```

- [ ] **Test Login** (migrated user)
  ```bash
  curl -X POST http://localhost:5000/api/auth/login \
    -H "Content-Type: application/json" \
    -d '{"email":"existing@example.com","password":"password"}'
  ```

- [ ] **Test AI Insights**
  ```bash
  curl -X POST http://localhost:5000/api/ai/insights \
    -H "Authorization: Bearer YOUR_TOKEN"
  ```

- [ ] **Test AI Forecast**
  ```bash
  curl http://localhost:5000/api/ai/forecast \
    -H "Authorization: Bearer YOUR_TOKEN"
  ```

- [ ] **Test AI Query**
  ```bash
  curl -X POST http://localhost:5000/api/ai/query \
    -H "Authorization: Bearer YOUR_TOKEN" \
    -H "Content-Type: application/json" \
    -d '{"query":"Show unpaid invoices"}'
  ```

- [ ] **Test AI Anomalies**
  ```bash
  curl http://localhost:5000/api/ai/anomalies \
    -H "Authorization: Bearer YOUR_TOKEN"
  ```

- [ ] **Test Upgrade Suggestion**
  ```bash
  curl http://localhost:5000/api/ai/upgrade-suggestion \
    -H "Authorization: Bearer YOUR_TOKEN"
  ```

---

## Verification

- [ ] Check `ai_logs` table has entries
  ```sql
  SELECT COUNT(*) FROM ai_logs;
  ```

- [ ] Verify rate limiting works
  - Make 21 requests quickly
  - Should see rate limit error

- [ ] Test with multiple users
- [ ] Verify stores are isolated (RLS working)
- [ ] Check all business operations still work

---

## Frontend Integration

- [ ] Copy AI components to frontend
  ```
  frontend/src/components/ai/
  ├── AIInsights.jsx
  ├── AIInsights.css
  ├── NaturalLanguageQuery.jsx
  └── NaturalLanguageQuery.css
  ```

- [ ] Import components in dashboard
- [ ] Test AI widgets in browser
- [ ] Verify responsive design
- [ ] Check error handling

---

## MongoDB Cleanup (Do Last!)

⚠️ **Only after verifying everything works!**

- [ ] Stop MongoDB service
  ```bash
  # Windows
  net stop MongoDB
  
  # Linux/Mac
  sudo systemctl stop mongod
  ```

- [ ] Remove MongoDB config files
  ```bash
  rm backend/config/mongo.js
  ```

- [ ] Uninstall MongoDB package
  ```bash
  cd backend
  npm uninstall mongodb
  ```

- [ ] Remove MongoDB from `.env`
  ```bash
  # Delete MONGODB_URI line
  ```

- [ ] Update `server.js` - Already done ✅

- [ ] Test one more time
  ```bash
  npm start
  # Should start without MongoDB
  ```

---

## Production Deployment

- [ ] Set strong `JWT_SECRET`
  ```bash
  openssl rand -base64 32
  ```

- [ ] Configure production Supabase credentials
- [ ] Add production OpenAI API key
- [ ] Set `NODE_ENV=production`
- [ ] Configure CORS for production domain
- [ ] Enable HTTPS
- [ ] Run migrations in production database
- [ ] Set up database backups
- [ ] Configure monitoring and logging
- [ ] Set up error tracking (Sentry, etc.)
- [ ] Configure rate limiting for production load

---

## Post-Deployment Monitoring

- [ ] Monitor OpenAI API usage
  - https://platform.openai.com/usage

- [ ] Check AI logs regularly
  ```sql
  SELECT * FROM ai_logs 
  ORDER BY created_at DESC 
  LIMIT 50;
  ```

- [ ] Monitor rate limit hits
- [ ] Track user adoption of AI features
- [ ] Review and optimize AI prompts
- [ ] Check database performance
- [ ] Monitor error logs

---

## Rollback Plan (If Needed)

In case of issues:

1. **Restore MongoDB backup**
   ```bash
   mongorestore --uri="mongodb://127.0.0.1:27017/billing_app" ./backup
   ```

2. **Revert code changes**
   ```bash
   git checkout HEAD~1 backend/server.js
   git checkout HEAD~1 backend/controllers/authController.js
   ```

3. **Reinstall MongoDB**
   ```bash
   npm install mongodb
   ```

4. **Restart server**

---

## Success Criteria

✅ All users migrated successfully
✅ Authentication works with Supabase
✅ All AI features functional
✅ No MongoDB dependencies remaining
✅ Frontend components integrated
✅ Rate limiting working
✅ Security verified
✅ Production deployed

---

## Timeline Estimate

- **Database Setup**: 30 minutes
- **Data Migration**: 15 minutes
- **Testing**: 1 hour
- **Frontend Integration**: 30 minutes
- **Total**: ~2-3 hours

---

## Support Resources

- **Full Guide**: `docs/AI_IMPLEMENTATION_GUIDE.md`
- **Quick Start**: `docs/AI_QUICK_START.md`
- **Completion Summary**: `docs/MONGODB_REMOVAL_COMPLETE.md`

---

## Notes

- Keep MongoDB backup for at least 30 days
- Monitor first week closely after migration
- Document any issues encountered
- Update team on new AI features
- Train users on natural language queries

---

**Migration Date**: ________________
**Completed By**: ________________
**Status**: ☐ Planning ☐ In Progress ☐ Complete

---

✨ **Good luck with your migration!** ✨
