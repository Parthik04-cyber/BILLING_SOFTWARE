# Frontend Architecture Guide

## Overview
The frontend uses a feature-based, modular architecture designed for scalability and maintainability.

## Directory Structure

### `/src/features` - Feature Modules
Each feature is self-contained with its own components, hooks, and services.

```
features/
├── auth/                   # Authentication & Authorization
├── dashboard/              # User Dashboard
├── invoices/               # Invoice Management
├── customers/              # Customer Management
├── products/               # Product Catalog
├── payments/               # Payment Processing
├── reports/                # Reporting & Analytics
├── sales/                  # Sales Management
├── admin/                  # Admin Panel
├── subscription/           # Subscription Management
└── settings/               # Application Settings
```

**Feature Structure:**
```
feature/
├── components/             # React Components
├── hooks/                  # Feature-specific hooks
├── services/               # API & Business Logic
├── context/                # Feature context (if needed)
└── index.js                # Barrel export
```

### `/src/shared` - Shared/Common Code
Reusable code used across multiple features.

```
shared/
├── components/             # Reusable UI Components
│   ├── Button/
│   ├── Modal/
│   ├── Card/
│   └── Header/
├── hooks/                  # Custom React Hooks
│   ├── useFetch.js
│   ├── useApi.js
│   └── useLocalStorage.js
└── context/                # Global Context Providers
    ├── ThemeContext.js
    └── AppContext.js
```

### `/src/services` - Global Services
Application-wide services for API communication and business logic.

- `api.js` - Axios instance with interceptors
- `authService.js` - Authentication logic
- `storageService.js` - localStorage management
- `notificationService.js` - Toast/notification system

### `/src/constants` - Application Constants
Centralized constants and configuration values.

- `api.js` - API endpoints
- `roles.js` - User roles and permissions
- `status.js` - Business status constants
- `errors.js` - Error codes and messages

### `/src/utils` - Utility Functions
Pure utility functions for common operations.

- `validators.js` - Input validation
- `formatters.js` - Data formatting
- `helpers.js` - Helper functions

### `/src/layouts` - Page Layouts
Reusable layout components for different page types.

- `AdminLayout.js` - Admin dashboard layout
- `StoreLayout.js` - Store dashboard layout
- `AuthLayout.js` - Authentication pages layout

### `/src/config` - Configuration
Application configuration and setup.

- `axios.js` - Axios instance configuration
- `app.js` - General app configuration

## Barrel Export Pattern

Each feature and folder includes an `index.js` barrel export for clean imports.

**Example - Feature Export:**
```javascript
// src/features/auth/index.js
export { Login, Register, Payment } from './components';
export { useAuth } from './context';
export * as authService from './services';
```

**Clean Import:**
```javascript
import { Login, useAuth, authService } from './features/auth';
```

## Import Guidelines

### ✅ DO

```javascript
// Use barrel exports
import { Dashboard } from './features/dashboard';
import { Button, Modal } from './shared/components';
import { useApi } from './shared/hooks';
import { formatCurrency, calculateGST } from './utils';
import { API_ENDPOINTS } from './constants';

// Import services
import apiClient from './config/axios';
```

### ❌ DON'T

```javascript
// Don't use long relative paths
import Dashboard from '../../../features/dashboard/components/Dashboard';

// Don't mix imports
import Login from './components/Auth/Login'; // Use feature path instead
```

## Adding New Features

1. **Create Feature Folder**
```bash
mkdir -p src/features/newfeature/{components,hooks,services,context}
```

2. **Create Barrel Export**
```javascript
// src/features/newfeature/index.js
export { default as Component1 } from './components/Component1';
export { default as Component2 } from './components/Component2';
```

3. **Update App.js Routes**
```javascript
import { Component } from './features/newfeature';
```

## File Naming Conventions

- **Components**: PascalCase (e.g., `Dashboard.js`)
- **Hooks**: camelCase with 'use' prefix (e.g., `useApi.js`)
- **Services**: camelCase (e.g., `authService.js`)
- **Utils**: camelCase (e.g., `validators.js`)
- **Context**: PascalCase with Context suffix (e.g., `AuthContext.js`)

## Performance Tips

1. **Lazy Load Features**
```javascript
const Dashboard = lazy(() => import('./features/dashboard'));
```

2. **Code Splitting by Route**
Use React Router's `lazy()` for route-based splitting.

3. **Memoize Components**
```javascript
export default memo(MyComponent);
```

## Testing Structure

Tests should mirror source structure:
```
tests/
├── features/
│   ├── auth/
│   └── dashboard/
├── shared/
│   ├── components/
│   └── hooks/
└── utils/
```

## Common Patterns

### Feature Service
```javascript
// src/features/invoices/services/invoiceService.js
import apiClient from '../../../config/axios';
import { API_ENDPOINTS } from '../../../constants';

export const fetchInvoices = async () => {
  const response = await apiClient.get(API_ENDPOINTS.INVOICES);
  return response.data;
};
```

### Custom Hook
```javascript
// src/shared/hooks/useApi.js
export const useApi = (endpoint) => {
  const [data, setData] = useState(null);
  // Implementation
};
```

### Reusable Component
```javascript
// src/shared/components/Button/Button.js
export default function Button({ label, onClick, variant = 'primary' }) {
  // Implementation
}
```

---

**Last Updated:** Feb 2026
**Version:** 1.0 (SaaS-Grade Architecture)
