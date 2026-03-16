require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const corsOptions = require('./config/cors');
const { validateEnv } = require('./config/env');
const errorHandler = require('./middleware/errorHandler');

const app = express();
app.set('trust proxy', 1);

validateEnv();

console.log('✅ Using Supabase (PostgreSQL) for all data storage');
console.log('📦 MongoDB has been removed - fully migrated to Supabase');

// Middleware
app.use(helmet());
app.use(cors(corsOptions));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

const limiter = rateLimit({
  windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS || 15 * 60 * 1000),
  max: Number(process.env.RATE_LIMIT_MAX || 200),
  standardHeaders: true,
  legacyHeaders: false
});
app.use(limiter);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    message: 'Server is running',
    database: 'Supabase (PostgreSQL)',
    features: {
      authentication: 'Supabase',
      aiIntelligence: 'Enabled',
      billing: 'Supabase'
    }
  });
});

// Routes
// NOTE: Most routes temporarily disabled - require MongoDB to Supabase migration
// See MONGODB_TO_SUPABASE_MIGRATION.md for details

// Explicit favicon handler to avoid 500s on /favicon.ico
app.get('/favicon.ico', (req, res) => {
  res.status(204).end();
});

// Recovery link compatibility route: redirect backend reset URL to frontend page
app.get('/reset-password', (req, res) => {
  const frontendBaseUrl = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, '');
  const queryString = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
  res.redirect(302, `${frontendBaseUrl}/reset-password${queryString}`);
});

app.use('/api/auth', require('./routes/auth'));

// Direct one-click admin actions from email links.
app.use('/api/admin', require('./routes/adminApprovalPublic'));

// Admin Approval Routes - For subscription approval/rejection
// Public endpoints protected by secure tokens, admin endpoints require auth
app.use('/api/admin/approval', require('./routes/adminApproval'));

// Subscriptions Routes - Payment completion and status
app.use('/api/subscriptions', require('./routes/subscriptions'));

// AI Intelligence Layer Routes
app.use('/api/ai', require('./routes/ai'));

app.use('/api/customers', require('./routes/customers'));
app.use('/api/products', require('./routes/products'));
app.use('/api/invoices', require('./routes/invoices'));
// app.use('/api/stores', require('./routes/stores'));
// app.use('/api/payments', require('./routes/payments'));
// app.use('/api/sales', require('./routes/sales'));
// app.use('/api/settings', require('./routes/settings'));
app.use('/api/admin', require('./routes/admin'));

// Error handling middleware
app.use(errorHandler);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

const PORT = process.env.PORT || 5000;
const HOST = process.env.HOST || '0.0.0.0';
const FALLBACK_PORT = Number(process.env.FALLBACK_PORT || Number(PORT) + 1);

const startServer = (port, allowFallback) => {
  const server = app.listen(port, HOST, () => {
    if (port !== Number(PORT)) {
      console.warn(`\n⚠️  Port ${PORT} is busy. Started server on fallback port ${port}.`);
    }
    console.log(`\n🚀 Server running on ${HOST}:${port}`);
    console.log(`📝 Visit http://localhost:${port}/api/health\n`);
  });

  server.on('error', (error) => {
    if (error.code === 'EADDRINUSE') {
      if (allowFallback && port !== FALLBACK_PORT) {
        console.warn(`⚠️  Port ${port} is already in use. Retrying on port ${FALLBACK_PORT}...`);
        return startServer(FALLBACK_PORT, false);
      }

      console.error(`❌ Unable to start server: port ${port} is already in use.`);
      console.error('Set PORT/FALLBACK_PORT in backend/.env or stop the conflicting process.');
      process.exit(1);
    }

    console.error('❌ Failed to start server:', error.message);
    process.exit(1);
  });

  return server;
};

startServer(Number(PORT), true);
