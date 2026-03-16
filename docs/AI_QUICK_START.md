# 🚀 AI Intelligence Layer - Quick Start Guide

## Prerequisites

- Node.js v16+
- Supabase project configured
- OpenAI API key (optional - system works without it with fallback responses)

---

## 1. Backend Setup (5 minutes)

### Install Dependencies

```bash
cd backend
npm install
```

This will install the new `openai` package along with existing dependencies.

### Configure Environment

Update `backend/.env`:

```bash
# OpenAI Configuration (Get from https://platform.openai.com/api-keys)
OPENAI_API_KEY=sk-proj-your_api_key_here
OPENAI_MODEL=gpt-3.5-turbo

# AI Rate Limiting
AI_RATE_LIMIT_WINDOW_MS=900000
AI_RATE_LIMIT_MAX=20
```

> **Note**: If you don't have an OpenAI API key, the system will work with fallback responses. You can still test all features!

### Run Database Migrations

Execute these SQL files in your Supabase SQL Editor (in order):

1. **20260302_000001_create_ai_logs.sql** - AI logging table
2. **20260302_000002_create_business_tables.sql** - Business tables (customers, products, invoices)
3. **20260302_000003_create_users_table.sql** - Users table

Or use Supabase CLI:

```bash
cd supabase
supabase db push
```

### Migrate MongoDB Users (if applicable)

If you have existing users in MongoDB:

```bash
cd backend
node scripts/migrateMongoToSupabase.js
```

This will:
- Copy all users from MongoDB to Supabase
- Preserve password hashes
- Update store references

### Start Backend

```bash
npm start
# or for development
npm run dev
```

You should see:
```
✅ Using Supabase (PostgreSQL) for all data storage
📦 MongoDB has been removed - fully migrated to Supabase
🚀 Server running on port 5000
```

### Test Health Check

```bash
curl http://localhost:5000/api/health
```

Expected response:
```json
{
  "status": "ok",
  "message": "Server is running",
  "database": "Supabase (PostgreSQL)",
  "features": {
    "authentication": "Supabase",
    "aiIntelligence": "Enabled",
    "billing": "Supabase"
  }
}
```

---

## 2. Test AI Features

### Get Authentication Token

First, register or login to get a JWT token:

```bash
# Register new user
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "password123",
    "username": "Test User",
    "storeName": "My Store",
    "plan": "free"
  }'
```

Save the `token` from the response.

### Test AI Insights

```bash
curl -X POST http://localhost:5000/api/ai/insights \
  -H "Authorization: Bearer YOUR_TOKEN_HERE" \
  -H "Content-Type: application/json"
```

### Test Revenue Forecast

```bash
curl http://localhost:5000/api/ai/forecast \
  -H "Authorization: Bearer YOUR_TOKEN_HERE"
```

### Test Natural Language Query

```bash
curl -X POST http://localhost:5000/api/ai/query \
  -H "Authorization: Bearer YOUR_TOKEN_HERE" \
  -H "Content-Type: application/json" \
  -d '{"query": "Show all unpaid invoices"}'
```

### Test Anomaly Detection

```bash
curl http://localhost:5000/api/ai/anomalies \
  -H "Authorization: Bearer YOUR_TOKEN_HERE"
```

### Test Upgrade Suggestion

```bash
curl http://localhost:5000/api/ai/upgrade-suggestion \
  -H "Authorization: Bearer YOUR_TOKEN_HERE"
```

### Check AI Usage Stats

```bash
curl http://localhost:5000/api/ai/usage-stats?days=30 \
  -H "Authorization: Bearer YOUR_TOKEN_HERE"
```

---

## 3. Frontend Setup (Optional)

### Install Frontend Dependencies

```bash
cd frontend
npm install
```

### Add AI Components

Copy the example components from `frontend/src/components/ai/` (see below).

### Start Frontend

```bash
npm start
# or
npm run dev
```

---

## 4. Verify Database

### Check Supabase Dashboard

1. Go to your Supabase project dashboard
2. Navigate to **Table Editor**
3. Verify these tables exist:
   - `users`
   - `stores`
   - `subscriptions`
   - `customers`
   - `products`
   - `invoices`
   - `invoice_items`
   - `payments`
   - `ai_logs`
   - `settings`

### Verify Row Level Security

Run this in SQL Editor:

```sql
-- Check RLS is enabled
SELECT tablename, rowsecurity 
FROM pg_tables 
WHERE schemaname = 'public';

-- All tables should show rowsecurity = true
```

---

## 5. Common Issues & Solutions

### Issue: "OPENAI_API_KEY not configured"

**Solution**: This is just a warning. The system works with fallback responses. To enable full AI features, add your OpenAI API key to `.env`.

### Issue: Rate limit errors

**Solution**: Default is 20 requests per 15 minutes. Increase in `.env`:

```bash
AI_RATE_LIMIT_MAX=50
```

### Issue: "Store ID is required"

**Solution**: Make sure the user has a store created. The register endpoint automatically creates a store.

### Issue: SQL migration errors

**Solution**: Ensure you run migrations in order. If using Supabase dashboard, copy-paste each SQL file content into the SQL Editor.

### Issue: "Failed to connect to MongoDB"

**Solution**: This means MongoDB connection code is still present. Verify you've updated `server.js` to remove MongoDB connection.

---

## 6. Production Deployment

### Checklist

- [ ] Set strong `JWT_SECRET`
- [ ] Configure production `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`
- [ ] Add production `OPENAI_API_KEY`
- [ ] Set `NODE_ENV=production`
- [ ] Configure `CORS_ORIGINS` for your production domain
- [ ] Enable HTTPS
- [ ] Run all database migrations in production Supabase
- [ ] Test all AI endpoints in production
- [ ] Set up monitoring and logging
- [ ] Configure database backups

### Environment Variables for Production

```bash
NODE_ENV=production
PORT=5000

# Strong JWT secret (generate: openssl rand -base64 32)
JWT_SECRET=<strong-random-string>

# Production Supabase
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<production-service-role-key>

# OpenAI
OPENAI_API_KEY=sk-proj-<production-key>
OPENAI_MODEL=gpt-3.5-turbo

# CORS (your frontend domain)
CORS_ORIGINS=https://yourdomain.com

# Rate Limiting
AI_RATE_LIMIT_WINDOW_MS=900000
AI_RATE_LIMIT_MAX=20
```

---

## 7. Monitoring

### View AI Logs

In Supabase SQL Editor:

```sql
-- Recent AI activity
SELECT 
  feature_type,
  COUNT(*) as usage_count,
  MAX(created_at) as last_used
FROM ai_logs
WHERE created_at > NOW() - INTERVAL '7 days'
GROUP BY feature_type
ORDER BY usage_count DESC;

-- Check for errors
SELECT * FROM ai_logs 
WHERE output_payload->>'error' IS NOT NULL 
ORDER BY created_at DESC;
```

### Monitor OpenAI Costs

1. Go to https://platform.openai.com/usage
2. Monitor daily API usage
3. Set up billing alerts

---

## 8. Next Steps

### Recommended Actions

1. **Add sample data** - Create test customers, products, and invoices to see AI features in action
2. **Test all features** - Try each AI endpoint with real data
3. **Customize prompts** - Edit AI service files to adjust AI behavior
4. **Build frontend** - Create beautiful UI for AI features
5. **Monitor usage** - Track AI feature adoption

### Advanced Features (Optional)

- Set up Redis for distributed caching
- Implement Python microservice for advanced ML forecasting
- Add real-time websocket updates for anomaly alerts
- Create automated email reports with AI insights
- Fine-tune custom AI models

---

## 9. Getting Help

### Resources

- **Full Documentation**: See `AI_IMPLEMENTATION_GUIDE.md`
- **API Reference**: All endpoints documented in guide
- **Database Schema**: See migration files in `supabase/migrations/`

### Troubleshooting

- Check backend logs: `npm start` shows all errors
- Verify token: Use jwt.io to decode your JWT
- Test without auth: Use health check endpoint first
- Check Supabase logs: View in Supabase dashboard

---

## Success! 🎉

You now have:
- ✅ AI-powered business insights
- ✅ Revenue forecasting
- ✅ Natural language querying
- ✅ Anomaly detection
- ✅ Smart subscription suggestions
- ✅ Full Supabase migration (no MongoDB)

**Total setup time**: ~10-15 minutes

---

## Quick Commands Reference

```bash
# Backend
cd backend
npm install
npm start

# Run migration
node scripts/migrateMongoToSupabase.js

# Test health
curl http://localhost:5000/api/health

# Test AI (after getting token)
curl -X POST http://localhost:5000/api/ai/insights \
  -H "Authorization: Bearer YOUR_TOKEN"
```

---

**Ready to revolutionize your billing platform with AI! 🚀**
