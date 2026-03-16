// User Roles
export const USER_ROLES = {
  ADMIN: 'admin',
  STORE: 'store',
  USER: 'user',
};

// Role Permissions
export const ROLE_PERMISSIONS = {
  admin: [
    'manage_users',
    'manage_stores',
    'view_dashboard',
    'manage_invoices',
    'manage_settings',
    'view_reports',
  ],
  store: [
    'view_dashboard',
    'manage_customers',
    'manage_products',
    'create_invoices',
    'manage_payments',
    'view_sales',
    'view_settings',
  ],
};
