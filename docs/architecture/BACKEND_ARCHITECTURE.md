# Backend Architecture Guide

## Overview
The backend uses a modular, service-oriented architecture for scalable and maintainable API development.

## Directory Structure

```
backend/
├── config/                 # Configuration
│   ├── db.js              # Database connection
│   ├── env.js             # Environment variables
│   └── cors.js            # CORS configuration
├── controllers/            # Route Handlers (Business Logic)
│   ├── authController.js
│   ├── customerController.js
│   ├── productController.js
│   ├── invoiceController.js
│   ├── paymentController.js
│   ├── adminController.js
│   ├── subscriptionController.js
│   ├── storeController.js
│   ├── settingsController.js
│   └── salesController.js
├── models/                 # Mongoose Schemas
│   ├── User.js
│   ├── Customer.js
│   ├── Product.js
│   ├── Invoice.js
│   ├── Payment.js
│   ├── Store.js
│   ├── Subscription.js
│   └── SubscriptionRequest.js
├── routes/                 # API Routes
│   ├── auth.js
│   ├── customers.js
│   ├── products.js
│   ├── invoices.js
│   ├── payments.js
│   ├── admin.js
│   ├── subscription.js
│   └── index.js
├── middleware/             # Express Middleware
│   ├── auth.js             # JWT verification
│   ├── errorHandler.js     # Error handling
│   ├── asyncHandler.js     # Async/await wrapper
│   ├── requireRole.js      # Role-based auth
│   ├── requireStore.js     # Store verification
│   └── checkSubscription.js
├── services/               # Business Logic Services
│   ├── emailService.js     # Email sending
│   ├── pdfService.js       # PDF generation
│   └── paymentService.js   # Payment processing
├── utils/                  # Utility Functions
│   ├── logger.js           # Logging
│   └── helpers.js          # Helper functions
├── validators/             # Input Validation
│   ├── authValidator.js
│   └── invoiceValidator.js
├── server.js               # Express Server Setup
└── package.json
```

## Layer Responsibilities

### 1. Routes (`/routes`)
- Define API endpoints
- Map to controllers
- Apply middleware

```javascript
router.post('/login', authValidator, authController.login);
```

### 2. Controllers (`/controllers`)
- Handle requests
- Call services
- Return responses
- Handle HTTP logic

```javascript
export const login = async (req, res) => {
  const user = await authService.login(req.body);
  res.json({ token: user.token });
};
```

### 3. Services (`/services`)
- Implement business logic
- Interact with models
- Call external APIs
- Reusable across controllers

```javascript
export const login = async (email, password) => {
  const user = await User.findOne({ email });
  if (!user) throw new Error('User not found');
  // Authentication logic
};
```

### 4. Models (`/models`)
- Define data schemas
- Database interactions
- Validations

```javascript
const userSchema = new Schema({
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['admin', 'store'] },
});
```

### 5. Middleware (`/middleware`)
- Request processing
- Authentication
- Error handling
- Request validation

```javascript
export const requiredAuth = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Unauthorized' });
  // Verify token
};
```

## Request Flow

```
Request → Routes → Middleware → Controllers → Services → Models → Database
                      ↓
                   Response
```

## API Structure

### RESTful Endpoints
```
GET    /api/customers           - List customers
GET    /api/customers/:id       - Get customer
POST   /api/customers           - Create customer
PUT    /api/customers/:id       - Update customer
DELETE /api/customers/:id       - Delete customer
```

### Controller Pattern
```javascript
export const getCustomers = asyncHandler(async (req, res) => {
  const customers = await Customer.find();
  res.json(customers);
});

export const getCustomer = asyncHandler(async (req, res) => {
  const customer = await Customer.findById(req.params.id);
  if (!customer) return res.status(404).json({ error: 'Not found' });
  res.json(customer);
});

export const createCustomer = asyncHandler(async (req, res) => {
  validateCustomer(req.body);
  const customer = new Customer(req.body);
  await customer.save();
  res.status(201).json(customer);
});

export const updateCustomer = asyncHandler(async (req, res) => {
  validateCustomer(req.body);
  const customer = await Customer.findByIdAndUpdate(req.params.id, req.body);
  res.json(customer);
});

export const deleteCustomer = asyncHandler(async (req, res) => {
  await Customer.findByIdAndDelete(req.params.id);
  res.json({ message: 'Deleted' });
});
```

## Authentication Flow

```
1. User submits credentials
2. Router validates input
3. Controller calls authService.login()
4. Service finds user, verifies password
5. JWT token generated
6. Token returned to client
7. Client includes token in Authorization header
8. Middleware verifies token on protected routes
```

## Error Handling

### Centralized Error Handler
```javascript
// middleware/errorHandler.js
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({
    error: err.message,
    status: err.status || 500,
  });
});
```

### Async Handler Wrapper
```javascript
// middleware/asyncHandler.js
export const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};
```

## Database Connection

```javascript
// config/db.js
import mongoose from 'mongoose';

export const connectDB = async () => {
  await mongoose.connect(process.env.MONGODB_URI);
};
```

## Environment Variables

```env
NODE_ENV=development
PORT=5000
MONGODB_URI=mongodb://localhost:27017/billing
JWT_SECRET=your_secret_key
```

## Adding New Feature

1. **Create Model** (`models/Feature.js`)
```javascript
const featureSchema = new Schema({ /* ... */ });
export default mongoose.model('Feature', featureSchema);
```

2. **Create Service** (`services/featureService.js`)
```javascript
export const getFeatures = async () => {
  return Feature.find();
};
```

3. **Create Controller** (`controllers/featureController.js`)
```javascript
export const getFeatures = asyncHandler(async (req, res) => {
  const features = await featureService.getFeatures();
  res.json(features);
});
```

4. **Create Routes** (`routes/feature.js`)
```javascript
router.get('/', featureController.getFeatures);
```

5. **Register Routes** (`routes/index.js`)
```javascript
app.use('/api/features', featureRoutes);
```

## API Endpoints Summary

### Auth
- `POST /api/auth/register` - Register
- `POST /api/auth/login` - Login

### Resources (Protected)
- `GET/POST /api/customers` - Customers
- `GET/POST /api/products` - Products
- `GET/POST /api/invoices` - Invoices
- `GET/POST /api/payments` - Payments

### Admin (Admin Only)
- `GET /api/admin/dashboard` - Dashboard
- `GET /api/admin/users` - Users
- `GET /api/admin/stores` - Stores

## Best Practices

1. **Use asyncHandler for all controllers**
2. **Validate input in validators folder**
3. **Keep business logic in services**
4. **Use middleware for cross-cutting concerns**
5. **Implement proper error handling**
6. **Log important operations**
7. **Use environment variables for config**
8. **Implement rate limiting in production**
9. **Add request logging middleware**
10. **Use dependency injection pattern**

---

**Last Updated:** Feb 2026
**Version:** 1.0 (SaaS-Grade Architecture)
