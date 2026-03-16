# Billing Software - Professional SaaS Application

Production-ready invoice and subscription management system with modern SaaS architecture.

## 🚀 Quick Start

```bash
# Terminal 1: Backend
cd backend && npm install && npm start

# Terminal 2: Frontend  
cd frontend && npm install && npm start

# Visit http://localhost:3000
```

👉 **New to the project?** See [docs/START_HERE.md](docs/START_HERE.md)

## ✨ Core Features

- 🔐 **JWT Authentication** - Secure user registration and login
- 🏬 **Multi-Store SaaS** - Multiple stores with strict data isolation
- 🛡️ **Role-Based Access Control** - Admin vs store permissions
- 👥 **Customer Management** - Full CRUD with organization
- 📦 **Product Catalog** - Products with pricing and GST
- 📄 **Invoice Management** - Generation, tracking, PDF export
- 💳 **Payment Processing** - UPI and subscriptions (Razorpay)
- 📊 **Dashboards & Reports** - Analytics and business insights
- 📧 **Email Notifications** - Transactional emails (Resend)

## 💻 Technology Stack

### Frontend
- React 18 + React Router v6
- Axios & modern JavaScript
- Feature-based modular architecture

### Backend
- Node.js + Express.js
- Supabase (PostgreSQL) with real-time
- JWT authentication + Bcrypt
- PDFKit, Razorpay, Resend integration

### Infrastructure
- GitHub Actions (CI/CD)
- Environment-based configuration
- Supabase Edge Functions

## 📂 Project Structure

```
billing-software/
├── backend/           # Express.js REST API with Supabase
├── frontend/          # React SPA with feature-based architecture
├── docs/              # Active documentation ⭐
├── archive/           # Legacy/deprecated documentation
├── supabase/          # Migrations, seeds, edge functions
└── .github/           # Workflows and configurations
```

## 📚 Documentation

Start with these resources:

| Document | Purpose |
|----------|---------|
| [docs/START_HERE.md](docs/START_HERE.md) | **👈 Start here!** Quick overview & setup |
| [docs/SETUP.md](docs/SETUP.md) | Detailed setup & configuration |
| [docs/ARCHITECTURE_OVERVIEW.md](docs/ARCHITECTURE_OVERVIEW.md) | Project structure & patterns |
| [docs/MIGRATION_GUIDE.md](docs/MIGRATION_GUIDE.md) | Feature-based architecture guide |
| [docs/TESTING_CHECKLIST.md](docs/TESTING_CHECKLIST.md) | Testing procedures |

**Need legacy info?** Check [archive/](archive/) folder.

## 🔧 Environment Setup

### Required Environment Variables
- SUPABASE_URL
- SUPABASE_SERVICE_ROLE_KEY
- RAZORPAY_WEBHOOK_SECRET
- ADMIN_EMAIL
- RESEND_API_KEY
- RESEND_FROM

### Required Razorpay Notes Fields
- store_id
- subscription_id
- user_id

## Supabase Setup

### Migrations
```bash
supabase db push
```

### Seed Demo Data
```bash
psql "$SUPABASE_DB_URL" -f supabase/seed/20260222_demo_seed.sql
```

### Required Environment Variables
- SUPABASE_URL
- SUPABASE_SERVICE_ROLE_KEY
- RAZORPAY_WEBHOOK_SECRET
- ADMIN_EMAIL
- RESEND_API_KEY
- RESEND_FROM

### Edge Function Deploy
```bash
supabase functions deploy razorpay-webhook
```

### Subscription Action RPC (Client Usage)

**Auth required:** The user must be logged in so `auth.uid()` is available.

**Example client-side call (cancel):**
```js
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const cancelSubscription = async (subscriptionId) => {
    const { data, error } = await supabase.rpc('request_subscription_action', {
        action: 'cancel',
        target_subscription_id: subscriptionId
    });

    if (error) {
        console.error('Subscription cancel failed:', error.message);
        return null;
    }

    return data;
};
```

**Expected success response:**
```json
[
    {
        "id": "<subscription-uuid>",
        "status": "canceled"
    }
]
```

**Example error handling:**
```js
const { data, error } = await supabase.rpc('request_subscription_action', {
    action: 'cancel',
    target_subscription_id: subscriptionId
});

if (error) {
    // Examples: "Not authenticated", "Subscription not found", "Unsupported action"
    throw new Error(error.message);
}
```

## Project Structure

```
Bill Website/
├── backend/
│   ├── config/
│   │   └── db.js
│   │   └── cors.js
│   │   └── env.js
│   ├── controllers/
│   ├── models/
│   │   ├── User.js
│   │   ├── Store.js
│   │   ├── Customer.js
│   │   ├── Product.js
│   │   └── Invoice.js
│   │   ├── Payment.js
│   │   ├── Sales.js
│   │   └── InvoiceCounter.js
│   ├── routes/
│   │   ├── auth.js
│   │   ├── stores.js
│   │   ├── admin.js
│   │   ├── customers.js
│   │   ├── products.js
│   │   └── invoices.js
│   │   └── payments.js
│   │   └── sales.js
│   ├── middleware/
│   │   └── auth.js
│   │   └── requireRole.js
│   │   └── requireStore.js
│   │   └── errorHandler.js
│   ├── services/
│   ├── validators/
│   ├── utils/
│   │   └── pdfGenerator.js
│   ├── .env
│   ├── server.js
│   └── package.json
└── frontend/
    ├── public/
    │   └── index.html
    ├── src/
    │   ├── components/
    │   │   ├── Auth/
    │   │   ├── Dashboard/
    │   │   ├── Customers/
    │   │   ├── Products/
    │   │   ├── Invoices/
    │   │   └── Layout/
    │   ├── context/
    │   │   └── AuthContext.js
    │   ├── services/
    │   │   └── api.js
    │   ├── App.js
    │   ├── index.js
    │   └── index.css
    └── package.json
```

## Installation

### Prerequisites
- Node.js (v14 or higher)
- MongoDB installed and running locally
- npm or yarn package manager

### Backend Setup

1. Navigate to the backend directory:
```bash
cd backend
```

2. Install dependencies:
```bash
npm install
```

3. Configure environment variables in `.env`:
```env
PORT=5000
MONGODB_URI=mongodb://localhost:27017/billing_db
JWT_SECRET=your_jwt_secret_key_change_in_production
```

4. Start the backend server:
```bash
npm start
```

For development with auto-reload:
```bash
npm run dev
```

The backend will run on `http://localhost:5000`

### Frontend Setup

1. Navigate to the frontend directory:
```bash
cd frontend
```

2. Install dependencies:
```bash
npm install
```

3. Start the development server:
```bash
npm start
```

The frontend will run on `http://localhost:3000`

## Usage

1. **Register/Login**: Create a new account or login with existing credentials
2. **Add Customers**: Navigate to Customers page and add customer details
3. **Add Products**: Navigate to Products page and add products with pricing and GST rates
4. **Create Invoice**: 
   - Go to Invoices page
   - Click "Create Invoice"
   - Select customer and add products
   - Review totals with GST calculation
   - Submit to create invoice
5. **Download PDF**: Click PDF button on any invoice to download

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login user
- `POST /api/auth/switch-store` - Switch active store

### Stores
- `GET /api/stores` - List stores
- `GET /api/stores/:id` - Store details
- `POST /api/stores` - Create store
- `PUT /api/stores/:id` - Update store

### Customers
- `GET /api/customers` - Get all customers
- `GET /api/customers/:id` - Get single customer
- `POST /api/customers` - Create customer
- `PUT /api/customers/:id` - Update customer
- `DELETE /api/customers/:id` - Delete customer

### Products
- `GET /api/products` - Get all products
- `GET /api/products/:id` - Get single product
- `POST /api/products` - Create product
- `PUT /api/products/:id` - Update product
- `DELETE /api/products/:id` - Delete product

### Invoices
- `GET /api/invoices` - Get all invoices
- `GET /api/invoices/:id` - Get single invoice
- `POST /api/invoices` - Create invoice
- `PUT /api/invoices/:id` - Update invoice
- `DELETE /api/invoices/:id` - Delete invoice
- `GET /api/invoices/:id/pdf` - Download invoice PDF

### Payments
- `GET /api/payments` - List payments
- `GET /api/payments/:id` - Get payment
- `POST /api/payments` - Create payment
- `PUT /api/payments/:id` - Update payment
- `DELETE /api/payments/:id` - Delete payment

### Sales
- `GET /api/sales` - List sales
- `GET /api/sales/:id` - Get sale
- `POST /api/sales` - Create sale
- `PUT /api/sales/:id` - Update sale
- `DELETE /api/sales/:id` - Delete sale

### Admin
- `GET /api/admin/dashboard` - Admin dashboard metrics

## Security Features

- Password hashing with bcrypt
- JWT token-based authentication
- Protected API routes with auth middleware
- Token stored in localStorage
- HTTP-only considerations for production

## Production Deployment

1. Update the `.env` file with production values
2. Set a strong `JWT_SECRET`
3. Update MongoDB URI to production database
4. Build the frontend: `cd frontend && npm run build`
5. Configure CORS for production domains
6. Use environment variables for sensitive data
7. Enable HTTPS
8. Consider using helmet.js for additional security headers

## Contributing

Feel free to submit issues and enhancement requests.

## License

This project is open source and available under the MIT License.
