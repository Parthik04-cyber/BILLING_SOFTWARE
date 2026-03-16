# Billing Application - Complete Setup Guide

## Quick Start

### Prerequisites
- Node.js (v14 or higher)
- MongoDB running locally or connection string ready
- npm or yarn package manager

### Step 1: Backend Setup

1. Navigate to backend folder:
```bash
cd backend
```

2. Install dependencies (already done):
```bash
npm install
```

3. Create `.env` file (copy from `.env.example`):
```bash
cp .env.example .env
```

4. Update `.env` with your MongoDB URI:
```env
PORT=5000
MONGODB_URI=mongodb://localhost:27017/billing_db
JWT_SECRET=your_super_secret_jwt_key_change_this_in_production
NODE_ENV=development
CORS_ORIGINS=http://localhost:3000
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX=200
INVOICE_NUMBER_PAD=5
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=strong_password_here
ADMIN_USERNAME=admin
PUBLIC_INVOICE_BASE_URL=http://localhost:5000
SMTP_HOST=
SMTP_PORT=
SMTP_USER=
SMTP_PASS=
FROM_EMAIL=
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_FROM_NUMBER=
```

5. Ensure MongoDB is running:
```bash
# On Windows with MongoDB installed
mongod
```

6. Start backend server:
```bash
npm start
```

You should see: `Server running on port 5000` and `MongoDB connected successfully`

### Step 2: Frontend Setup

1. In a new terminal, navigate to frontend folder:
```bash
cd frontend
```

2. Install dependencies (already done):
```bash
npm install
```

3. Create `.env` file (copy from `.env.example`):
```bash
cp .env.example .env
```

4. Update `.env` if backend is on different host:
```env
REACT_APP_API_URL=http://localhost:5000/api
```

5. Start frontend:
```bash
npm start
```

The app will open at `http://localhost:3000`

## First Time Usage

1. **Register Account**: 
   - Click "Register" link on login page
   - Create username, email, and password
   - Click "Register" button

2. **Create Store**:
   - POST `/api/stores` with `{ "name": "My Store" }`
   - Or include `storeName` in registration payload to create automatically

3. **Login & Store Selection**:
   - If you own multiple stores, login returns a store list
   - Call `/api/auth/switch-store` with `{ "storeId": "..." }` to get a store-scoped token

4. **Add Customers**:
   - Go to "Customers" page
   - Click "Add Customer"
   - Fill in details (Name, Email, Phone are required)
   - Click "Save"

5. **Add Products**:
   - Go to "Products" page
   - Click "Add Product"
   - Fill in Name, Price, GST Rate (18% default)
   - Click "Save"

6. **Create Invoice**:
   - Go to "Invoices" page
   - Click "Create Invoice"
   - Select a customer
   - Add products by selecting them and quantity
   - Click "Add Item"
   - Review totals (with GST calculated)
   - Click "Create Invoice"

7. **Download Invoice**:
   - On Invoices page, click "PDF" button
   - PDF downloads automatically

## Troubleshooting

### MongoDB Connection Error
- **Problem**: "MongoDB connection error" on backend startup
- **Solution**: 
  - Make sure MongoDB is running
  - Check MongoDB URI in `.env`
  - Verify connection string format: `mongodb://localhost:27017/database_name`

### API Connection Error on Frontend
- **Problem**: "Failed to load..." or 404 errors
- **Solution**:
  - Ensure backend is running on port 5000
  - Check `REACT_APP_API_URL` in frontend `.env`
  - Restart frontend after changing `.env`

### Port Already in Use
- **Problem**: "Port 5000 already in use"
- **Solution**: 
  - Change PORT in backend `.env` to different number (e.g., 5001)
  - Update frontend `.env` REACT_APP_API_URL accordingly

### Form Validation Errors
- **Problem**: Getting validation errors when saving
- **Solution**:
  - Email must be valid email format
  - Phone must contain numbers and optional characters: `-+() `
  - GST number must be 15 characters (if provided)
  - All required fields must be filled

## Development Notes

### Backend Structure
- `config/db.js` - MongoDB connection
- `models/` - Mongoose schemas
- `routes/` - API endpoints
- `middleware/auth.js` - JWT authentication
- `utils/pdfGenerator.js` - PDF creation

### Frontend Structure
- `components/` - React components
- `context/AuthContext.js` - Authentication state
- `services/api.js` - API client with interceptors
- Custom error handling throughout

### Key Features
- JWT token-based authentication
- Automatic token refresh on 401
- Input validation on both frontend and backend
- Error messages displayed to users
- PDF generation with invoices
- GST calculation on invoice items
- Responsive design

## Production Deployment

Before deploying to production:

1. Update JWT_SECRET to a strong random string
2. Update MONGODB_URI to production database
3. Set NODE_ENV to 'production'
4. Build frontend: `npm run build`
5. Use environment variables for sensitive data
6. Enable HTTPS
7. Set up proper CORS configuration
8. Use a reverse proxy (nginx) for frontend
9. Add rate limiting
10. Setup database backups

## API Documentation

All API endpoints require JWT token in Authorization header except `/auth/*`:

```
Authorization: Bearer your_jwt_token
```

See README.md for complete API endpoint documentation.
