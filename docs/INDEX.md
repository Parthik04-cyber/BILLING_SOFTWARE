# Documentation Index

Welcome to Billing Software Documentation!

## 📍 Start Here

**New to the project?**
1. Read [START_HERE.md](START_HERE.md) (5 min)
2. Follow [SETUP.md](SETUP.md) (15 min)
3. Explore [ARCHITECTURE_OVERVIEW.md](ARCHITECTURE_OVERVIEW.md) (10 min)

## 📚 Active Documentation

### Quick Start & Setup
- [**START_HERE.md**](START_HERE.md) - Quick overview and first steps
- [**SETUP.md**](SETUP.md) - Complete setup and configuration guide

### Architecture & Design
- [**ARCHITECTURE_OVERVIEW.md**](ARCHITECTURE_OVERVIEW.md) - Project structure overview
- [**ARCHITECTURE_GUIDE.md**](ARCHITECTURE_GUIDE.md) - Detailed component architecture
- [**MIGRATION_GUIDE.md**](MIGRATION_GUIDE.md) - Feature-based restructuring guide

### Features & Configuration
- [**PAYMENT_APPROVAL_FLOW.md**](PAYMENT_APPROVAL_FLOW.md) - Payment processing flow
- [**UPI_CONFIGURATION.md**](UPI_CONFIGURATION.md) - UPI payment setup
- [**UI_QUICK_REFERENCE.md**](UI_QUICK_REFERENCE.md) - UI components reference

### Testing & Quality
- [**TESTING_CHECKLIST.md**](TESTING_CHECKLIST.md) - Testing procedures and checklist

## 🗂️ Archive (Legacy Documentation)

For historical reference, deprecated documentation is organized in `/archive`:

```
archive/
├── admin_documentation/          # Old admin features (13 files)
├── feature_documentation/         # Feature implementation notes (9 files)
├── bug_fixes/                    # Bug fix history (3 files)
├── legacy/                       # MongoDB & deprecated setup (3 files)
└── [misc files]                  # Old analysis and summaries

See archive/README.md for complete index
```

### What's in Archive?
- ✗ MongoDB setup (we use Supabase now)
- ✗ Old admin dashboard features
- ✗ Bug fixes from previous versions
- ✗ Feature implementation variants
- ✗ Historical analysis and summaries

## 📊 Technology Stack

### Frontend
- React 18+
- React Router v6
- Axios
- Feature-based modular structure

### Backend
- Node.js + Express.js
- Supabase (PostgreSQL)
- JWT Authentication
- PDFKit, Razorpay, Resend APIs

### Database
- Supabase (PostgreSQL) - Primary
- ~~MongoDB~~ (Legacy - see archive/)

## 🎯 Features Summary

### Core
- ✅ Authentication (JWT)
- ✅ User Management
- ✅ Role-Based Access Control

### Business
- ✅ Customer Management
- ✅ Product Management
- ✅ Invoice Generation & PDF Export
- ✅ Payment Processing
- ✅ Subscription Billing
- ✅ Sales Tracking
- ✅ Admin Dashboard

## 🚀 Quick Commands

```bash
# Setup Backend
cd backend
npm install
npm start

# Setup Frontend
cd frontend
npm install
npm start

# Building for production
cd frontend && npm run build
```

## 📞 Finding Information

### Quick Questions?
→ Check [TESTING_CHECKLIST.md](TESTING_CHECKLIST.md) or [UPI_CONFIGURATION.md](UPI_CONFIGURATION.md)

### Setup Issues?
→ See [SETUP.md](SETUP.md)

### Understanding the Project?
→ Read [ARCHITECTURE_OVERVIEW.md](ARCHITECTURE_OVERVIEW.md)

### Old Features?
→ Browse [../archive/](../archive/) folder

### Want to Know What Changed?
→ See [MIGRATION_GUIDE.md](MIGRATION_GUIDE.md)

## 📋 Documentation Checklist

### For New Developers
- [ ] Read START_HERE.md
- [ ] Follow SETUP.md (complete setup)
- [ ] Review ARCHITECTURE_OVERVIEW.md
- [ ] Explore the codebase

### For Adding Features
- [ ] Check ARCHITECTURE_GUIDE.md for patterns
- [ ] Review PAYMENT_APPROVAL_FLOW.md for similar features
- [ ] Follow the structure in your chosen domain

### Before Deployment
- [ ] Complete TESTING_CHECKLIST.md
- [ ] Review SETUP.md production section
- [ ] Check UPI_CONFIGURATION.md for payment setup

## 📅 Version & Status

- **Status**: ✅ Production Ready
- **Version**: 1.0 (SaaS-Grade)
- **Last Updated**: February 2026
- **Database**: Supabase (PostgreSQL)

## 🔒 Security Notes

- All endpoints require JWT unless marked public
- Environment variables must be configured
- Never commit `.env` files
- Use strong JWT_SECRET in production
- CORS is configured for specific domains

## 📖 Related Files

- [../README.md](../README.md) - Main project README
- [../archive/README.md](../archive/README.md) - Archive index

---

**Happy Coding!** 🚀

For questions not answered here, check the archive or project README.
