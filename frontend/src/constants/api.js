// API Endpoints
export const API_BASE_URL = 'http://localhost:5000/api';

export const API_ENDPOINTS = {
  // Auth
  AUTH: {
    LOGIN: '/auth/login',
    REGISTER: '/auth/register',
    LOGOUT: '/auth/logout',
  },

  // Users
  USERS: '/admin/users',

  // Customers
  CUSTOMERS: '/customers',
  
  // Products
  PRODUCTS: '/products',

  // Invoices
  INVOICES: '/invoices',

  // Payments
  PAYMENTS: '/payments',

  // Reports
  REPORTS: '/reports',

  // Sales
  SALES: '/sales',

  // Admin
  ADMIN: {
    DASHBOARD: '/admin/dashboard',
    STORES: '/admin/stores',
    USERS: '/admin/users',
    INVOICES: '/admin/invoices',
    SETTINGS: '/admin/settings',
    SUBSCRIPTION_REQUESTS: '/admin/subscription-requests',
  },

  // Subscription
  SUBSCRIPTION: {
    CREATE: '/subscription/create',
    CHECK: '/subscription/check',
  },

  // Settings
  SETTINGS: '/settings',
};

// Pagination
export const DEFAULT_PAGE_SIZE = 10;
export const PAGE_SIZES = [10, 25, 50, 100];

// Timeout
export const REQUEST_TIMEOUT = 30000; // 30 seconds
