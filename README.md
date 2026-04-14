# Billing Software

Full-stack billing and subscription platform with:
- Node.js + Express backend
- React + Vite frontend
- Supabase for authentication and primary data storage
- JWT-based API auth for protected backend routes

## Tech Stack

- Backend: Node.js, Express, Supabase JS, JWT, Nodemailer, Twilio
- Frontend: React, Vite, Axios, React Router
- Database/Auth: Supabase (PostgreSQL + Supabase Auth)

## Repository Structure

- backend: API server, business logic, middleware, scripts
- frontend: React web app
- supabase: SQL migrations, seed scripts, edge functions
- docs: architecture and project documentation
- archive: legacy docs and historical materials

## Prerequisites

- Node.js 18+ (recommended: current LTS)
- npm 9+
- Supabase project (URL + keys)

## Project Setup

### 1) Clone and install dependencies

```bash
# from repository root
cd backend
npm install

cd ../frontend
npm install
```

### 2) Configure environment files

Create these files from examples.

PowerShell:

```bash
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
```

CMD:

```bash
copy backend\\.env.example backend\\.env
copy frontend\\.env.example frontend\\.env
```

Git Bash or WSL:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Then fill in real values as described below.

### 3) Apply Supabase migrations

Run SQL files from the supabase/migrations folder in your Supabase SQL Editor in order.

Suggested order:
1. 20260222_000001_init_subscriptions.sql
2. 20260223_001_store_subscription_approval_flow.sql
3. 20260302_000001_create_ai_logs.sql
4. 20260302_000002_create_business_tables.sql
5. 20260302_000003_create_users_table.sql
6. 20260309_000001_update_users_for_supabase_auth.sql
7. 20260316_000001_add_gateway_response_to_subscriptions.sql
8. 20260317_000001_harden_subscription_payment_flow.sql
9. 20260317_000002_enforce_unique_utr.sql
10. 20260317_000003_fix_users_insert_rls.sql
11. 20260317_000004_enforce_unique_users_email.sql

Note: 20260317_000005_temp_allow_duplicate_users_email.sql appears to be a temporary/testing migration. Apply only if you intentionally want that behavior.

### 4) Start backend and frontend

Open two terminals.

Terminal 1 (backend):
```bash
cd backend
npm run dev
```

Terminal 2 (frontend):
```bash
cd frontend
npm run dev
```

Default URLs:
- Frontend: http://localhost:5173
- Backend API: http://localhost:5000/api
- Backend health: http://localhost:5000/api/health

## Required Environment Variables

Important: backend code expects SUPABASE_SERVICE_ROLE_KEY (not SUPABASE_SERVICE_KEY).

### Backend (backend/.env)

Required for local development:

- SUPABASE_URL: Your Supabase project URL
- SUPABASE_SERVICE_ROLE_KEY: Supabase service role key (server-side only)
- JWT_SECRET: Secret used to sign backend JWT tokens

Strongly recommended / commonly needed:

- PORT: API port (default 5000)
- HOST: Server bind host (default 0.0.0.0)
- FRONTEND_URL: Frontend base URL (used for redirects and email links)
- CORS_ORIGINS: Comma-separated list of allowed origins

Used by specific features:

- SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, FROM_EMAIL
  - Needed for email delivery (approval notifications, OTP emails)
- PUBLIC_API_BASE_URL
  - Public backend URL used in one-click approval links sent via email
- PUBLIC_INVOICE_BASE_URL
  - Public URL base for invoice links in mail/SMS templates
- RATE_LIMIT_WINDOW_MS, RATE_LIMIT_MAX
  - API rate-limit tuning
- AI_RATE_LIMIT_WINDOW_MS, AI_RATE_LIMIT_MAX
  - AI route rate-limit tuning
- OPENAI_API_KEY, OPENAI_MODEL
  - AI features
- TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER
  - SMS/WhatsApp notifications
- INVOICE_NUMBER_PAD
  - Invoice sequence formatting
- ALLOW_DUPLICATE_EMAIL_REGISTRATION
  - Testing toggle; keep false in production

Legacy / migration scripts only:

- MONGO_URI or MONGODB_URI
  - Only needed by legacy migration/support scripts
- ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_USERNAME
  - Used by admin seed/maintenance scripts

### Frontend (frontend/.env)

Required:

- VITE_API_URL: Backend API base URL (example: http://localhost:5000/api)
- VITE_SUPABASE_URL: Supabase project URL
- VITE_SUPABASE_KEY: Supabase anon/public key (safe for frontend)

## Run Instructions

### Backend commands

```bash
cd backend
npm run dev      # run with nodemon
npm start        # run with node
npm run seed:admin
npm run auth:reconcile
npm run auth:reconcile:apply
```

### Frontend commands

```bash
cd frontend
npm run dev      # development server
npm run build    # production build
npm run preview  # preview built app
```

## Authentication Flow

This project uses a dual-table auth design:
- Supabase Auth auth.users stores credentials and signs users in
- public.users stores profile metadata (role, username, etc.)

Passwords are handled by Supabase Auth and are not stored in public.users.

### Token model

- Backend issues JWT token after successful login/register
- Token is sent as Authorization: Bearer <token>
- Frontend stores token in sessionStorage
- Auth middleware validates JWT and attaches req.user:
  - userId
  - role
  - storeId (for non-admin users)

### Registration flow (store users)

1. Client calls POST /api/auth/register with username, email, password, storeName.
2. Backend creates user in Supabase Auth.
3. Backend creates/ensures matching profile row in public.users using same user id.
4. Backend creates a store with pending approval state.
5. Backend attempts to send admin approval email with one-click approve/reject links.
6. Backend returns JWT + user/store context.

### Login flow

1. Client calls POST /api/auth/login.
2. Backend authenticates credentials with Supabase Auth.
3. Backend loads user profile and store(s).
4. If admin role:
   - Login succeeds without store context.
5. If store role:
   - Store approval and subscription status are evaluated.
   - If one valid store exists, JWT is issued with storeId.
   - If multiple stores exist, API returns selectable store list.
   - If store is blocked (pending/rejected/inactive), login may be restricted with status message.

### Store switching flow

- Client calls POST /api/auth/switch-store with target store id.
- Backend verifies ownership and returns a new JWT bound to the selected store.

### Password flows

Authenticated password change:
- POST /api/auth/change-password (requires JWT)

OTP reset flow:
1. POST /api/auth/forgot-password (generates and emails 6-digit OTP)
2. POST /api/auth/verify-otp
3. POST /api/auth/reset-password-with-otp
4. GET /api/auth/otp-status for countdown/status support

Implementation note: OTPs are currently kept in-memory on the backend with short expiration.

### Route protection and access control

- auth middleware enforces JWT validation
- requireRole middleware protects admin-only routes
- requireStore middleware enforces store context
- checkTrialExpiry/checkSubscription/checkStoreApproval enforce subscription and approval constraints on protected business routes

### Frontend auth behavior

- Axios request interceptor attaches Bearer token from sessionStorage.
- On 401, session is cleared and user is redirected to /login.
- On 402 (subscription issues), session is cleared and user is redirected to /subscription.
- Auth state persists for browser session only (sessionStorage).

## Quick Verification Checklist

- Backend starts and /api/health returns status ok
- Frontend loads and can reach backend via VITE_API_URL
- Register a store account successfully
- Admin approval flow works (if SMTP configured)
- Login returns token and store context
- Protected routes reject missing/invalid token with 401

## Troubleshooting

- Supabase init error on backend startup:
  - Verify SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in backend/.env
- 401 on protected APIs:
  - Check token in sessionStorage and JWT_SECRET consistency
- CORS errors:
  - Set CORS_ORIGINS to include your frontend origin
- OTP email not arriving:
  - Verify SMTP_* variables and provider settings
- Approval links not working externally:
  - Ensure PUBLIC_API_BASE_URL is public, not localhost

## Maintenance Notes

- Keep service role key only in backend environment.
- Use strong JWT_SECRET in production.
- Do not commit .env files.
- Consider replacing in-memory OTP store with Redis or DB for multi-instance deployments.
