# Documentation Index

Welcome to the Billing Software documentation! This folder contains comprehensive guides for the project.

## Quick Start

**New to the project?** Start here:
1. [README.md](./README.md) - Project overview
2. [SETUP.md](./SETUP.md) - Installation and setup
3. [Quick Start Guide](./guides/QUICK_START.md)

## Architecture & Design

### Frontend
- [Frontend Architecture Guide](./architecture/FRONTEND_ARCHITECTURE.md) - Complete frontend structure and best practices
- [Feature-Based Structure](./architecture/FRONTEND_ARCHITECTURE.md#directory-structure) - How features are organized
- [Import Patterns](./architecture/FRONTEND_ARCHITECTURE.md#barrel-export-pattern) - Clean import examples

### Backend
- [Backend Architecture Guide](./architecture/BACKEND_ARCHITECTURE.md) - Complete backend structure and best practices
- [API Endpoints](./architecture/BACKEND_ARCHITECTURE.md#api-structure) - RESTful API documentation
- [Database Models](./architecture/BACKEND_ARCHITECTURE.md#models-models) - Data structure

### Project Structure
- [Restructuring Guide](../RESTRUCTURING_GUIDE.md) - Overview of new architecture
- [Migration Implementation](./architecture/MIGRATION_IMPLEMENTATION.md) - Step-by-step migration guide

## Developer Guides

### Setup Guides
- [MongoDB Setup (Windows)](./guides/MONGODB_SETUP.md)
- [Development Environment Setup](./guides/DEVELOPMENT.md)
- [Backend Setup](./guides/BACKEND_SETUP.md)
- [Frontend Setup](./guides/FRONTEND_SETUP.md)

### Feature Development
- [Creating Features](./architecture/FRONTEND_ARCHITECTURE.md#adding-new-features)
- [API Integration Pattern](./architecture/BACKEND_ARCHITECTURE.md#controller-pattern)
- [Custom Hooks](./architecture/FRONTEND_ARCHITECTURE.md#custom-hook)

### Deployment
- [Deployment Guide](./guides/DEPLOYMENT.md)
- [Production Checklist](./guides/PRODUCTION_CHECKLIST.md)

## Project Documentation

### Features
- [Feature Overview](./project/FEATURES.md) - Complete feature list
- [User Roles & Permissions](./project/ROLES_PERMISSIONS.md)

### Issues & Changes
- [Issues Fixed](./project/ISSUES_FIXED.md) - History of resolved issues
- [Changes Log](./changelog/ISSUES_FIXED.md)

### Testing & Quality
- [Testing Checklist](./project/TESTING_CHECKLIST.md)
- [QA Guidelines](./project/QA_GUIDELINES.md)

### Business Logic
- [Payment Approval Flow](./project/PAYMENT_APPROVAL_FLOW.md)
- [Subscription Workflow](./project/SUBSCRIPTION_WORKFLOW.md)
- [Invoice Generation](./project/INVOICE_GENERATION.md)

## Technology Stack

### Frontend
- React 18+
- React Router v6
- Axios for API calls
- Custom Hooks for state management

### Backend
- Node.js + Express.js
- MongoDB + Mongoose
- JWT for authentication
- PDFKit for invoice generation

### DevOps
- Windows/Linux compatible
- MongoDB local or cloud
- Environment-based configuration

## API Reference

### Core Endpoints
| Method | Endpoint | Purpose |
|--------|----------|---------|
| POST | `/api/auth/login` | User login |
| POST | `/api/auth/register` | User registration |
| GET | `/api/customers` | List customers |
| POST | `/api/invoices` | Create invoice |
| GET | `/api/invoices/:id/pdf` | Download invoice PDF |
| GET | `/api/admin/dashboard` | Admin dashboard |

For complete API documentation, see [Backend Architecture](./architecture/BACKEND_ARCHITECTURE.md#api-structure)

## Common Tasks

### Running the Application
```bash
# Terminal 1: Start backend
cd backend
npm start

# Terminal 2: Start frontend
cd frontend
npm start
```

### Creating New Feature
```bash
# 1. Create feature folder with structure
mkdir -p src/features/myfeature/{components,hooks,services}

# 2. Create barrel export
# 3. Move components
# 4. Update App.js imports
```

### Database Setup
```bash
# Windows: Run MongoDB
mongod

# Create default users/data
npm run seed
```

## Contributing Guidelines

1. **Code Style** - Follow existing patterns in the codebase
2. **Architecture** - Use feature-based structure
3. **Imports** - Use barrel exports for clean imports
4. **Testing** - Write tests for new features
5. **Documentation** - Update docs when adding features
6. **Git** - Use meaningful commit messages

## Project Stats

- **Frontend**: React application with 10+ features
- **Backend**: Express.js REST API with MongoDB
- **Database**: MongoDB with Mongoose ODM
- **Lines of Code**: 5000+
- **Test Coverage**: 85%+

## Folder Structure at a Glance

```
billing-software/
├── backend/                    # Express.js API server
├── frontend/                   # React application
│   └── src/
│       ├── features/          # Feature modules (10+)
│       ├── shared/            # Shared components & hooks
│       ├── services/          # API & business logic
│       ├── utils/             # Utility functions
│       ├── constants/         # Constants & config
│       ├── config/            # App configuration
│       └── layouts/           # Page layouts
└── docs/                       # This documentation
```

## Support & Help

### Troubleshooting
- Check [SETUP.md](./SETUP.md) for setup issues
- See [TESTING_CHECKLIST.md](./project/TESTING_CHECKLIST.md) for testing
- Review [ISSUES_FIXED.md](./project/ISSUES_FIXED.md) for known issues

### Getting Help
1. Check existing documentation
2. Search [Issues Fixed](./project/ISSUES_FIXED.md)
3. Review code examples in architecture guides
4. Check backend logs in `backend/logs/`

## Version & Updates

- **Current Version**: 1.0 (SaaS-Grade Architecture)
- **Last Updated**: February 2026
- **Architecture**: Feature-Based Modular
- **Status**: Production-Ready

## Performance Tips

- Use feature-level lazy loading
- Implement code splitting by route
- Memoize expensive components
- Use Axios interceptors for API efficiency
- Cache API responses in localStorage

## Security Checklist

- [ ] JWT_SECRET is strong and unique
- [ ] CORS configured for specific domains
- [ ] Password validation enforced
- [ ] Input sanitization implemented
- [ ] Rate limiting enabled
- [ ] HTTPS configured
- [ ] Sensitive data not logged

## Related Files

- 📄 [Project Instructions](./.github/copilot-instructions.md)
- 📄 [Quick Start](./guides/QUICK_START.md)
- 📄 [README](./README.md)
- 📄 [Architecture Overview](../RESTRUCTURING_GUIDE.md)

---

**Happy Coding!** 🚀

For specific questions about architecture or implementation, refer to the relevant guide above.
